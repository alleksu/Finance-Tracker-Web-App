'use strict';

/* =========================================================
   Mint — personal finance tracker
   Plain JavaScript. No frameworks, no build step.
   All money amounts are stored as integer centavos (1 peso = 100).
   ========================================================= */

/* ---------- Constants ---------- */
const STORAGE_KEY = 'mint.finance.v1';
const APP_VERSION = 1;
const NOTES_MAX = 300;

const ACCOUNT_TYPES = { cash: 'Cash', bank: 'Bank', gcash: 'GCash', maya: 'Maya' };
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Allowance', 'Gift', 'Other'];
const EXPENSE_CATEGORIES = [
  'Food & Dining', 'Groceries', 'Transport', 'Bills', 'Rent',
  'Shopping', 'Health', 'Entertainment', 'Education', 'Personal Care', 'Other'
];
const CHART_COLORS = [
  '#5be3a8', '#4bb8ef', '#f5c453', '#ff8f6b', '#b79cff',
  '#f27fb2', '#63d6c5', '#9ad65c', '#ff6b6b', '#8aa0b3', '#e0b06a'
];

/* ---------- State and UI ---------- */
let state = loadState();

const ui = {
  view: 'dashboard',
  dashMonth: currentMonth(),
  budgetMonth: currentMonth(),
  txFilters: { search: '', month: 'all', type: 'all', category: 'all' }
};

