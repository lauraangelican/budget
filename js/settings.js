// The Settings screen. For now: back up (export) and restore your data as CSV.
import * as store from './store.js';
import { toCSV, parseCSV } from './csv.js';
import { todayISO, fromISO } from './utils.js';

const $ = (id) => document.getElementById(id);
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
let onDataChange = () => {};

function setStatus(text, isError = false) {
  const el = $('data-status');
  el.textContent = text;
  el.classList.toggle('is-error', isError);
}

export function renderSettings() {
  const expenses = store.getExpenses();
  if (expenses.length === 0) {
    $('data-summary').textContent = 'No expenses saved yet.';
  } else {
    const dates = expenses.map((e) => e.date).sort();
    const n = expenses.length;
    $('data-summary').textContent =
      `${n} expense${n === 1 ? '' : 's'} saved, from ${longDate.format(fromISO(dates[0]))} ` +
      `to ${longDate.format(fromISO(dates[dates.length - 1]))}.`;
  }
}

// ---- Export ----

async function exportCSV() {
  const expenses = [...store.getExpenses()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  if (expenses.length === 0) {
    setStatus('Nothing to export yet.');
    return;
  }

  const { currency } = store.getSettings();
  const rows = [
    ['Date', 'Amount', 'Currency', 'Category', 'Note', 'ID', 'Created'],
    ...expenses.map((e) => [
      e.date,
      (e.amount / 100).toFixed(2), // plain number so spreadsheets can add it up
      currency,
      store.getCategory(e.categoryId).name,
      e.note,
      e.id,
      e.createdAt,
    ]),
  ];
  // The leading ﻿ tells Excel the file is UTF-8, so "£" and emoji display correctly.
  const filename = `budget-${todayISO()}.csv`;
  const file = new File(['﻿' + toCSV(rows)], filename, { type: 'text/csv' });

  // On iPhone, open the share sheet (Save to Files, AirDrop, Mail...).
  // Downloads are unreliable in home-screen apps, so this is the main route.
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      setStatus(`Exported ${expenses.length} expenses.`);
    } catch (err) {
      if (err.name !== 'AbortError') setStatus(`Export failed: ${err.message}`, true);
      // AbortError just means the share sheet was closed: nothing to report.
    }
    return;
  }

  // Elsewhere (e.g. a desktop browser), fall back to a normal file download.
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(`Downloaded ${filename} (${expenses.length} expenses).`);
}

// ---- Restore ----

async function importCSV(file) {
  const rows = parseCSV(await file.text());
  const header = (rows[0] || []).map((h) => h.trim().toLowerCase());
  const col = (name) => header.indexOf(name);
  const [iDate, iAmount, iCat, iNote, iId, iCreated] =
    ['date', 'amount', 'category', 'note', 'id', 'created'].map(col);

  if (iDate < 0 || iAmount < 0) {
    setStatus("That file doesn't look like a budget export (it needs Date and Amount columns).", true);
    return;
  }

  const get = (row, i) => (i >= 0 && row[i] ? row[i].trim() : '');
  const fallback = store.getCategory('other').name !== 'Unknown'
    ? store.getCategory('other')
    : store.getCategories()[0];
  const parsed = [];
  let invalid = 0;

  for (const row of rows.slice(1)) {
    const date = get(row, iDate);
    const amount = Math.round(parseFloat(get(row, iAmount).replace(/[^0-9.]/g, '')) * 100);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(amount > 0)) { invalid++; continue; }

    const categoryName = get(row, iCat);
    let note = get(row, iNote);
    let category = categoryName ? store.findCategoryByName(categoryName) : null;
    if (!category) {
      // Unknown category: file it under Other, but keep the original name in the note.
      category = fallback;
      if (categoryName) note = note ? `${categoryName}: ${note}` : categoryName;
    }
    parsed.push({
      id: get(row, iId),
      amount,
      categoryId: category.id,
      note,
      date,
      createdAt: get(row, iCreated),
    });
  }

  const { added, duplicates } = store.importExpenses(parsed);
  const parts = [`Restored ${added} expense${added === 1 ? '' : 's'}.`];
  if (duplicates) parts.push(`${duplicates} already saved, skipped.`);
  if (invalid) parts.push(`${invalid} row${invalid === 1 ? '' : 's'} couldn't be read.`);
  setStatus(parts.join(' '), added === 0 && invalid > 0);
  onDataChange();
}

export function initSettings({ onChange }) {
  onDataChange = onChange;
  $('export-btn').addEventListener('click', exportCSV);
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // so picking the same file again still triggers
    if (!file) return;
    try {
      await importCSV(file);
    } catch (err) {
      setStatus(`Couldn't read that file: ${err.message}`, true);
    }
  });
}
