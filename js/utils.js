// Small helpers for dates and money.
//
// Dates are kept as plain 'YYYY-MM-DD' text in your local time zone.
// (JavaScript's `new Date('2026-12-07')` treats that as UTC midnight,
// which can land on the wrong day, so we parse the parts ourselves.)

const pad = (n) => String(n).padStart(2, '0');

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO() {
  return toISO(new Date());
}

/** The week containing `isoDate`, as { start, end } ISO strings. */
export function weekRange(isoDate, weekStartsOn = 1) {
  const d = fromISO(isoDate);
  const back = (d.getDay() - weekStartsOn + 7) % 7;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { start: toISO(start), end: toISO(end) };
}

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** e.g. "7 Dec – 13 Dec" */
export function formatRange(start, end) {
  return `${shortDate.format(fromISO(start))} – ${shortDate.format(fromISO(end))}`;
}

/** 450 -> "£4.50" */
export function formatMoney(pence, currency = 'GBP') {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(pence / 100);
}

export function currencySymbol(currency = 'GBP') {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency })
    .formatToParts(0)
    .find((p) => p.type === 'currency').value;
}