/* Cached DOM references. Script runs with "defer", so the page is parsed. */
const els = {
  dashMonth: document.getElementById('dashMonth'),
  budgetMonth: document.getElementById('budgetMonth'),
  dashGreeting: document.getElementById('dashGreeting'),
  statBalance: document.getElementById('statBalance'),
  statBalanceSub: document.getElementById('statBalanceSub'),
  statIncome: document.getElementById('statIncome'),
  statIncomeSub: document.getElementById('statIncomeSub'),
  statExpenses: document.getElementById('statExpenses'),
  statExpensesSub: document.getElementById('statExpensesSub'),
  statNet: document.getElementById('statNet'),
  statNetSub: document.getElementById('statNetSub'),
  spendingChart: document.getElementById('spendingChart'),
  spendingLegend: document.getElementById('spendingLegend'),
  dashBudgets: document.getElementById('dashBudgets'),
  dashAccounts: document.getElementById('dashAccounts'),
  recentTransactions: document.getElementById('recentTransactions'),
  accountsGrid: document.getElementById('accountsGrid'),
  goalsGrid: document.getElementById('goalsGrid'),
  txSearch: document.getElementById('txSearch'),
  txMonthFilter: document.getElementById('txMonthFilter'),
  txTypeFilter: document.getElementById('txTypeFilter'),
  txCategoryFilter: document.getElementById('txCategoryFilter'),
  txCount: document.getElementById('txCount'),
  transactionsList: document.getElementById('transactionsList'),
  budgetSummary: document.getElementById('budgetSummary'),
  budgetList: document.getElementById('budgetList'),
  budgetForm: document.getElementById('budgetForm'),
  budgetError: document.getElementById('budgetError'),
  themeToggle: document.getElementById('themeToggle'),
  themeSelect: document.getElementById('themeSelect'),
  importFile: document.getElementById('importFile'),
  toast: document.getElementById('toast'),

  txDialog: document.getElementById('txDialog'),
  txForm: document.getElementById('txForm'),
  txDialogTitle: document.getElementById('txDialogTitle'),
  txId: document.getElementById('txId'),
  txType: document.getElementById('txType'),
  txAmount: document.getElementById('txAmount'),
  txDate: document.getElementById('txDate'),
  txCategory: document.getElementById('txCategory'),
  txAccount: document.getElementById('txAccount'),
  txNotes: document.getElementById('txNotes'),
  txError: document.getElementById('txError'),

  transferDialog: document.getElementById('transferDialog'),
  transferForm: document.getElementById('transferForm'),
  transferDialogTitle: document.getElementById('transferDialogTitle'),
  trId: document.getElementById('trId'),
  trFrom: document.getElementById('trFrom'),
  trTo: document.getElementById('trTo'),
  trAmount: document.getElementById('trAmount'),
  trDate: document.getElementById('trDate'),
  trNotes: document.getElementById('trNotes'),
  trError: document.getElementById('trError'),

  accountDialog: document.getElementById('accountDialog'),
  accountForm: document.getElementById('accountForm'),
  accountDialogTitle: document.getElementById('accountDialogTitle'),
  accId: document.getElementById('accId'),
  accName: document.getElementById('accName'),
  accType: document.getElementById('accType'),
  accOpening: document.getElementById('accOpening'),
  accError: document.getElementById('accError'),

  goalDialog: document.getElementById('goalDialog'),
  goalForm: document.getElementById('goalForm'),
  goalName: document.getElementById('goalName'),
  goalTarget: document.getElementById('goalTarget'),
  goalDate: document.getElementById('goalDate'),
  goalError: document.getElementById('goalError'),

  contributionDialog: document.getElementById('contributionDialog'),
  contributionForm: document.getElementById('contributionForm'),
  contribGoalName: document.getElementById('contribGoalName'),
  contribGoalId: document.getElementById('contribGoalId'),
  contribAmount: document.getElementById('contribAmount'),
  contribDate: document.getElementById('contribDate'),
  contribError: document.getElementById('contribError'),

  confirmDialog: document.getElementById('confirmDialog'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmOk: document.getElementById('confirmOk')
};

/* =========================================================
   Small helpers
   ========================================================= */

function $(selector, root = document) { return root.querySelector(selector); }
function $$(selector, root = document) { return Array.from(root.querySelectorAll(selector)); }

function uid() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function escapeHTML(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pad2(n) { return String(n).padStart(2, '0'); }

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function currentMonth() { return todayISO().slice(0, 7); }
function monthOf(dateStr) { return String(dateStr || '').slice(0, 7); }

function isValidDateString(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 1900 || y > 2200) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

function monthLabel(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
}

/* Format centavos as Philippine pesos: 123456 -> "₱1,234.56" */
function formatPHP(cents) {
  const n = Math.round(Number(cents) || 0);
  const negative = n < 0;
  const abs = Math.abs(n);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}₱${whole}.${frac}`;
}

/* Parse text like "1,234.56" into integer centavos. Returns null if invalid. */
function parseMoney(value, allowZero = false) {
  const s = String(value == null ? '' : value)
    .trim()
    .replace(/,/g, '')
    .replace(/^₱/, '')
    .trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const parts = s.split('.');
  const frac = (parts[1] || '').padEnd(2, '0');
  const n = Number(parts[0]) * 100 + Number(frac);
  if (!Number.isSafeInteger(n)) return null;
  if (n < 0) return null;
  if (n === 0 && !allowZero) return null;
  return n;
}

function toInputAmount(cents) {
  return (Math.round(cents) / 100).toFixed(2);
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/* =========================================================
   Data: defaults, validation, storage
   ========================================================= */

function defaultState() {
  return {
    version: APP_VERSION,
    accounts: [
      { id: uid(), name: 'Cash', type: 'cash', opening: 0 },
      { id: uid(), name: 'Bank', type: 'bank', opening: 0 },
      { id: uid(), name: 'GCash', type: 'gcash', opening: 0 },
      { id: uid(), name: 'Maya', type: 'maya', opening: 0 }
    ],
    transactions: [],
    budgets: {},
    goals: [],
    settings: { theme: 'dark' }
  };
}

function fail(message) { throw new Error(message); }

/* Check and clean imported or stored data. Throws an Error with a reason. */
function validateState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    fail('The file is not a Mint data file.');
  }

  /* Accounts */
  if (!Array.isArray(raw.accounts)) fail('Accounts list is missing.');
  const accounts = [];
  const accountIds = new Set();
  raw.accounts.forEach((a, i) => {
    if (!a || typeof a !== 'object') fail(`Account ${i + 1} is invalid.`);
    const id = String(a.id || '');
    if (!id || accountIds.has(id)) fail(`Account ${i + 1} has a missing or duplicate id.`);
    const name = typeof a.name === 'string' ? a.name.trim() : '';
    if (!name) fail(`Account ${i + 1} has no name.`);
    if (!Object.prototype.hasOwnProperty.call(ACCOUNT_TYPES, a.type)) {
      fail(`Account "${name}" has an unknown type.`);
    }
    if (!Number.isSafeInteger(a.opening) || a.opening < 0) {
      fail(`Account "${name}" has an invalid opening balance.`);
    }
    accountIds.add(id);
    accounts.push({ id, name: name.slice(0, 60), type: a.type, opening: a.opening });
  });

  /* Transactions */
  if (!Array.isArray(raw.transactions)) fail('Transactions list is missing.');
  const transactions = [];
  const txIds = new Set();
  raw.transactions.forEach((t, i) => {
    if (!t || typeof t !== 'object') fail(`Transaction ${i + 1} is invalid.`);
    const id = String(t.id || '');
    if (!id || txIds.has(id)) fail(`Transaction ${i + 1} has a missing or duplicate id.`);
    if (!['income', 'expense', 'transfer'].includes(t.type)) {
      fail(`Transaction ${i + 1} has an unknown type.`);
    }
    if (!Number.isSafeInteger(t.amount) || t.amount <= 0) {
      fail(`Transaction ${i + 1} has an invalid amount.`);
    }
    if (!isValidDateString(t.date)) fail(`Transaction ${i + 1} has an invalid date.`);
    if (!accountIds.has(t.accountId)) fail(`Transaction ${i + 1} points to a missing account.`);

    const item = {
      id,
      type: t.type,
      amount: t.amount,
      date: t.date,
      accountId: t.accountId,
      notes: typeof t.notes === 'string' ? t.notes.slice(0, NOTES_MAX) : ''
    };

    if (t.type === 'transfer') {
      if (!accountIds.has(t.toAccountId) || t.toAccountId === t.accountId) {
        fail(`Transaction ${i + 1} has an invalid transfer destination.`);
      }
      item.toAccountId = t.toAccountId;
      item.category = '';
    } else {
      const list = t.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      item.category = list.includes(t.category) ? t.category : 'Other';
      item.toAccountId = '';
    }

    txIds.add(id);
    transactions.push(item);
  });

  /* Budgets: { "YYYY-MM": { "Category": centavos } } */
  const budgets = {};
  const rawBudgets = raw.budgets === undefined ? {} : raw.budgets;
  if (!rawBudgets || typeof rawBudgets !== 'object' || Array.isArray(rawBudgets)) {
    fail('Budgets data is invalid.');
  }
  Object.keys(rawBudgets).forEach(month => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail(`Budgets have an invalid month "${month}".`);
    const cats = rawBudgets[month];
    if (!cats || typeof cats !== 'object' || Array.isArray(cats)) fail(`Budgets for ${month} are invalid.`);
    const clean = {};
    Object.keys(cats).forEach(cat => {
      const amount = cats[cat];
      if (!EXPENSE_CATEGORIES.includes(cat)) fail(`Budget category "${cat}" is unknown.`);
      if (!Number.isSafeInteger(amount) || amount < 0) fail(`Budget for "${cat}" in ${month} is invalid.`);
      if (amount > 0) clean[cat] = amount;
    });
    if (Object.keys(clean).length) budgets[month] = clean;
  });

  /* Goals */
  if (!Array.isArray(raw.goals)) fail('Goals list is missing.');
  const goals = [];
  const goalIds = new Set();
  raw.goals.forEach((g, i) => {
    if (!g || typeof g !== 'object') fail(`Goal ${i + 1} is invalid.`);
    const id = String(g.id || '');
    if (!id || goalIds.has(id)) fail(`Goal ${i + 1} has a missing or duplicate id.`);
    const name = typeof g.name === 'string' ? g.name.trim() : '';
    if (!name) fail(`Goal ${i + 1} has no name.`);
    if (!Number.isSafeInteger(g.target) || g.target <= 0) fail(`Goal "${name}" has an invalid target amount.`);

    let targetDate = '';
    if (g.targetDate) {
      if (!isValidDateString(g.targetDate)) fail(`Goal "${name}" has an invalid target date.`);
      targetDate = g.targetDate;
    }

    if (!Array.isArray(g.contributions)) fail(`Goal "${name}" has invalid contributions.`);
    const contributions = [];
    const cIds = new Set();
    g.contributions.forEach((c, j) => {
      if (!c || typeof c !== 'object') fail(`Contribution ${j + 1} in "${name}" is invalid.`);
      const cid = String(c.id || '');
      if (!cid || cIds.has(cid)) fail(`Contribution ${j + 1} in "${name}" has a missing or duplicate id.`);
      if (!Number.isSafeInteger(c.amount) || c.amount <= 0) {
        fail(`Contribution ${j + 1} in "${name}" has an invalid amount.`);
      }
      if (!isValidDateString(c.date)) fail(`Contribution ${j + 1} in "${name}" has an invalid date.`);
      cIds.add(cid);
      contributions.push({ id: cid, amount: c.amount, date: c.date });
    });

    goalIds.add(id);
    goals.push({ id, name: name.slice(0, 60), target: g.target, targetDate, contributions });
  });

  /* Settings */
  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const theme = rawSettings.theme === 'light' ? 'light' : 'dark';

  return { version: APP_VERSION, accounts, transactions, budgets, goals, settings: { theme } };
}

function loadState() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return defaultState();
    return validateState(JSON.parse(text));
  } catch (err) {
    console.warn('Mint: stored data could not be read. Starting fresh.', err);
    return defaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Mint: could not save data.', err);
    showToast('Could not save data. Browser storage may be full or blocked.', 'error');
    return false;
  }
}

/* =========================================================
   Lookups and calculations
   ========================================================= */

function accountById(id) {
  return state.accounts.find(a => a.id === id) || null;
}

function transactionById(id) {
  return state.transactions.find(t => t.id === id) || null;
}

function goalById(id) {
  return state.goals.find(g => g.id === id) || null;
}

/*
  Account balance = opening balance
                  + income
                  − expenses
                  + incoming transfers
                  − outgoing transfers
*/
function accountBalance(accountId) {
  const account = accountById(accountId);
  if (!account) return 0;
  let balance = account.opening;
  state.transactions.forEach(t => {
    if (t.type === 'income' && t.accountId === accountId) balance += t.amount;
    else if (t.type === 'expense' && t.accountId === accountId) balance -= t.amount;
    else if (t.type === 'transfer') {
      if (t.accountId === accountId) balance -= t.amount;
      if (t.toAccountId === accountId) balance += t.amount;
    }
  });
  return balance;
}

/* Total balance = sum of account balances. */
function totalBalance() {
  return state.accounts.reduce((sum, a) => sum + accountBalance(a.id), 0);
}

/* Monthly income and expenses. Transfers are excluded. */
function monthTotals(month) {
  let income = 0;
  let expenses = 0;
  state.transactions.forEach(t => {
    if (monthOf(t.date) !== month) return;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expenses += t.amount;
  });
  return { income, expenses, net: income - expenses };
}

/* Expenses grouped by category for a month. */
function expensesByCategory(month) {
  const result = {};
  state.transactions.forEach(t => {
    if (t.type !== 'expense' || monthOf(t.date) !== month) return;
    result[t.category] = (result[t.category] || 0) + t.amount;
  });
  return result;
}

/* Sort transactions newest date first. */
function sortTransactions(list) {
  return list.slice().sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

/* =========================================================
   Toast and dialogs
   ========================================================= */

let toastTimer = null;

function showToast(message, type = 'success') {
  const toast = els.toast;
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle('error', type === 'error');
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

/* Ask the user to confirm an action. Resolves true only when confirmed. */
function confirmAction(message, confirmLabel = 'Delete') {
  return new Promise(resolve => {
    const dialog = els.confirmDialog;
    els.confirmMessage.textContent = message;
    els.confirmOk.textContent = confirmLabel;
    dialog.returnValue = '';
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'confirm');
    }, { once: true });
    dialog.showModal();
  });
}

els.confirmOk.addEventListener('click', () => {
  els.confirmDialog.close('confirm');
});

/* Close buttons inside all dialogs. */
function handleCloseButton(event) {
  const closer = event.target.closest('[data-close]');
  if (!closer) return false;
  const dialog = closer.closest('dialog');
  if (dialog) dialog.close();
  return true;
}

/* Clicking the dark backdrop closes a dialog. */
function handleBackdropClick(event) {
  if (event.target && event.target.tagName === 'DIALOG') {
    event.target.close();
  }
}

/* =========================================================
   Theme and navigation
   ========================================================= */

function applyTheme() {
  const theme = state.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  if (els.themeSelect) els.themeSelect.value = theme;
  if (els.themeToggle) {
    els.themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
}

function toggleTheme() {
  state.settings.theme = state.settings.theme === 'light' ? 'dark' : 'light';
  saveState();
  applyTheme();
}

function setView(viewName) {
  const views = $$('.view');
  const exists = views.some(v => v.id === 'view-' + viewName);
  if (!exists) return;
  ui.view = viewName;
  views.forEach(v => { v.hidden = v.id !== 'view-' + viewName; });
  $$('.nav-btn, .nav-item').forEach(btn => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* =========================================================
   Render: dashboard
   ========================================================= */

function renderAll() {
  applyTheme();
  renderDashboard();
  renderTransactions();
  renderAccounts();
  renderBudgets();
  renderGoals();
}

function renderDashboard() {
  const month = ui.dashMonth;
  els.dashMonth.value = month;
  els.dashGreeting.textContent = `Overview for ${monthLabel(month)}.`;

  const { income, expenses, net } = monthTotals(month);

  els.statBalance.textContent = formatPHP(totalBalance());
  els.statBalanceSub.textContent = `${plural(state.accounts.length, 'account')} tracked`;

  els.statIncome.textContent = formatPHP(income);
  els.statIncomeSub.textContent = monthLabel(month);

  els.statExpenses.textContent = formatPHP(expenses);
  els.statExpensesSub.textContent = monthLabel(month);

  els.statNet.textContent = formatPHP(net);
  els.statNet.classList.toggle('negative', net < 0);
  els.statNetSub.textContent = net < 0 ? 'Negative cash flow this month' : 'Positive cash flow this month';

  renderSpendingChart(month);
  renderDashBudgets(month);
  renderDashAccounts();
  renderRecentTransactions();
}

function renderSpendingChart(month) {
  const byCategory = expensesByCategory(month);
  const entries = Object.entries(byCategory)
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);

  if (total === 0) {
    els.spendingChart.innerHTML =
      '<svg viewBox="0 0 180 180" role="img" aria-label="No spending this month">' +
      '<circle cx="90" cy="90" r="62" fill="none" stroke="var(--donut-track)" stroke-width="16"/>' +
      '<text x="90" y="88" text-anchor="middle" class="donut-total" font-size="12">No spending</text>' +
      '<text x="90" y="104" text-anchor="middle" class="donut-sub">this month</text>' +
      '</svg>';
    els.spendingLegend.innerHTML =
      '<li class="legend-empty muted">Add an expense to see your spending breakdown.</li>';
    return;
  }

  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  let segments = '';

  entries.forEach(([category, amount], index) => {
    const fraction = amount / total;
    let length = fraction * circumference;
    /* Small gap between segments so they read as separate slices. */
    if (entries.length > 1 && length > 2) length -= 1.5;
    const color = CHART_COLORS[index % CHART_COLORS.length];
    segments +=
      `<circle class="donut-seg" cx="90" cy="90" r="${radius}" fill="none" ` +
      `stroke="${color}" stroke-width="16" ` +
      `stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}" ` +
      `stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 90 90)">` +
      `<title>${escapeHTML(category)}: ${formatPHP(amount)}</title></circle>`;
    offset += fraction * circumference;
  });

  els.spendingChart.innerHTML =
    '<svg viewBox="0 0 180 180" role="img" aria-label="Spending by category for ' + escapeHTML(monthLabel(month)) + '">' +
    `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="var(--donut-track)" stroke-width="16"/>` +
    segments +
    `<text x="90" y="86" text-anchor="middle" class="donut-total">${escapeHTML(formatPHP(total))}</text>` +
    '<text x="90" y="103" text-anchor="middle" class="donut-sub">spent</text>' +
    '</svg>';

  els.spendingLegend.innerHTML = entries.map(([category, amount], index) => {
    const color = CHART_COLORS[index % CHART_COLORS.length];
    const pct = Math.round((amount / total) * 100);
    return (
      '<li>' +
      `<span class="legend-dot" style="background:${color}"></span>` +
      `<span class="legend-name" title="${escapeHTML(category)}">${escapeHTML(category)}</span>` +
      `<span class="legend-val">${escapeHTML(formatPHP(amount))}<span class="legend-pct">${pct}%</span></span>` +
      '</li>'
    );
  }).join('');
}

