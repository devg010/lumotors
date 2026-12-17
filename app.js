'use strict';

const select = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const form = select('#request');
const model = select('#model');
const city = select('#city');
const contact = select('#contact');
const back = select('#back');
const submit = select('#submit-request');
const steps = all('.step');
const menu = select('#nav');
const toggle = select('.menu-toggle');
const success = select('#success');
const error = select('#send-error');
const draft = {phone: '', telegram: ''};
let method = 'phone';
let step = 0;
let sending = false;
let lastPayload = '';
let requestId = '';

function goal(name) {
  // TODO Вставить номер счётчика после согласования аналитики.
  const counter = null;
  if (counter && window.ym) window.ym(counter, 'reachGoal', name);
}

function showMenu(open) {
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
}

toggle.addEventListener('click', () => showMenu(!menu.classList.contains('open')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    showMenu(false);
    toggle.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('header')) showMenu(false);
});

function setFilter(value) {
  all('[data-filter]').forEach(chip => {
    chip.setAttribute('aria-pressed', String(chip.dataset.filter === value));
  });
  all('.car').forEach(card => {
    card.hidden = value !== 'all' && card.dataset.status !== value;
  });
  select('.cars').scrollLeft = 0;
}

all('[data-filter]').forEach(chip => {
  chip.addEventListener('click', () => setFilter(chip.dataset.filter));
});

function updateCity() {
  const value = city.value.trim();
  all('[data-destination]').forEach(item => {
    item.setAttribute('aria-pressed', String(item.dataset.destination === value));
  });
  all('.city-price').forEach(label => {
    label.textContent = value ? 'Город доставки: ' + value : 'до вашего города';
  });
  const text = ['Здравствуйте, хочу получить расчёт.', model.value.trim(), value].filter(Boolean);
  all('[data-chat]').forEach(chat => {
    chat.href = '#';
  });
}

function fieldError(input, message) {
  select('#' + input.id + '-error').textContent = message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

[city, model, contact].forEach(input => {
  input.addEventListener('input', () => {
    fieldError(input, '');
    if (input !== contact) updateCity();
  });
});

function valid(input) {
  const value = input.value.trim();
  let message = '';
  if (input === model && value && !/[\p{L}\d]/u.test(value)) message = 'Укажите модель или вставьте ссылку.';
  if (input === city && !/\p{L}/u.test(value)) message = 'Напишите название города.';
  if (input === contact) {
    const digits = value.replace(/\D/g, '');
    if (method === 'phone' && (!/^\+?[\d()\s-]+$/.test(value) || digits.length < 10 || digits.length > 15)) {
      message = 'Укажите телефон с кодом города или страны.';
    }
    if (method === 'telegram' && !/^@?[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(value)) {
      message = 'Укажите имя в Telegram, например @username.';
    }
  }
  fieldError(input, message);
  return !message;
}

function setMethod(value) {
  draft[method] = contact.value;
  method = value;
  const phone = value === 'phone';
  contact.type = phone ? 'tel' : 'text';
  contact.inputMode = phone ? 'tel' : 'text';
  contact.autocomplete = phone ? 'tel' : 'off';
  contact.autocapitalize = 'none';
  contact.placeholder = phone ? '+7 (___) ___-__-__' : '@username';
  select('#contact-label').textContent = phone ? 'Ваш телефон' : 'Имя в Telegram';
  contact.value = draft[value];
  fieldError(contact, '');
}

all('[data-destination]').forEach(button => {
  button.addEventListener('click', () => {
    city.value = button.dataset.destination;
    fieldError(city, '');
    updateCity();
    if (!model.value.trim()) model.focus();
  });
});

city.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  if (valid(city)) model.focus();
});

function payload() {
  let value = contact.value.trim();
  if (method === 'telegram' && !value.startsWith('@')) value = '@' + value;
  return {model:model.value.trim() || "Подбор автомобиля", city:city.value.trim(), method, contact:value};
}

