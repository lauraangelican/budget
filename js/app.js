// App start-up, the tab bar, and the quick-entry screen.
import * as store from './store.js';
import { todayISO, weekRange, formatRange, formatMoney, currencySymbol } from './utils.js';
import { initWeekView, renderWeekView, resetToCurrentWeek } from './week.js';
import { initSettings, renderSettings } from './settings.js';

const $ = (id) => document.getElementById(id);

// What the user has typed so far, e.g. "12.5". Kept as text so "12." and "12.50" look right.
let amountText = '';
let categoryId = null;
let lastSaved = null;
let toastTimer = null;

// ---- Amount keypad ----

function pressKey(key) {
  if (key === 'back') {
    amountText = amountText.slice(0, -1);
  } else if (key === '.') {
    if (!amountText.includes('.')) amountText = (amountText || '0') + '.';
  } else {
    const [whole, pence] = amountText.split('.');
    if (pence !== undefined && pence.length >= 2) return; // max 2 decimal places
    if (pence === undefined && whole.length >= 5) return;  // max £99,999
    amountText = amountText === '0' ? key : amountText + key;
  }
  render();
}

function amountInPence() {
  return amountText ? Math.round(parseFloat(amountText) * 100) : 0;
}

// ---- Categories ----

function renderCategories() {
  const box = $('categories');
  box.innerHTML = '';
  for (const cat of store.getCategories()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat';
    btn.dataset.id = cat.id;
    btn.setAttribute('aria-pressed', String(cat.id === categoryId));
    btn.innerHTML = `<span class="icon" aria-hidden="true"></span><span class="name"></span>`;
    btn.querySelector('.icon').textContent = cat.icon;
    btn.querySelector('.name').textContent = cat.name;
    box.append(btn);
  }
}

function selectCategory(id) {
  categoryId = categoryId === id ? null : id; // tap again to unselect
  for (const btn of $('categories').children) {
    btn.setAttribute('aria-pressed', String(btn.dataset.id === categoryId));
  }
  render();
}

// ---- This-week header ----

function renderWeek() {
  const { weeklyBudget, weekStartsOn, warnAt, currency } = store.getSettings();
  const { start, end } = weekRange(todayISO(), weekStartsOn);
  const spent = store.totalSpent(start, end);
  const left = weeklyBudget - spent;
  const used = weeklyBudget > 0 ? spent / weeklyBudget : 1;

  $('week-dates').textContent = formatRange(start, end);
  $('left-amount').textContent = formatMoney(Math.abs(left), currency);
  $('left-label').textContent = left >= 0 ? 'left of' : 'over budget of';
  $('budget-amount').textContent = formatMoney(weeklyBudget, currency);
  $('bar-fill').style.width = `${Math.min(used, 1) * 100}%`;

  const header = document.querySelector('.week');
  header.classList.toggle('is-over', used > 1);
  header.classList.toggle('is-warn', used >= warnAt && used <= 1);
}

// ---- Everything that changes as you type ----

function render() {
  const { currency } = store.getSettings();
  const amountEl = $('amount');
  amountEl.textContent = currencySymbol(currency) + (amountText || '0');
  amountEl.classList.toggle('is-empty', !amountText);
  $('save').disabled = !(amountInPence() > 0 && categoryId && $('date').value);
  renderWeek();
}

// ---- Saving & undo ----

function save(event) {
  event.preventDefault(); // stop the browser's default "reload the page" form behaviour
  const amount = amountInPence();
  if (!(amount > 0 && categoryId)) return;

  lastSaved = store.addExpense({
    amount,
    categoryId,
    note: $('note').value,
    date: $('date').value,
  });

  const cat = store.getCategories().find((c) => c.id === categoryId);
  showToast(`Added ${formatMoney(amount, store.getSettings().currency)} · ${cat.name}`);
  resetForm();
}

function resetForm() {
  amountText = '';
  categoryId = null;
  $('note').value = '';
  $('date').value = todayISO();
  renderCategories();
  render();
}

function showToast(text) {
  $('toast-text').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}

function undo() {
  if (lastSaved) store.deleteExpense(lastSaved.id);
  lastSaved = null;
  $('toast').hidden = true;
  renderAll();
}

// ---- Switching screens ----

let currentView = 'add';

function showView(name) {
  currentView = name;
  for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== `view-${name}`;
  for (const tab of document.querySelectorAll('.tab')) {
    tab.setAttribute('aria-current', tab.dataset.view === name ? 'page' : 'false');
  }
  if (name === 'week') resetToCurrentWeek();
  renderAll();
  window.scrollTo(0, 0);
}

/** Redraw whichever screen is showing (after data changes). */
function renderAll() {
  if (currentView === 'week') renderWeekView();
  else if (currentView === 'settings') renderSettings();
  else render();
}

// ---- Start up ----

document.querySelector('.tabbar').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) showView(tab.dataset.view);
});
$('week-header').addEventListener('click', () => showView('week'));
$('week-header').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showView('week'); }
});
initWeekView({ onChange: renderAll });
initSettings({ onChange: renderAll });

$('keypad').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-key]');
  if (btn) pressKey(btn.dataset.key);
});
$('categories').addEventListener('click', (e) => {
  const btn = e.target.closest('.cat');
  if (btn) selectCategory(btn.dataset.id);
});
$('date').addEventListener('change', render);
$('note').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } // "done" just closes the keyboard
});
$('entry').addEventListener('submit', save);
$('undo').addEventListener('click', undo);

// A computer keyboard works too, which is handy when testing on the Mac.
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || currentView !== 'add') return;
  if (/^[0-9.]$/.test(e.key)) pressKey(e.key);
  else if (e.key === 'Backspace') pressKey('back');
});

// When you reopen the app on a new day, refresh "today" and the week.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!amountText && !$('note').value) $('date').value = todayISO();
  renderAll();
});

resetForm();

// Offline support: register the service worker (see sw.js).
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Offline mode unavailable', err));
}
// Ask the browser to treat our saved data as important and not clear it to free up space.
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