function emptyStateHTML(title, text, buttonHTML = '') {
  return (
    '<div class="empty-state">' +
    `<div class="empty-title">${escapeHTML(title)}</div>` +
    `<div>${escapeHTML(text)}</div>` +
    (buttonHTML || '') +
    '</div>'
  );
}

function renderDashBudgets(month) {
  const budgets = state.budgets[month] || {};
  const entries = Object.entries(budgets).filter(([, amount]) => amount > 0);
  const byCategory = expensesByCategory(month);

  if (entries.length === 0) {
    els.dashBudgets.innerHTML = emptyStateHTML(
      'No budgets for this month',
      'Set a monthly limit for each expense category.',
      '<button type="button" class="btn btn-sm" data-view="budgets">Set budgets</button>'
    );
    return;
  }

  entries.sort((a, b) => b[1] - a[1]);
  els.dashBudgets.innerHTML = entries.map(([category, budget]) => {
    const spent = byCategory[category] || 0;
    const remaining = budget - spent;
    const over = spent > budget;
    const pct = Math.min(100, (spent / budget) * 100);
    const foot = over ? `Over by ${formatPHP(-remaining)}` : `Remaining ${formatPHP(remaining)}`;
    return (
      `<div class="budget-row ${over ? 'over' : ''}">` +
      '<div class="budget-top">' +
      `<span class="budget-name">${escapeHTML(category)}</span>` +
      `<span class="budget-nums">${escapeHTML(formatPHP(spent))} / ${escapeHTML(formatPHP(budget))}</span>` +
      '</div>' +
      `<div class="bar"><div class="bar-fill ${over ? 'over' : ''}" style="width:${pct.toFixed(1)}%"></div></div>` +
      `<div class="budget-foot ${over ? 'over' : ''}">${escapeHTML(foot)}</div>` +
      '</div>'
    );
  }).join('');
}