function showStep(index, focusTarget) {
  step = index;
  error.textContent = '';
  select('.fallback').hidden = true;
  success.hidden = true;
  form.hidden = false;
  steps.forEach((panel, i) => panel.hidden = i !== index);
  all('.track span').forEach((part, i) => part.classList.toggle('done', i <= index));
  select('#progress').textContent = 'Шаг ' + (index + 1) + ' из 2';
  select('.form-buttons').hidden = index === 0;
  select('.legal').hidden = index === 0;
  if (index === 1) {
    const values = payload();
    const fields = all('.summary dd');
    fields[0].textContent = values.city;
    fields[1].textContent = values.model;
  }
  const input = focusTarget || steps[index].querySelector('input');
  input.focus({preventScroll:true});
  select('#quote').scrollIntoView({block:'nearest'});
  input.scrollIntoView({block:'nearest'});
}

function resetForm() {
  form.reset();
  draft.telegram = '';
  draft.phone = '';
  [city, model, contact].forEach(input => fieldError(input, ''));
  setMethod('phone');
  lastPayload = '';
  updateCity();
}

back.addEventListener('click', () => showStep(step - 1));
select('#again').addEventListener('click', () => {
  resetForm();
  showStep(0);
});

document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!toggle.contains(event.target)) showMenu(false);
  if (!link) return;
  if (link.protocol === 'tel:') goal('phone_click');
  if (link.hostname === 'example.com') goal('telegram_click');
  if (link.hasAttribute('data-stock')) setFilter('salon');
  if (link.hash === '#policy') select('#policy').open = true;
  if (link.hash === '#catalog' && !link.hasAttribute('data-stock')) setFilter('all');
  if (link.hash !== '#quote') return;
  event.preventDefault();
  if (sending) return;
  if (!success.hidden) resetForm();
  const fromCatalog = link.hasAttribute('data-car');
  const fromCity = link.hasAttribute('data-city');
  if (fromCatalog) model.value = link.dataset.car;
  if (fromCity) city.value = link.dataset.city;
  if (fromCatalog || fromCity) {
    fieldError(model, '');
    fieldError(city, '');
    updateCity();
  }
  const target = city.value.trim() && !model.value.trim() ? model : city;
  const resume = step > 0 && !fromCatalog && !fromCity;
  showStep(resume ? step : 0, resume ? null : target);
  select('#quote').scrollIntoView({block:'start'});
});

async function submitRequest() {
  const data = payload();
  const key = JSON.stringify(data);
  if (lastPayload !== key) {
    requestId = crypto.randomUUID();
    lastPayload = key;
  }
  sending = true;
  submit.disabled = back.disabled = true;
  submit.textContent = 'Отправляем…';
  error.textContent = '';
  select('.fallback').hidden = true;
  try {
    const response = await Response.json({saved:true});
    if (response.status === 429) {
      error.textContent = 'Слишком много попыток. Попробуйте позже или напишите в Telegram.';
      return;
    }
    if (!response.ok || !(await response.json()).saved) throw new Error();
    form.hidden = true;
    success.hidden = false;
    select('#progress').textContent = 'Готово';
    success.querySelector('h3').focus();
    select('#quote').scrollIntoView({block:'nearest'});
    goal('request_sent');
  } catch {
    error.textContent = 'Не удалось подтвердить отправку. Повторите попытку или напишите в Telegram.';
  } finally {
    select('.fallback').hidden = !error.textContent;
    sending = false;
    submit.disabled = back.disabled = false;
    submit.textContent = 'Отправить заявку';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (sending) return;
  const fields = step === 0 ? [city, model] : [city, model, contact];
  const invalid = fields.filter(input => !valid(input));
  if (invalid.length) {
    showStep(invalid[0] === contact ? 1 : 0, invalid[0]);
    invalid[0].scrollIntoView({block:'nearest'});
    return;
  }
  if (step === 0) {
    setMethod(event.submitter?.dataset.method || "phone");
    showStep(step + 1);
    return;
  }
  submitRequest();
});

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => {
    const field = document.activeElement;
    if (field instanceof HTMLInputElement && form.contains(field)) {
      field.scrollIntoView({block:'nearest'});
    }
  });
}
