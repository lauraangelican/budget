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
| `js/app.js` | The quick-entry screen's behaviour |

## Data format

One JSON object in `localStorage` under the key `budget-tracker-v1`:
settings (weekly budget, week start, warning threshold), categories, and expenses.
Amounts are stored in whole pence (450 = £4.50).