function renderDashAccounts() {
  if (state.accounts.length === 0) {
    els.dashAccounts.innerHTML = emptyStateHTML(
      'No accounts yet',
      'Add cash, bank, GCash or Maya to start tracking.',
      '<button type="button" class="btn btn-sm" data-action="new-account">Add account</button>'
    );
    return;
  }

  els.dashAccounts.innerHTML = state.accounts.map(a => {
    const balance = accountBalance(a.id);
    return (
      '<div class="list-row">' +
      '<div class="list-main">' +
      `<div class="list-title">${escapeHTML(a.name)}</div>` +
      `<div class="list-sub">${escapeHTML(ACCOUNT_TYPES[a.type])}</div>` +
      '</div>' +
      `<div class="list-amount ${balance < 0 ? 'text-danger' : ''}">${escapeHTML(formatPHP(balance))}</div>` +
      '</div>'
    );
  }).join('');
}

function renderRecentTransactions() {
  const recent = sortTransactions(state.transactions).slice(0, 5);

  if (recent.length === 0) {
    els.recentTransactions.innerHTML = emptyStateHTML(
      'No transactions yet',
      'Add your first income or expense to see it here.',
      '<button type="button" class="btn btn-sm btn-primary" data-action="new-transaction">Add transaction</button>'
    );
    return;
  }

  els.recentTransactions.innerHTML = recent.map(t => {
    const isTransfer = t.type === 'transfer';
    const from = accountById(t.accountId);
    const to = isTransfer ? accountById(t.toAccountId) : null;
    const title = isTransfer
      ? `${from ? from.name : 'Unknown'} → ${to ? to.name : 'Unknown'}`
      : t.category;
    const subParts = [formatDate(t.date)];
    if (t.notes) subParts.push(t.notes);
    const amountText = isTransfer
      ? formatPHP(t.amount)
      : (t.type === 'income' ? '+' : '-') + formatPHP(t.amount);
    const amountClass = isTransfer ? 'transfer' : (t.type === 'income' ? 'income' : 'expense');
    const cls = isTransfer ? 'transfer' : t.type;
    return (
      '<div class="list-row">' +
      '<div class="list-main">' +
      `<div class="list-title">${escapeHTML(title)}</div>` +
      `<div class="list-sub">${escapeHTML(subParts.join(' · '))}</div>` +
      '</div>' +
      `<div class="list-amount ${amountClass}">${escapeHTML(amountText)}</div>` +
      '</div>'
    );
  }).join('');
}

/* =========================================================
   Render: transactions
   ========================================================= */

function buildCategoryFilterOptions() {
  const select = els.txCategoryFilter;
  select.innerHTML =
    '<option value="all">All categories</option>' +
    '<optgroup label="Expense">' +
    EXPENSE_CATEGORIES.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('') +
    '</optgroup>' +
    '<optgroup label="Income">' +
    INCOME_CATEGORIES.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('') +
    '</optgroup>';
  select.value = ui.txFilters.category;
}

function transactionRowHTML(t) {
  const isTransfer = t.type === 'transfer';
  const from = accountById(t.accountId);
  const to = isTransfer ? accountById(t.toAccountId) : null;
  const fromName = from ? from.name : 'Unknown account';
  const toName = to ? to.name : 'Unknown account';

  const title = isTransfer ? `${fromName} → ${toName}` : t.category;
  const sub = isTransfer
    ? (t.notes || 'Transfer between accounts')
    : (fromName + (t.notes ? ' · ' + t.notes : ''));

  const badgeLabel = isTransfer ? 'Transfer' : (t.type === 'income' ? 'Income' : 'Expense');
  const amountText = isTransfer
    ? formatPHP(t.amount)
    : (t.type === 'income' ? '+' : '-') + formatPHP(t.amount);

  return (
    '<div class="tx-row">' +
    `<div class="tx-date">${escapeHTML(formatDate(t.date))}</div>` +
    '<div class="tx-main">' +
    `<div class="list-title">${escapeHTML(title)}</div>` +
    `<div class="list-sub">${escapeHTML(sub)}</div>` +
    '</div>' +
    `<span class="tx-type badge badge-${t.type}">${escapeHTML(badgeLabel)}</span>` +
    `<div class="tx-amount ${t.type}">${escapeHTML(amountText)}</div>` +
    '<div class="tx-actions">' +
    `<button type="button" class="btn-icon" data-action="edit-transaction" data-id="${escapeHTML(t.id)}" aria-label="Edit transaction" title="Edit">` +
    '<svg class="icon" aria-hidden="true"><use href="#icon-edit"/></svg></button>' +
    `<button type="button" class="btn-icon danger" data-action="delete-transaction" data-id="${escapeHTML(t.id)}" aria-label="Delete transaction" title="Delete">` +
    '<svg class="icon" aria-hidden="true"><use href="#icon-trash"/></svg></button>' +
    '</div>' +
    '</div>'
  );
}

function matchesSearch(t, query) {
  const from = accountById(t.accountId);
  const to = t.type === 'transfer' ? accountById(t.toAccountId) : null;
  const haystack = [
    t.category, t.notes,
    from ? from.name : '', to ? to.name : '',
    t.type, formatPHP(t.amount), t.date
  ].join(' ').toLowerCase();
  return haystack.includes(query);
}

