# Budget

A personal weekly budget tracker (£100/week by default) that runs as a web app on your iPhone.
All data stays on the device.

## Run it on your Mac

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in Safari. For a phone-sized view, use Develop → Enter Responsive Design Mode.
(If the Develop menu is missing: Safari → Settings → Advanced → "Show features for web developers".)

## Files

| File | What it does |
|---|---|
| `index.html` | The page structure (like a template) |
| `css/styles.css` | How it looks, including dark mode |
| `js/store.js` | Saving and loading data (the only file that touches storage) |
| `js/utils.js` | Date and money helpers |
| `js/app.js` | Start-up, the tab bar, and the quick-entry screen |
| `js/week.js` | The week overview: total vs budget, by category, list of expenses |
| `js/settings.js` | Settings screen: export to CSV and restore from CSV |
| `js/csv.js` | Reading and writing CSV text |

Export columns: `Date, Amount, Currency, Category, Note, ID, Created`. Restoring merges
with existing data and skips rows whose ID is already saved.

Weeks are never "reset": each expense keeps its date, and the overview shows only
the expenses dated inside the chosen week. A new week therefore starts at £0 on its own,
and past weeks stay available.

## Data format

One JSON object in `localStorage` under the key `budget-tracker-v1`:
settings (weekly budget, week start, warning threshold), categories, and expenses.
Amounts are stored in whole pence (450 = £4.50).
