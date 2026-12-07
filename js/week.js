// The week overview screen: total vs budget, spend by category, and the list of expenses.
//
// Nothing is ever "reset" on Monday. Every expense keeps its date forever;
// this screen simply shows the ones whose date falls inside the chosen week.
// So a new week starts at £0 automatically, and old weeks stay viewable.
import * as store from './store.js';
import { todayISO, fromISO, toISO, weekRange, formatRange, formatMoney } from './utils.js';

const $ = (id) => document.getElementById(id);
const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

let weekOffset = 0; // 0 = this week, -1 = last week, ...
let onDataChange = () => {};

/** Small helper to build an element with a class and (safe) text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent never runs HTML, so notes are safe
  return node;
}

function dateInWeek(offset) {
  const d = fromISO(todayISO());
  d.setDate(d.getDate() + offset * 7);
  return toISO(d);
}

export function renderWeekView() {
  const { weeklyBudget, weekStartsOn, warnAt, currency } = store.getSettings();
  const money = (pence) => formatMoney(pence, currency);
  const { start, end } = weekRange(dateInWeek(weekOffset), weekStartsOn);
  const expenses = store.expensesBetween(start, end);
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const left = weeklyBudget - spent;
  const used = weeklyBudget > 0 ? spent / weeklyBudget : 1;
  const isCurrent = weekOffset === 0;

  // Header with week arrows
  $('wk-title').textContent =
    isCurrent ? 'This week' : weekOffset === -1 ? 'Last week' : `${-weekOffset} weeks ago`;
  $('wk-dates').textContent = formatRange(start, end);
  $('next-week').disabled = isCurrent;

  // Summary card
  $('wk-spent').textContent = money(spent);
  $('wk-budget').textContent = money(weeklyBudget);
  $('wk-left').textContent =
    left >= 0 ? `${money(left)} ${isCurrent ? 'left' : 'under budget'}` : `${money(-left)} over budget`;
  $('wk-bar').style.width = `${Math.min(used, 1) * 100}%`;
  $('wk-summary').classList.toggle('is-over', used > 1);
  $('wk-summary').classList.toggle('is-warn', used >= warnAt && used <= 1);

  renderCategories(expenses, weeklyBudget, money);
  renderList(expenses, money);
}

function renderCategories(expenses, weeklyBudget, money) {
  const box = $('wk-cats');
  box.innerHTML = '';

  // Add up spending per category (like a Python Counter), biggest first.
  const totals = new Map();
  for (const e of expenses) totals.set(e.categoryId, (totals.get(e.categoryId) || 0) + e.amount);
  const rows = [...totals].sort((a, b) => b[1] - a[1]);

  if (rows.length === 0) {
    box.append(el('li', 'empty', 'Nothing spent yet.'));
    return;
  }
  for (const [categoryId, amount] of rows) {
    const cat = store.getCategory(categoryId);
    const li = el('li', 'cat-row');
    const top = el('div', 'cat-row-top');
    top.append(el('span', 'cat-row-name', `${cat.icon} ${cat.name}`), el('span', 'cat-row-amt', money(amount)));
    const bar = el('div', 'bar thin');
    const fill = el('div', 'bar-fill');
    fill.style.width = `${Math.min(amount / weeklyBudget, 1) * 100}%`; // share of the weekly budget
    bar.append(fill);
    li.append(top, bar);
    box.append(li);
  }
}

function renderList(expenses, money) {
  const box = $('wk-list');
  box.innerHTML = '';
  if (expenses.length === 0) {
    box.append(el('p', 'empty', 'No expenses this week.'));
    return;
  }

  // Newest day first; within a day, most recently added first.
  const sorted = [...expenses].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

  let currentDay = null;
  let dayTotalEl = null;
  let dayTotal = 0;
  for (const e of sorted) {
    if (e.date !== currentDay) {
      currentDay = e.date;
      dayTotal = 0;
      const h = el('h3', 'day');
      dayTotalEl = el('span', '', '');
      h.append(el('span', '', dayFormat.format(fromISO(e.date))), dayTotalEl);
      box.append(h);
    }
    dayTotal += e.amount;
    dayTotalEl.textContent = money(dayTotal);

    const cat = store.getCategory(e.categoryId);
    const row = el('button', 'expense');
    row.type = 'button';
    const text = el('span', 'expense-text');
    text.append(el('span', 'expense-name', cat.name));
    if (e.note) text.append(el('span', 'expense-note', e.note));
    row.append(el('span', 'expense-icon', cat.icon), text, el('span', 'expense-amt', money(e.amount)));
    row.addEventListener('click', () => {
      if (confirm(`Delete ${money(e.amount)} · ${cat.name}${e.note ? ` (${e.note})` : ''}?`)) {
        store.deleteExpense(e.id);
        onDataChange();
      }
    });
    box.append(row);
  }
}

/** Show this week (used whenever the screen is opened). */
export function resetToCurrentWeek() {
  weekOffset = 0;
}

export function initWeekView({ onChange }) {
  onDataChange = onChange;
  $('prev-week').addEventListener('click', () => { weekOffset -= 1; renderWeekView(); });
  $('next-week').addEventListener('click', () => {
    if (weekOffset < 0) weekOffset += 1;
    renderWeekView();
  });
}