function renderTransactions() {
  /* Month filter options: every month in use, plus the current month. */
  const months = new Set(state.transactions.map(t => monthOf(t.date)));
  months.add(currentMonth());
  if (ui.txFilters.month !== 'all') months.add(ui.txFilters.month);
  const sortedMonths = Array.from(months).sort().reverse();

  els.txMonthFilter.innerHTML =
    '<option value="all">All months</option>' +
    sortedMonths.map(m => `<option value="${escapeHTML(m)}">${escapeHTML(monthLabel(m))}</option>`).join('');

  els.txMonthFilter.value = ui.txFilters.month;
  els.txTypeFilter.value = ui.txFilters.type;
  els.txCategoryFilter.value = ui.txFilters.category;

  const f = ui.txFilters;
  const query = f.search.trim().toLowerCase();
  let list = sortTransactions(state.transactions);

  if (f.month !== 'all') list = list.filter(t => monthOf(t.date) === f.month);
  if (f.type !== 'all') list = list.filter(t => t.type === f.type);
  if (f.category !== 'all') list = list.filter(t => t.category === f.category);
  if (query) list = list.filter(t => matchesSearch(t, query));

  els.txCount.textContent = `${plural(list.length, 'transaction')} shown`;

  const hasFilters = Boolean(query) || f.month !== 'all' || f.type !== 'all' || f.category !== 'all';

  if (list.length === 0) {
    if (state.transactions.length === 0 && !hasFilters) {
      els.transactionsList.innerHTML = emptyStateHTML(
        'No transactions yet',
        'Add your first income or expense. You can edit or delete it later.',
        '<button type="button" class="btn btn-sm btn-primary" data-action="new-transaction">Add transaction</button>'
      );
    } else if (hasFilters) {
      els.transactionsList.innerHTML = emptyStateHTML(
        'No transactions match these filters',
        'Try a different month, type, category or search word.',
        '<button type="button" class="btn btn-sm" data-action="clear-filters">Clear filters</button>'
      );
    } else {
      els.transactionsList.innerHTML = emptyStateHTML('No transactions yet', 'Add a transaction to get started.');
    }
    return;
  }

  els.transactionsList.innerHTML = list.map(transactionRowHTML).join('');
}

/* =========================================================
   Render: accounts
   ========================================================= */

function renderAccounts() {
  if (state.accounts.length === 0) {
    els.accountsGrid.innerHTML =
      '<div class="card" style="grid-column:1/-1">' +
      emptyStateHTML(
        'No accounts yet',
        'Add cash, bank, GCash or Maya to track balances.',
        '<button type="button" class="btn btn-sm btn-primary" data-action="new-account">Add account</button>'
      ) +
      '</div>';
    return;
  }

  els.accountsGrid.innerHTML = state.accounts.map(a => {
    const balance = accountBalance(a.id);
    return (
      '<div class="card account-card">' +
      '<div class="account-head">' +
      `<div><div class="list-sub">${escapeHTML(ACCOUNT_TYPES[a.type])}</div><h3>${escapeHTML(a.name)}</h3></div>` +
      `<span class="badge badge-transfer">${escapeHTML(ACCOUNT_TYPES[a.type])}</span>` +
      '</div>' +
      `<div class="account-balance ${balance < 0 ? 'text-danger' : ''}">${escapeHTML(formatPHP(balance))}</div>` +
      `<div class="account-meta">Opening balance: ${escapeHTML(formatPHP(a.opening))}</div>` +
      '<div class="card-actions" style="margin-top:4px">' +
      `<button type="button" class="btn btn-sm" data-action="transfer-from" data-id="${escapeHTML(a.id)}">Transfer</button>` +
      `<button type="button" class="btn btn-sm btn-ghost" data-action="edit-account" data-id="${escapeHTML(a.id)}">Edit</button>` +
      `<button type="button" class="btn btn-sm btn-ghost text-danger" data-action="delete-account" data-id="${escapeHTML(a.id)}">Delete</button>` +
      '</div>' +
      '</div>'
    );
  }).join('');
}

/* =========================================================
   Render: budgets
   ========================================================= */

function renderBudgets() {
  const month = ui.budgetMonth;
  els.budgetMonth.value = month;
  els.budgetError.textContent = '';

  const budgets = state.budgets[month] || {};
  const byCategory = expensesByCategory(month);

  /* Summary: budgeted totals only, so the numbers agree with the rows. */
  let totalBudget = 0;
  let spentBudgeted = 0;
  EXPENSE_CATEGORIES.forEach(cat => {
    const budget = budgets[cat] || 0;
    if (budget > 0) {
      totalBudget += budget;
      spentBudgeted += byCategory[cat] || 0;
    }
  });
  const remainingBudget = totalBudget - spentBudgeted;

  els.budgetSummary.innerHTML =
    '<div class="mini-stat"><span class="mini-label">Total budget</span>' +
    `<span class="mini-value">${escapeHTML(formatPHP(totalBudget))}</span></div>` +
    '<div class="mini-stat"><span class="mini-label">Spent against budget</span>' +
    `<span class="mini-value">${escapeHTML(formatPHP(spentBudgeted))}</span></div>` +
    '<div class="mini-stat"><span class="mini-label">Remaining budget</span>' +
    `<span class="mini-value ${remainingBudget < 0 ? 'text-danger' : ''}">${escapeHTML(formatPHP(remainingBudget))}</span></div>`;

  els.budgetList.innerHTML = EXPENSE_CATEGORIES.map(cat => {
    const budget = budgets[cat] || 0;
    const spent = byCategory[cat] || 0;
    const remaining = budget - spent;
    const over = budget > 0 && spent > budget;
    const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;

    let detail = '<div class="budget-foot">No budget set for this month</div>';
    if (budget > 0) {
      const foot = over ? `Over by ${formatPHP(-remaining)}` : `Remaining ${formatPHP(remaining)}`;
      detail =
        `<div class="bar"><div class="bar-fill ${over ? 'over' : ''}" style="width:${pct.toFixed(1)}%"></div></div>` +
        `<div class="budget-foot ${over ? 'over' : ''}">${escapeHTML(foot)}</div>`;
    }

    return (
      `<div class="budget-edit-row ${over ? 'over' : ''}">` +
      '<div class="budget-edit-main">' +
      '<div class="budget-top">' +
      `<span class="budget-name">${escapeHTML(cat)}</span>` +
      `<span class="budget-nums">Spent ${escapeHTML(formatPHP(spent))}${budget > 0 ? ' · Budget ' + escapeHTML(formatPHP(budget)) : ''}</span>` +
      '</div>' +
      detail +
      '</div>' +
      '<label class="budget-input-wrap">' +
      `<span>Budget (₱) for ${escapeHTML(cat)}</span>` +
      `<input type="text" inputmode="decimal" class="input budget-input" autocomplete="off" placeholder="0.00" ` +
      `data-category="${escapeHTML(cat)}" value="${budget > 0 ? toInputAmount(budget) : ''}">` +
      '</label>' +
      '</div>'
    );
  }).join('');
}

/* =========================================================
   Render: goals
   ========================================================= */

