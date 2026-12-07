// Data layer: everything the app remembers lives in ONE JSON object,
// saved in the browser's localStorage (think: a dict written to a JSON file).
// Other files never touch localStorage directly; they call these functions.
//
// Money is stored as whole pence (integers), never as floats like 4.5,
// for the same reason you'd use Decimal in Python: 0.1 + 0.2 !== 0.3.

const KEY = 'budget-tracker-v1';

const DEFAULT_CATEGORIES = [
  { id: 'food',      name: 'Food',      icon: '🍜' },
  { id: 'groceries', name: 'Groceries', icon: '🛒' },
  { id: 'transport', name: 'Transport', icon: '🚇' },
  { id: 'shopping',  name: 'Shopping',  icon: '🛍️' },
  { id: 'fun',       name: 'Fun',       icon: '🎬' },
  { id: 'bills',     name: 'Bills',     icon: '🧾' },
  { id: 'health',    name: 'Health',    icon: '💊' },
  { id: 'other',     name: 'Other',     icon: '📦' },
];

function defaultData() {
  return {
    version: 1,
    settings: {
      currency: 'GBP',
      weeklyBudget: 10000, // pence, i.e. £100.00
      weekStartsOn: 1,     // 0 = Sunday, 1 = Monday
      warnAt: 0.8,         // turn amber at 80% of budget used
    },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    expenses: [], // { id, amount (pence), categoryId, note, date 'YYYY-MM-DD', createdAt }
  };
}

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return defaultData();
  try {
    const saved = JSON.parse(raw);
    const fresh = defaultData();
    // Merge so settings added in later versions get their defaults.
    return { ...fresh, ...saved, settings: { ...fresh.settings, ...saved.settings } };
  } catch (err) {
    // Never silently throw away data: keep the unreadable copy aside.
    console.error('Saved data could not be read; keeping a backup copy.', err);
    localStorage.setItem(`${KEY}-unreadable-${Date.now()}`, raw);
    return defaultData();
  }
}

let data = load();

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// ---- Reading ----

export function getSettings() {
  return data.settings;
}

export function getCategories() {
  return data.categories;
}

export function getExpenses() {
  return data.expenses;
}

/** Look up a category; falls back gracefully if it was since removed. */
export function getCategory(id) {
  return data.categories.find((c) => c.id === id) || { id, name: 'Unknown', icon: '❓' };
}

/** Expenses between two 'YYYY-MM-DD' dates, inclusive. */
export function expensesBetween(startDate, endDate) {
  // ISO dates compare correctly as plain text: '2026-12-07' < '2026-12-13'
  return data.expenses.filter((e) => e.date >= startDate && e.date <= endDate);
}

/** Total pence spent between two 'YYYY-MM-DD' dates, inclusive. */
export function totalSpent(startDate, endDate) {
  return expensesBetween(startDate, endDate).reduce((sum, e) => sum + e.amount, 0);
}

// ---- Writing ----

export function addExpense({ amount, categoryId, note, date }) {
  const expense = {
    id: newId(),
    amount,
    categoryId,
    note: (note || '').trim(),
    date,
    createdAt: new Date().toISOString(),
  };
  data.expenses.push(expense);
  save();
  return expense;
}

export function deleteExpense(id) {
  data.expenses = data.expenses.filter((e) => e.id !== id);
  save();
}
