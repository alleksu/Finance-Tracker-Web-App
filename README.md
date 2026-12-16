# Finance-Tracker-Web-App (Mint)

Mint is a personal finance tracker in plain HTML, CSS and JavaScript. It needs no framework, no backend, no accounts, no API keys and no build step. All amounts are in Philippine pesos (PHP).

## Files

- `index.html` — page structure, views, forms and dialogs
- `style.css` — responsive layout, dark and light themes, animations
- `script.js` — storage, calculations, charts and interactions

## How to run

Option 1: open `index.html` directly in a browser (double-click it).

Option 2: use VS Code Live Server.
1. Open the folder in VS Code.
2. Install the "Live Server" extension.
3. Right-click `index.html` and choose "Open with Live Server".

Option 3: use any local static server. For example, with Python:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080` in a browser.

## Features

- Dashboard: total balance, monthly income, monthly expenses, net cash flow, spending by category chart, budget progress, recent transactions and account balances.
- Transactions: add, edit and delete income, expenses and transfers. Search and filter by month, type and category.
- Accounts: cash, bank, GCash and Maya with opening balances. Transfers move money between accounts and do not count as income or expenses.
- Budgets: monthly limits per expense category with remaining amounts and overspending warnings.
- Savings goals: target amount, optional target date and contributions that allocate existing money. Contributions do not change account balances or monthly totals.
- Settings: dark and light themes, JSON backup export, checked import with confirmation, and reset.
- Mobile: sidebar on desktop, compact bottom navigation on small screens.

## Storage and privacy

- Records are saved in the browser with LocalStorage.
- Amounts are stored as integer centavos to avoid rounding errors.
- Browser storage is not encrypted and may be cleared when you clear browser data. Export a backup regularly.
- Mint never asks for bank logins, card numbers or other credentials. Do not type them into notes.