function renderGoals() {
  if (state.goals.length === 0) {
    els.goalsGrid.innerHTML =
      '<div class="card" style="grid-column:1/-1">' +
      emptyStateHTML(
        'No savings goals yet',
        'Create a goal with a target amount and an optional target date.',
        '<button type="button" class="btn btn-sm btn-primary" data-action="new-goal">New goal</button>'
      ) +
      '</div>';
    return;
  }

  els.goalsGrid.innerHTML = state.goals.map(goal => {
    const allocated = goal.contributions.reduce((sum, c) => sum + c.amount, 0);
    const remaining = Math.max(0, goal.target - allocated);
    const reached = allocated >= goal.target;
    const overTarget = allocated > goal.target;
    const pct = Math.min(100, (allocated / goal.target) * 100);

    let statusText;
    if (reached) statusText = overTarget ? `Over target by ${formatPHP(allocated - goal.target)}` : 'Target reached';
    else statusText = `Remaining ${formatPHP(remaining)}`;

    const dateText = goal.targetDate ? `Target date: ${formatDate(goal.targetDate)}` : 'No target date';

    const contributions = goal.contributions.slice().sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return 0;
    });

    const contribHTML = contributions.length === 0
      ? '<div class="list-sub" style="padding-top:6px;border-top:1px solid var(--border)">No contributions yet.</div>'
      : '<ul class="contrib-list">' + contributions.map(c =>
          '<li>' +
          `<span>${escapeHTML(formatDate(c.date))}</span>` +
          `<span class="contrib-amount">${escapeHTML(formatPHP(c.amount))}</span>` +
          `<button type="button" class="btn-icon danger" data-action="delete-contribution" data-goal="${escapeHTML(goal.id)}" data-id="${escapeHTML(c.id)}" aria-label="Remove contribution" title="Remove contribution">` +
          '<svg class="icon" aria-hidden="true"><use href="#icon-x"/></svg></button>' +
          '</li>'
        ).join('') + '</ul>';

    return (
      '<div class="card goal-card">' +
      '<div class="card-head">' +
      `<h3 class="goal-name">${escapeHTML(goal.name)}</h3>` +
      (reached ? '<span class="badge badge-income">Goal reached</span>' : '') +
      '</div>' +
      '<div class="goal-target">' +
      `<span class="goal-allocation">${escapeHTML(formatPHP(allocated))}</span>` +
      `<span class="goal-of">of ${escapeHTML(formatPHP(goal.target))}</span>` +
      '</div>' +
      `<div class="bar"><div class="bar-fill ${reached ? 'done' : ''}" style="width:${pct.toFixed(1)}%"></div></div>` +
      '<div class="goal-meta">' +
      `<span>${escapeHTML(statusText)}</span>` +
      `<span>${escapeHTML(dateText)}</span>` +
      '</div>' +
      contribHTML +
      '<div class="card-actions" style="margin-top:4px">' +
      `<button type="button" class="btn btn-primary btn-sm" data-action="add-contribution" data-id="${escapeHTML(goal.id)}">Add contribution</button>` +
      `<button type="button" class="btn btn-sm btn-ghost text-danger" data-action="delete-goal" data-id="${escapeHTML(goal.id)}">Delete goal</button>` +
      '</div>' +
      '</div>'
    );
  }).join('');
}

/* =========================================================
   Transaction dialog
   ========================================================= */

function fillAccountSelect(select, selectedId = '') {
  select.innerHTML = state.accounts
    .map(a => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)} · ${escapeHTML(ACCOUNT_TYPES[a.type])}</option>`)
    .join('');
  if (selectedId && state.accounts.some(a => a.id === selectedId)) select.value = selectedId;
}

function syncTxCategoryOptions(type, selectedCategory = '') {
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  els.txCategory.innerHTML = list
    .map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`)
    .join('');
  if (selectedCategory && list.includes(selectedCategory)) els.txCategory.value = selectedCategory;
}

function openTransactionDialog(tx = null) {
  if (!tx && state.accounts.length === 0) {
    showToast('Add an account first.', 'error');
    openAccountDialog();
    return;
  }

  els.txError.textContent = '';
  els.txForm.reset();

  if (tx) {
    els.txDialogTitle.textContent = 'Edit transaction';
    els.txId.value = tx.id;
    els.txType.value = tx.type;
    els.txAmount.value = toInputAmount(tx.amount);
    els.txDate.value = tx.date;
    fillAccountSelect(els.txAccount, tx.accountId);
    syncTxCategoryOptions(tx.type, tx.category);
    els.txNotes.value = tx.notes || '';
  } else {
    els.txDialogTitle.textContent = 'Add transaction';
    els.txId.value = '';
    els.txType.value = 'expense';
    els.txDate.value = todayISO();
    fillAccountSelect(els.txAccount);
    syncTxCategoryOptions('expense');
  }

  els.txDialog.showModal();
  els.txAmount.focus();
}

function onTransactionSubmit(event) {
  event.preventDefault();

  const id = els.txId.value;
  const type = els.txType.value;
  const amount = parseMoney(els.txAmount.value);
  const date = els.txDate.value;
  const category = els.txCategory.value;
  const accountId = els.txAccount.value;
  const notes = els.txNotes.value.trim().slice(0, NOTES_MAX);

  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  if (amount === null) {
    els.txError.textContent = 'Enter a positive amount with up to 2 decimals.';
    els.txAmount.focus();
    return;
  }
  if (!isValidDateString(date)) {
    els.txError.textContent = 'Choose a valid date.';
    els.txDate.focus();
    return;
  }
  if (!list.includes(category)) {
    els.txError.textContent = 'Choose a category.';
    els.txCategory.focus();
    return;
  }
  if (!accountById(accountId)) {
    els.txError.textContent = 'Choose an account.';
    els.txAccount.focus();
    return;
  }

  if (id) {
    const existing = transactionById(id);
    if (!existing) {
      els.txError.textContent = 'This transaction no longer exists.';
      return;
    }
    existing.type = type;
    existing.amount = amount;
    existing.date = date;
    existing.category = category;
    existing.accountId = accountId;
    existing.notes = notes;
    existing.toAccountId = '';
  } else {
    state.transactions.push({
      id: uid(),
      type,
      amount,
      date,
      category,
      accountId,
      toAccountId: '',
      notes,
      createdAt: Date.now()
    });
  }

  els.txDialog.close();
  saveState();
  renderAll();
  showToast(id ? 'Transaction updated.' : 'Transaction added.');
}

/* =========================================================
   Transfer dialog
   ========================================================= */

function openTransferDialog(presetFrom = '', tx = null) {
  if (state.accounts.length < 2) {
    showToast('Transfers need at least two accounts.', 'error');
    return;
  }

  els.trError.textContent = '';
  els.transferForm.reset();

  if (tx) {
    els.transferDialogTitle.textContent = 'Edit transfer';
    els.trId.value = tx.id;
    fillAccountSelect(els.trFrom, tx.accountId);
    fillAccountSelect(els.trTo, tx.toAccountId);
    els.trAmount.value = toInputAmount(tx.amount);
    els.trDate.value = tx.date;
    els.trNotes.value = tx.notes || '';
  } else {
    els.transferDialogTitle.textContent = 'Record transfer';
    els.trId.value = '';
    const fromId = state.accounts.some(a => a.id === presetFrom) ? presetFrom : state.accounts[0].id;
    const toId = (state.accounts.find(a => a.id !== fromId) || state.accounts[0]).id;
    fillAccountSelect(els.trFrom, fromId);
    fillAccountSelect(els.trTo, toId);
    els.trDate.value = todayISO();
  }

  els.transferDialog.showModal();
  els.trAmount.focus();
}

