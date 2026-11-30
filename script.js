/* Русская баня, Будславская 44 — логика без зависимостей */

'use strict';

/* Единый источник контактов для ссылок и сообщений */
const CONFIG = {
  name: 'Русская баня',
  address: 'г. Минск, ул. Будславская, 44',
  phoneRaw: '+375447844480',
  phoneDisplay: '+375 44 784-44-80',
  viber: 'viber://chat?number=%2B375447844480',
  whatsapp: 'https://wa.me/375447844480'
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Утилиты ---------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function lockScroll(lock) {
  document.body.classList.toggle('is-locked', lock);
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function formatDateRu(iso) {
  if (!iso) return '';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/* ---------- Ссылки из конфига ---------- */

function hydrateContacts() {
  $$('[data-tel]').forEach((link) => {
    link.setAttribute('href', `tel:${CONFIG.phoneRaw}`);
  });
  $$('[data-viber]').forEach((link) => {
    link.setAttribute('href', CONFIG.viber);
  });
}

/* ---------- Маска телефона +375 (XX) XXX-XX-XX ---------- */

function maskPhone(value) {
  let digits = value.replace(/\D/g, '');

  if (digits.startsWith('80')) digits = `375${digits.slice(2)}`;
  if (digits.startsWith('0')) digits = `375${digits.slice(1)}`;
  if (!digits.startsWith('375')) digits = `375${digits}`;

  digits = digits.slice(0, 12);

  const rest = digits.slice(3);
  let out = '+375';
  if (rest.length) out += ` (${rest.slice(0, 2)}`;
  if (rest.length >= 2) out += ')';
  if (rest.length > 2) out += ` ${rest.slice(2, 5)}`;
  if (rest.length > 5) out += `-${rest.slice(5, 7)}`;
  if (rest.length > 7) out += `-${rest.slice(7, 9)}`;
  return out;
}

function initPhoneInputs() {
  $$('[data-phone]').forEach((input) => {
    input.addEventListener('focus', () => {
      if (!input.value) input.value = '+375 (';
    });
    input.addEventListener('input', () => {
      const caretAtEnd = input.selectionStart === input.value.length;
      input.value = maskPhone(input.value);
      if (caretAtEnd) input.setSelectionRange(input.value.length, input.value.length);
    });
    input.addEventListener('blur', () => {
      if (input.value.replace(/\D/g, '').length <= 3) input.value = '';
    });
  });
}

/* ---------- Формы брони ---------- */

const formsState = new WeakMap();

function fieldError(field, message) {
  const holder = $('[data-error-for]', field);
  field.classList.toggle('is-invalid', Boolean(message));
  if (holder) holder.textContent = message || '';
}

function findField(form, name) {
  return form.querySelector(`[name="${name}"]`)?.closest('.field') || null;
}

function validateForm(form) {
  const data = new FormData(form);
  let firstInvalid = null;

  const nameValue = String(data.get('name') || '').trim();
  const phoneValue = String(data.get('phone') || '');
  const guestsValue = String(data.get('guests') || '');
  const dateValue = String(data.get('date') || '');

  const checks = [
    ['name', nameValue.length < 2 ? 'Напишите, как к вам обращаться' : ''],
    ['phone', phoneValue.replace(/\D/g, '').length !== 12 ? 'Введите телефон полностью' : ''],
    ['guests', guestsValue ? '' : 'Укажите число гостей'],
    ['date', !dateValue ? 'Выберите дату' : dateValue < todayISO() ? 'Дата уже прошла' : '']
  ];

  checks.forEach(([key, message]) => {
    const field = findField(form, key);
    if (!field) return;
    fieldError(field, message);
    if (message && !firstInvalid) firstInvalid = field.querySelector('input, select');
  });

  return {
    valid: checks.every(([, message]) => !message),
    firstInvalid,
    values: {
      name: nameValue,
      phone: maskPhone(phoneValue),
      guests: guestsValue,
      date: dateValue,
      tariff: formsState.get(form)?.tariff || ''
    }
  };
}

function buildMessage(values) {
  const lines = [
    'Здравствуйте! Хочу забронировать баню на Будславской, 44.',
    `Имя: ${values.name}`,
    `Телефон: ${values.phone}`,
    `Дата: ${formatDateRu(values.date)}`,
    `Гостей: ${values.guests}`
  ];
  if (values.tariff) lines.push(`Тариф: ${values.tariff}`);
  return lines.join('\n');
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* переходим к резервному способу */
    }
  }

  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);

  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function openSuccess(values) {
  const message = buildMessage(values);
  const summary = $('#success-summary');
  const rows = [
    ['Имя', values.name],
    ['Телефон', values.phone],
    ['Дата', formatDateRu(values.date)],
    ['Гостей', values.guests]
  ];
  if (values.tariff) rows.push(['Тариф', values.tariff]);

  summary.innerHTML = rows
    .map(([term, value]) => `<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');

  const whatsapp = $('#success-whatsapp');
  const viber = $('#success-viber');
  whatsapp.setAttribute('href', `${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`);
  viber.setAttribute('href', CONFIG.viber);
  viber.dataset.message = message;

  $('#success-copy').dataset.message = message;

  const dialog = $('#success-dialog');
  dialog.hidden = false;
  lockScroll(true);
  $('#success-title').setAttribute('tabindex', '-1');
  $('#success-title').focus({ preventScroll: true });
}

function closeSuccess() {
  $('#success-dialog').hidden = true;
  if ($('#booking-modal').hidden) lockScroll(false);
}

function initForms() {
  $$('form.form').forEach((form) => {
    const dateInput = $('[data-date]', form);
    if (dateInput) {
      dateInput.min = todayISO();
      dateInput.value = todayISO();
    }

    formsState.set(form, { submitting: false, tariff: '' });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (formsState.get(form).submitting) return;

      const result = validateForm(form);
      if (!result.valid) {
        result.firstInvalid?.focus();
        return;
      }

      formsState.get(form).submitting = true;
      const button = $('button[type="submit"]', form);
      const original = button.textContent;
      button.textContent = 'Собираем заявку...';
      button.disabled = true;

      window.setTimeout(() => {
        button.textContent = original;
        button.disabled = false;
        formsState.get(form).submitting = false;
        closeBookingModal();
        openSuccess(result.values);
        form.reset();
        if (dateInput) dateInput.value = todayISO();
        $$('.field', form).forEach((field) => fieldError(field, ''));
      }, 380);
    });

    form.addEventListener('input', (event) => {
      const field = event.target.closest('.field');
      if (field && field.classList.contains('is-invalid')) fieldError(field, '');
    });
  });

  $('#success-viber')?.addEventListener('click', () => {
    const message = $('#success-viber')?.dataset.message || '';
    if (message) copyText(message);
  });

  $('#success-copy')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const message = button.dataset.message || '';
    const copied = await copyText(message);
    button.textContent = copied ? 'Текст скопирован' : 'Выделите текст вручную';
    window.setTimeout(() => { button.textContent = 'Скопировать текст'; }, 2200);
  });

  $$('[data-close-success]').forEach((el) => el.addEventListener('click', closeSuccess));
}

/* ---------- Модальное окно брони ---------- */

let lastFocused = null;

function openBookingModal(tariff = '') {
  const modal = $('#booking-modal');
  lastFocused = document.activeElement;

  const form = $('#modal-form');
  if (form) {
    formsState.set(form, { ...(formsState.get(form) || { submitting: false }), tariff });
    const title = $('#modal-title');
    if (title) {
      title.textContent = tariff ? `Забронировать: ${tariff.toLowerCase()}` : 'Забронировать баню';
    }
  }

  modal.hidden = false;
  lockScroll(true);
  window.setTimeout(() => $('#modal-form input')?.focus({ preventScroll: true }), 60);
}

function closeBookingModal() {
  const modal = $('#booking-modal');
  if (modal.hidden) return;
  modal.hidden = true;
  if ($('#success-dialog').hidden) lockScroll(false);
  if (lastFocused instanceof HTMLElement) lastFocused.focus({ preventScroll: true });
}

function initBookingModal() {
  $$('[data-open-booking]').forEach((button) => {
    button.addEventListener('click', () => openBookingModal(button.dataset.tariff || ''));
  });

  $$('[data-close-modal]').forEach((el) => el.addEventListener('click', closeBookingModal));
}

/* ---------- Лайтбокс ---------- */

function initLightbox() {
  const items = $$('[data-lightbox]');
  if (!items.length) return;

  const box = $('#lightbox');
  const image = $('#lightbox-img');
  const caption = $('#lightbox-caption');
  let current = 0;

  const largeUrl = (src) => src.replace(/([?&])w=\d+/, '$1w=1600');

  function show(index) {
    current = (index + items.length) % items.length;
    const source = $('img', items[current]);
    image.src = largeUrl(source.currentSrc || source.src);
    image.alt = source.alt;
    caption.textContent = items[current].dataset.caption || '';
    if (!box.hidden) {
      image.style.animation = 'none';
      void image.offsetWidth;
      image.style.animation = '';
    }
  }

  function open(index) {
    lastFocused = document.activeElement;
    show(index);
    box.hidden = false;
    box.setAttribute('aria-hidden', 'false');
    lockScroll(true);
    $('.lightbox__close').focus({ preventScroll: true });
  }

  function close() {
    box.hidden = true;
    box.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    if (lastFocused instanceof HTMLElement) lastFocused.focus({ preventScroll: true });
  }

  items.forEach((item, index) => {
    item.addEventListener('click', () => open(index));
  });

  $('.lightbox__close').addEventListener('click', close);
  $('.lightbox__backdrop').addEventListener('click', close);
  $('[data-lightbox-prev]').addEventListener('click', (event) => {
    event.stopPropagation();
    show(current - 1);
  });
  $('[data-lightbox-next]').addEventListener('click', (event) => {
    event.stopPropagation();
    show(current + 1);
  });

  let touchStartX = 0;
  box.addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0].clientX;
  }, { passive: true });

  box.addEventListener('touchend', (event) => {
    const delta = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 50) show(current + (delta < 0 ? 1 : -1));
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (box.hidden) return;
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowRight') show(current + 1);
    if (event.key === 'ArrowLeft') show(current - 1);
  });
}

/* ---------- Аккордеон FAQ ---------- */

function initAccordion() {
  $$('[data-accordion] .faq__item').forEach((item) => {
    const button = $('.faq__q', item);
    const panel = $('.faq__a', item);

    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') === 'true';

      $$('[data-accordion] .faq__q').forEach((other) => {
        if (other === button) return;
        other.setAttribute('aria-expanded', 'false');
        const otherPanel = other.closest('.faq__item').querySelector('.faq__a');
        otherPanel.style.height = '0px';
      });

      button.setAttribute('aria-expanded', String(!expanded));
      panel.style.height = expanded ? '0px' : `${panel.scrollHeight}px`;
    });
  });

  window.addEventListener('resize', () => {
    $$('[data-accordion] .faq__q[aria-expanded="true"]').forEach((button) => {
      const panel = button.closest('.faq__item').querySelector('.faq__a');
      panel.style.height = `${panel.scrollHeight}px`;
    });
  });
}

/* ---------- Появление секций ---------- */

function initReveals() {
  if (reducedMotion) return;

  const targets = [];

  $$('.section .shell > *, .footer__inner > *').forEach((node) => {
    if (node.matches('.section__head')) {
      node.classList.add('reveal');
      targets.push(node);
      return;
    }
    if (node.matches('.features, .gallery, .tariffs, .reviews, .contacts, .faq, .booking, .extras')) {
      Array.from(node.children).forEach((child, index) => {
        child.classList.add('reveal');
        child.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 70}ms`);
        targets.push(child);
      });
      return;
    }
    if (!node.hasAttribute('hidden')) {
      node.classList.add('reveal');
      targets.push(node);
    }
  });

  const reveal = (node) => node.classList.add('is-visible');

  if (!('IntersectionObserver' in window)) {
    targets.forEach(reveal);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

  targets.forEach((node) => observer.observe(node));

  window.setTimeout(() => {
    targets.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98) reveal(node);
    });
  }, 2600);
}

/* ---------- Мягкий параллакс фото ---------- */

function initParallax() {
  if (reducedMotion || window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(max-width: 979px)').matches) return;

  const media = $('.hero__media img');
  if (!media) return;

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      const offset = Math.min(window.scrollY, 700);
      media.style.transform = `scale(1.04) translateY(${offset * 0.12}px)`;
      ticking = false;
    });
  }, { passive: true });
}

/* ---------- Общие горячие клавиши ---------- */

function initKeys() {
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!$('#success-dialog').hidden) closeSuccess();
    else if (!$('#booking-modal').hidden) closeBookingModal();
  });
}

/* ---------- Старт ---------- */

function init() {
  hydrateContacts();
  initPhoneInputs();
  initForms();
  initBookingModal();
  initLightbox();
  initAccordion();
  initReveals();
  initParallax();
  initKeys();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}