function onTransferSubmit(event) {
  event.preventDefault();

  const id = els.trId.value;
  const fromId = els.trFrom.value;
  const toId = els.trTo.value;
  const amount = parseMoney(els.trAmount.value);
  const date = els.trDate.value;
  const notes = els.trNotes.value.trim().slice(0, NOTES_MAX);

  if (!accountById(fromId) || !accountById(toId)) {
    els.trError.textContent = 'Choose two valid accounts.';
    return;
  }
  if (fromId === toId) {
    els.trError.textContent = 'Choose two different accounts for a transfer.';
    els.trTo.focus();
    return;
  }
  if (amount === null) {
    els.trError.textContent = 'Enter a positive amount with up to 2 decimals.';
    els.trAmount.focus();
    return;
  }
  if (!isValidDateString(date)) {
    els.trError.textContent = 'Choose a valid date.';
    els.trDate.focus();
    return;
  }

  if (id) {
    const existing = transactionById(id);
    if (!existing) {
      els.trError.textContent = 'This transfer no longer exists.';
      return;
    }
    existing.type = 'transfer';
    existing.accountId = fromId;
    existing.toAccountId = toId;
    existing.amount = amount;
    existing.date = date;
    existing.category = '';
    existing.notes = notes;
  } else {
    state.transactions.push({
      id: uid(),
      type: 'transfer',
      accountId: fromId,
      toAccountId: toId,
      amount,
      date,
      category: '',
      notes,
      createdAt: Date.now()
    });
  }

  els.transferDialog.close();
  saveState();
  renderAll();
  showToast(id ? 'Transfer updated.' : 'Transfer recorded. Totals are unchanged.');
}

/* =========================================================
   Account dialog
   ========================================================= */

function openAccountDialog(account = null) {
  els.accError.textContent = '';
  els.accountForm.reset();

  if (account) {
    els.accountDialogTitle.textContent = 'Edit account';
    els.accId.value = account.id;
    els.accName.value = account.name;
    els.accType.value = account.type;
    els.accOpening.value = toInputAmount(account.opening);
  } else {
    els.accountDialogTitle.textContent = 'Add account';
    els.accId.value = '';
    els.accType.value = 'cash';
    els.accOpening.value = '0.00';
  }

  els.accountDialog.showModal();
  els.accName.focus();
}

function onAccountSubmit(event) {
  event.preventDefault();

  const id = els.accId.value;
  const name = els.accName.value.trim().slice(0, 60);
  const type = els.accType.value;
  const opening = parseMoney(els.accOpening.value, true);

  if (!name) {
    els.accError.textContent = 'Enter an account name.';
    els.accName.focus();
    return;
  }
  if (!Object.prototype.hasOwnProperty.call(ACCOUNT_TYPES, type)) {
    els.accError.textContent = 'Choose a valid account type.';
    return;
  }
  if (opening === null) {
    els.accError.textContent = 'Enter an opening balance of 0 or more, with up to 2 decimals.';
    els.accOpening.focus();
    return;
  }

  if (id) {
    const existing = accountById(id);
    if (!existing) {
      els.accError.textContent = 'This account no longer exists.';
      return;
    }
    existing.name = name;
    existing.type = type;
    existing.opening = opening;
  } else {
    state.accounts.push({ id: uid(), name, type, opening });
  }

  els.accountDialog.close();
  saveState();
  renderAll();
  showToast(id ? 'Account updated.' : 'Account added.');
}

/* =========================================================
   Budgets form
   ========================================================= */

function onBudgetSubmit(event) {
  event.preventDefault();
  const month = ui.budgetMonth;
  const inputs = $$('.budget-input', els.budgetList);
  const clean = {};

  for (const input of inputs) {
    const category = input.dataset.category;
    const raw = input.value.trim();
    if (!EXPENSE_CATEGORIES.includes(category)) continue;

    let amount = 0;
    if (raw !== '') {
      const parsed = parseMoney(raw, true);
      if (parsed === null) {
        els.budgetError.textContent = `Enter a valid budget for "${category}" (0 or more, up to 2 decimals).`;
        input.focus();
        return;
      }
      amount = parsed;
    }
    if (amount > 0) clean[category] = amount;
  }

  if (Object.keys(clean).length > 0) state.budgets[month] = clean;
  else delete state.budgets[month];

  els.budgetError.textContent = '';
  saveState();
  renderAll();
  showToast(`Budgets saved for ${monthLabel(month)}.`);
}

/* =========================================================
   Goals dialogs
   ========================================================= */

function openGoalDialog() {
  els.goalError.textContent = '';
  els.goalForm.reset();
  els.goalDialog.showModal();
  els.goalName.focus();
}

function onGoalSubmit(event) {
  event.preventDefault();

  const name = els.goalName.value.trim().slice(0, 60);
  const target = parseMoney(els.goalTarget.value);
  const targetDate = els.goalDate.value;

  if (!name) {
    els.goalError.textContent = 'Enter a goal name.';
    els.goalName.focus();
    return;
  }
  if (target === null) {
    els.goalError.textContent = 'Enter a positive target amount with up to 2 decimals.';
    els.goalTarget.focus();
    return;
  }
  if (targetDate && !isValidDateString(targetDate)) {
    els.goalError.textContent = 'Choose a valid target date, or leave it empty.';
    els.goalDate.focus();
    return;
  }

  state.goals.push({
    id: uid(),
    name,
    target,
    targetDate: targetDate || '',
    contributions: []
  });

  els.goalDialog.close();
  saveState();
  renderAll();
  showToast('Savings goal created.');
}

function openContributionDialog(goal) {
  if (!goal) return;
  els.contribError.textContent = '';
  els.contributionForm.reset();
  els.contribGoalId.value = goal.id;
  els.contribGoalName.textContent = goal.name;
  els.contribDate.value = todayISO();
  els.contributionDialog.showModal();
  els.contribAmount.focus();
}

function onContributionSubmit(event) {
  event.preventDefault();

  const goal = goalById(els.contribGoalId.value);
  const amount = parseMoney(els.contribAmount.value);
  const date = els.contribDate.value;

  if (!goal) {
    els.contribError.textContent = 'This goal no longer exists.';
    return;
  }
  if (amount === null) {
    els.contribError.textContent = 'Enter a positive amount with up to 2 decimals.';
    els.contribAmount.focus();
    return;
  }
  if (!isValidDateString(date)) {
    els.contribError.textContent = 'Choose a valid date.';
    els.contribDate.focus();
    return;
  }

  goal.contributions.push({ id: uid(), amount, date });

  els.contributionDialog.close();
  saveState();
  renderAll();
  showToast('Contribution added. Account balances are unchanged.');
}

/* =========================================================
   Backup, import and reset
   ========================================================= */

function exportBackup() {
  const payload = {
    app: 'Mint',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    data: state
  };

  try {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mint-backup-${todayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported.');
  } catch (err) {
    console.error('Mint: export failed.', err);
    showToast('Could not export backup.', 'error');
  }
}

async function onImportFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw new Error('The file is not valid JSON.');
    }

    /* Accept our export wrapper or a bare data object. */
    const raw = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
      ? parsed.data
      : parsed;

    const nextState = validateState(raw);

    const ok = await confirmAction(
      'Replace all current data with this backup? This cannot be undone.',
      'Replace data'
    );
    if (!ok) return;

    state = nextState;
    ui.dashMonth = currentMonth();
    ui.budgetMonth = currentMonth();
    ui.txFilters = { search: '', month: 'all', type: 'all', category: 'all' };
    els.txSearch.value = '';

    saveState();
    applyTheme();
    renderAll();
    showToast('Backup restored.');
  } catch (err) {
    console.error('Mint: import failed.', err);
    showToast('Import failed: ' + (err.message || 'invalid backup file'), 'error');
  } finally {
    event.target.value = '';
  }
}

async function resetData() {
  const ok = await confirmAction(
    'Reset all data? This deletes all transactions, budgets and goals, and restores the default accounts.',
    'Reset data'
  );
  if (!ok) return;

  state = defaultState();
  ui.dashMonth = currentMonth();
  ui.budgetMonth = currentMonth();
  ui.txFilters = { search: '', month: 'all', type: 'all', category: 'all' };
  els.txSearch.value = '';

  saveState();
  applyTheme();
  renderAll();
  showToast('All data was reset.');
}

/* =========================================================
   Delete actions
   ========================================================= */

async function deleteTransaction(id) {
  const tx = transactionById(id);
  if (!tx) return;

  const isTransfer = tx.type === 'transfer';
  const label = isTransfer
    ? `Delete this ${formatPHP(tx.amount)} transfer dated ${formatDate(tx.date)}?`
    : `Delete this ${tx.type} of ${formatPHP(tx.amount)} (${tx.category}) dated ${formatDate(tx.date)}?`;
  const subtitle = isTransfer ? 'Transfer amounts are not income or expenses.' : 'Totals and budgets will update.';
  const ok = await confirmAction(`${label} ${subtitle}`, 'Delete');
  if (!ok) return;

  state.transactions = state.transactions.filter(t => t.id !== id);
  saveState();
  renderAll();
  showToast(isTransfer ? 'Transfer deleted.' : 'Transaction deleted.');
}

async function deleteAccount(id) {
  const account = accountById(id);
  if (!account) return;

  const used = state.transactions.some(t => t.accountId === id || t.toAccountId === id);
  if (used) {
    showToast('This account has transactions. Delete or edit those records first.', 'error');
    return;
  }

  const ok = await confirmAction(`Delete account "${account.name}"?`, 'Delete');
  if (!ok) return;

  state.accounts = state.accounts.filter(a => a.id !== id);
  saveState();
  renderAll();
  showToast('Account deleted.');
}

async function deleteGoal(id) {
  const goal = goalById(id);
  if (!goal) return;

  const ok = await confirmAction(`Delete goal "${goal.name}" and all of its contributions?`, 'Delete');
  if (!ok) return;

  state.goals = state.goals.filter(g => g.id !== id);
  saveState();
  renderAll();
  showToast('Goal deleted.');
}

async function deleteContribution(goalId, contributionId) {
  const goal = goalById(goalId);
  if (!goal) return;

  const contribution = goal.contributions.find(c => c.id === contributionId);
  if (!contribution) return;

  const ok = await confirmAction(
    `Remove the ${formatPHP(contribution.amount)} contribution dated ${formatDate(contribution.date)}?`,
    'Remove'
  );
  if (!ok) return;

  goal.contributions = goal.contributions.filter(c => c.id !== contributionId);
  saveState();
  renderAll();
  showToast('Contribution removed.');
}

/* =========================================================
   Event handling
   ========================================================= */

function onDocumentClick(event) {
  /* Close buttons inside dialogs. */
  if (handleCloseButton(event)) return;

  /* Navigation (sidebar, bottom nav, and "Manage" style shortcuts). */
  const viewBtn = event.target.closest('[data-view]');
  if (viewBtn) {
    setView(viewBtn.dataset.view);
    return;
  }

  const actionBtn = event.target.closest('[data-action]');
  if (!actionBtn) return;

  const action = actionBtn.dataset.action;
  const id = actionBtn.dataset.id;

  switch (action) {
    case 'new-transaction':
      openTransactionDialog();
      break;
    case 'new-transfer':
      openTransferDialog();
      break;
    case 'new-account':
      openAccountDialog();
      break;
    case 'new-goal':
      openGoalDialog();
      break;
    case 'edit-transaction': {
      const tx = transactionById(id);
      if (!tx) break;
      if (tx.type === 'transfer') openTransferDialog('', tx);
      else openTransactionDialog(tx);
      break;
    }
    case 'delete-transaction':
      deleteTransaction(id);
      break;
    case 'transfer-from':
      openTransferDialog(id);
      break;
    case 'edit-account': {
      const account = accountById(id);
      if (account) openAccountDialog(account);
      break;
    }
    case 'delete-account':
      deleteAccount(id);
      break;
    case 'add-contribution':
      openContributionDialog(goalById(id));
      break;
    case 'delete-contribution':
      deleteContribution(actionBtn.dataset.goal, id);
      break;
    case 'delete-goal':
      deleteGoal(id);
      break;
    case 'clear-filters':
      ui.txFilters = { search: '', month: 'all', type: 'all', category: 'all' };
      els.txSearch.value = '';
      renderTransactions();
      break;
    case 'export':
      exportBackup();
      break;
    case 'import':
      els.importFile.click();
      break;
    case 'reset':
      resetData();
      break;
    default:
      break;
  }
}

function onDashMonthChange() {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(els.dashMonth.value)) {
    ui.dashMonth = els.dashMonth.value;
  }
  renderDashboard();
}

function onBudgetMonthChange() {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(els.budgetMonth.value)) {
    ui.budgetMonth = els.budgetMonth.value;
  }
  renderBudgets();
}

function bindEvents() {
  document.addEventListener('click', onDocumentClick);
  $$('dialog').forEach(dialog => dialog.addEventListener('click', handleBackdropClick));

  els.themeToggle.addEventListener('click', toggleTheme);
  els.themeSelect.addEventListener('change', () => {
    state.settings.theme = els.themeSelect.value === 'light' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  els.dashMonth.addEventListener('change', onDashMonthChange);
  els.budgetMonth.addEventListener('change', onBudgetMonthChange);

  /* Transaction filters */
  els.txSearch.addEventListener('input', () => {
    ui.txFilters.search = els.txSearch.value;
    renderTransactions();
  });
  els.txMonthFilter.addEventListener('change', () => {
    ui.txFilters.month = els.txMonthFilter.value;
    renderTransactions();
  });
  els.txTypeFilter.addEventListener('change', () => {
    ui.txFilters.type = els.txTypeFilter.value;
    renderTransactions();
  });
  els.txCategoryFilter.addEventListener('change', () => {
    ui.txFilters.category = els.txCategoryFilter.value;
    renderTransactions();
  });

  /* Dialog forms */
  els.txType.addEventListener('change', () => syncTxCategoryOptions(els.txType.value));
  els.txForm.addEventListener('submit', onTransactionSubmit);
  els.transferForm.addEventListener('submit', onTransferSubmit);
  els.accountForm.addEventListener('submit', onAccountSubmit);
  els.goalForm.addEventListener('submit', onGoalSubmit);
  els.contributionForm.addEventListener('submit', onContributionSubmit);
  els.budgetForm.addEventListener('submit', onBudgetSubmit);

  els.importFile.addEventListener('change', onImportFile);
}

/* =========================================================
   Start
   ========================================================= */

function init() {
  buildCategoryFilterOptions();
  bindEvents();
  applyTheme();
  setView('dashboard');
  renderAll();
}

init();
