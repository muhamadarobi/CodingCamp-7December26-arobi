// ── Local Storage Keys ────────────────────────────────────────────────────────

const LS_TRANSACTIONS = 'ebv_transactions';
const LS_LIMIT        = 'ebv_limit';
const LS_THEME        = 'ebv_theme';

// ── State ─────────────────────────────────────────────────────────────────────

let transactions   = [];      // Array of { id, name, amount, category }
let spendingLimit  = 0;       // Number; 0 means no limit set
let sortKey        = 'none';  // 'none' | 'amount-asc' | 'amount-desc' | 'category'

// ── SVG Icon Strings ──────────────────────────────────────────────────────────

const MOON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const SUN_SVG  = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Format a number as Indonesian Rupiah.
 * e.g. formatRupiah(15000) → "Rp 15.000"
 * Uses a non-breaking space so "Rp" never wraps away from its number.
 */
function formatRupiah(amount) {
  return 'Rp\u00a0' + Number(amount).toLocaleString('id-ID');
}

// ── Custom Dropdown ───────────────────────────────────────────────────────────
//
// Replaces the browser's native <select> popup with a styled listbox while the
// real <select> stays in the DOM (hidden) as the single source of truth.
// Existing code keeps reading select.value and listening for 'change'.
// Follows the WAI-ARIA "select-only combobox" pattern for keyboard + AT support.

const CHEVRON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1l5 5 5-5"/></svg>';
const CHECK_SVG   = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

let openDropdown = null; // the one dropdown currently open, if any

/** Escape a string for safe insertion into innerHTML. */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/** Focus a form control, or its custom dropdown trigger if it was enhanced. */
function focusControl(el) {
  (el._dropdown ? el._dropdown.trigger : el).focus();
}

/** Re-read a select's value into its custom dropdown (after setting .value in code). */
function syncDropdown(el) {
  if (el._dropdown) el._dropdown.sync();
}

function enhanceSelect(select) {
  const id         = select.id;
  const compact    = select.classList.contains('field--compact');
  const withSwatch = select.hasAttribute('data-swatch');

  // Options with an empty value act as the placeholder, not a choice
  const allOptions  = Array.from(select.options);
  const placeholder = allOptions.find(function (o) { return o.value === ''; });
  const choices     = allOptions.filter(function (o) { return o.value !== ''; });

  // Find the visible (or visually-hidden) label text to name the combobox
  let labelEl = document.querySelector('label[for="' + id + '"]');
  if (!labelEl) {
    const wrapping = select.closest('label');
    labelEl = wrapping && wrapping.querySelector('.visually-hidden');
  }
  if (labelEl && !labelEl.id) labelEl.id = id + 'Label';

  // ── Build DOM ──
  const wrap = document.createElement('div');
  wrap.className = 'dropdown' +
    (compact ? ' dropdown--compact' : '') +
    (select.dataset.align === 'end' ? ' dropdown--end' : '');

  const trigger = document.createElement('button');
  trigger.type      = 'button';
  trigger.id        = id + 'Trigger';
  trigger.className = 'field dropdown__trigger' + (compact ? ' field--compact' : '');
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', id + 'Listbox');
  if (labelEl) trigger.setAttribute('aria-labelledby', labelEl.id);

  // The sizer reserves the width of the longest option so the trigger never jumps
  const sizer = allOptions.map(function (o) {
    return '<span>' + (withSwatch ? '<i class="dropdown__swatch"></i>' : '') + escapeHtml(o.text) + '</span>';
  }).join('');

  trigger.innerHTML =
    '<span class="dropdown__value-wrap">' +
      '<span class="dropdown__value"></span>' +
      '<span class="dropdown__sizer" aria-hidden="true">' + sizer + '</span>' +
    '</span>' +
    '<span class="dropdown__chevron" aria-hidden="true">' + CHEVRON_SVG + '</span>';

  const valueEl = trigger.querySelector('.dropdown__value');

  const list = document.createElement('ul');
  list.id        = id + 'Listbox';
  list.className = 'dropdown__list';
  list.tabIndex  = -1;
  list.setAttribute('role', 'listbox');
  if (labelEl) list.setAttribute('aria-labelledby', labelEl.id);

  const items = choices.map(function (opt, i) {
    const li = document.createElement('li');
    li.id            = id + 'Opt' + i;
    li.className     = 'dropdown__option';
    li.dataset.value = opt.value;
    li.setAttribute('role', 'option');
    li.innerHTML =
      (withSwatch ? '<span class="dropdown__swatch" data-category="' + escapeHtml(opt.value) + '" aria-hidden="true"></span>' : '') +
      '<span class="dropdown__option-text">' + escapeHtml(opt.text) + '</span>' +
      '<span class="dropdown__check" aria-hidden="true">' + CHECK_SVG + '</span>';
    list.appendChild(li);
    return li;
  });

  wrap.appendChild(trigger);
  wrap.appendChild(list);
  select.insertAdjacentElement('afterend', wrap);
  select.hidden   = true;
  select.tabIndex = -1;

  // ── State ──
  let activeIndex = -1;
  let typeBuffer  = '';
  let typeTimer   = null;

  function selectedIndex() {
    return items.findIndex(function (li) { return li.dataset.value === select.value; });
  }

  function sync() {
    const idx = selectedIndex();
    items.forEach(function (li, i) {
      li.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    if (idx >= 0) {
      const opt = choices[idx];
      valueEl.classList.remove('dropdown__value--placeholder');
      valueEl.innerHTML =
        (withSwatch ? '<span class="dropdown__swatch" data-category="' + escapeHtml(opt.value) + '" aria-hidden="true"></span>' : '') +
        '<span class="dropdown__value-text">' + escapeHtml(opt.text) + '</span>';
    } else {
      valueEl.classList.add('dropdown__value--placeholder');
      valueEl.innerHTML = '<span class="dropdown__value-text">' +
        escapeHtml(placeholder ? placeholder.text : '') + '</span>';
    }
  }

  function setActive(i) {
    if (!items.length) return;
    activeIndex = Math.max(0, Math.min(items.length - 1, i));
    items.forEach(function (li, j) { li.classList.toggle('is-active', j === activeIndex); });
    trigger.setAttribute('aria-activedescendant', items[activeIndex].id);
    items[activeIndex].scrollIntoView({ block: 'nearest' });
  }

  function isOpen() { return wrap.classList.contains('is-open'); }

  function open() {
    if (isOpen()) return;
    if (openDropdown) openDropdown.close();

    // Open upward when there is not enough room below the trigger
    const rect  = trigger.getBoundingClientRect();
    const listH = list.scrollHeight + 8;
    wrap.classList.toggle('dropdown--up',
      window.innerHeight - rect.bottom < listH && rect.top > listH);

    wrap.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    setActive(selectedIndex() >= 0 ? selectedIndex() : 0);
    openDropdown = api;
  }

  function close() {
    if (!isOpen()) return;
    wrap.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    items.forEach(function (li) { li.classList.remove('is-active'); });
    if (openDropdown === api) openDropdown = null;
  }

  function choose(i) {
    const li = items[i];
    if (!li) return;
    if (select.value !== li.dataset.value) {
      select.value = li.dataset.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    sync();
    close();
  }

  // Type-to-jump: typing letters moves to the first matching option
  function typeahead(char) {
    clearTimeout(typeTimer);
    typeBuffer += char.toLowerCase();
    typeTimer = setTimeout(function () { typeBuffer = ''; }, 500);
    const start = isOpen() ? activeIndex + (typeBuffer.length === 1 ? 1 : 0) : 0;
    for (let n = 0; n < items.length; n++) {
      const i = (start + n) % items.length;
      if (choices[i].text.toLowerCase().indexOf(typeBuffer) === 0) {
        if (isOpen()) setActive(i); else choose(i);
        return;
      }
    }
  }

  // ── Events ──
  trigger.addEventListener('click', function () {
    if (isOpen()) close(); else open();
  });

  trigger.addEventListener('keydown', function (e) {
    const key = e.key;

    if (!isOpen()) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        e.preventDefault();
        open();
      } else if (key === 'Home' || key === 'End') {
        e.preventDefault();
        open();
        setActive(key === 'Home' ? 0 : items.length - 1);
      } else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        typeahead(key);
      }
      return;
    }

    switch (key) {
      case 'ArrowDown': e.preventDefault(); setActive(activeIndex + 1); break;
      case 'ArrowUp':   e.preventDefault(); setActive(activeIndex - 1); break;
      case 'Home':      e.preventDefault(); setActive(0); break;
      case 'End':       e.preventDefault(); setActive(items.length - 1); break;
      case 'PageDown':  e.preventDefault(); setActive(activeIndex + 10); break;
      case 'PageUp':    e.preventDefault(); setActive(activeIndex - 10); break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(activeIndex);
        break;
      case 'Escape':
        e.preventDefault();
        close();
        break;
      case 'Tab':
        choose(activeIndex); // commit like a native select, then let focus move on
        break;
      default:
        if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(key);
    }
  });

  trigger.addEventListener('blur', close);

  // Keep focus on the trigger while clicking inside the list
  list.addEventListener('mousedown', function (e) { e.preventDefault(); });

  list.addEventListener('click', function (e) {
    const li = e.target.closest('.dropdown__option');
    if (li) {
      choose(items.indexOf(li));
      trigger.focus();
    }
  });

  list.addEventListener('mousemove', function (e) {
    const li = e.target.closest('.dropdown__option');
    if (li && items.indexOf(li) !== activeIndex) setActive(items.indexOf(li));
  });

  // Clicking a <label for="..."> should focus the custom trigger, not the hidden select
  const forLabel = document.querySelector('label[for="' + id + '"]');
  if (forLabel) {
    forLabel.addEventListener('click', function (e) {
      e.preventDefault();
      trigger.focus();
    });
  }

  select.addEventListener('change', sync);

  const api = { trigger: trigger, sync: sync, close: close, wrap: wrap };
  select._dropdown = api;
  sync();
  return api;
}

// Close the open dropdown when pointing anywhere outside it
document.addEventListener('pointerdown', function (e) {
  if (openDropdown && !openDropdown.wrap.contains(e.target)) openDropdown.close();
});

// ── Theme Toggle ──────────────────────────────────────────────────────────────

function toggleTheme() {
  const current = document.body.dataset.theme;
  const next    = current === 'dark' ? 'light' : 'dark';
  document.body.dataset.theme = next;

  try {
    localStorage.setItem(LS_THEME, next);
  } catch (e) {
    console.warn('Could not save theme to localStorage:', e);
  }

  const btn = document.getElementById('themeToggle');
  if (next === 'dark') {
    btn.innerHTML = SUN_SVG;
    btn.setAttribute('aria-label', 'Switch to light mode');
  } else {
    btn.innerHTML = MOON_SVG;
    btn.setAttribute('aria-label', 'Switch to dark mode');
  }

  render(); // chart must re-read CSS colour variables
}

// ── State persistence ─────────────────────────────────────────────────────────

/**
 * Load persisted state from localStorage into the in-memory variables.
 * Applies the saved theme to <body> immediately to avoid a flash of wrong theme.
 * Also syncs the theme toggle button icon and aria-label with the restored theme.
 */
function loadState() {
  // Load transactions
  try {
    const raw = localStorage.getItem(LS_TRANSACTIONS);
    transactions = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(transactions)) transactions = [];
  } catch {
    transactions = [];
  }

  // Load spending limit
  const rawLimit = localStorage.getItem(LS_LIMIT);
  spendingLimit = rawLimit ? parseFloat(rawLimit) : 0;
  if (isNaN(spendingLimit) || spendingLimit < 0) spendingLimit = 0;

  // Load and apply theme immediately (before first render, to avoid flash)
  const savedTheme = localStorage.getItem(LS_THEME) || 'light';
  document.body.dataset.theme = savedTheme;

  // Update theme toggle button aria-label and icon to match restored theme
  const btn = document.getElementById('themeToggle');
  if (btn) {
    if (savedTheme === 'dark') {
      btn.innerHTML = SUN_SVG;
      btn.setAttribute('aria-label', 'Switch to light mode');
    } else {
      btn.innerHTML = MOON_SVG;
      btn.setAttribute('aria-label', 'Switch to dark mode');
    }
  }
}

/**
 * Persist the current transactions array to localStorage.
 */
function saveTransactions() {
  try {
    localStorage.setItem(LS_TRANSACTIONS, JSON.stringify(transactions));
  } catch (e) {
    console.warn('Could not save transactions to localStorage:', e);
  }
}

// ── Sort ──────────────────────────────────────────────────────────────────────

function getSortedTransactions() {
  const copy = [...transactions]; // shallow copy — never mutate stored array

  switch (sortKey) {
    case 'amount-asc':
      copy.sort((a, b) => a.amount - b.amount);
      break;
    case 'amount-desc':
      copy.sort((a, b) => b.amount - a.amount);
      break;
    case 'category':
      copy.sort((a, b) => a.category.localeCompare(b.category));
      break;
    default: // 'none' — insertion order, nothing to do
      break;
  }

  return copy;
}

// ── Render: Transaction List ───────────────────────────────────────────────────

function renderList() {
  const listEl   = document.getElementById('transactionList');
  const emptyEl  = document.getElementById('listEmpty');
  const sorted   = getSortedTransactions();

  if (sorted.length === 0) {
    listEl.innerHTML = '';
    emptyEl.removeAttribute('hidden');
    return;
  }

  emptyEl.setAttribute('hidden', '');

  // Build list items using textContent for user-supplied strings (XSS safety)
  const fragment = document.createDocumentFragment();
  sorted.forEach(function (tx) {
    const li = document.createElement('li');
    li.className = 'tx';
    li.dataset.category = tx.category;

    const swatch = document.createElement('span');
    swatch.className = 'tx__swatch';
    swatch.setAttribute('aria-hidden', 'true');

    const textDiv = document.createElement('span');
    textDiv.className = 'tx__text';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'tx__name';
    nameSpan.textContent = tx.name; // textContent — safe for user input

    const metaSpan = document.createElement('span');
    metaSpan.className = 'tx__meta';
    metaSpan.textContent = tx.category;

    textDiv.appendChild(nameSpan);
    textDiv.appendChild(metaSpan);

    const amountSpan = document.createElement('span');
    amountSpan.className = 'tx__amount';
    amountSpan.textContent = formatRupiah(tx.amount);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'tx__delete icon-btn';
    deleteBtn.type = 'button';
    deleteBtn.dataset.id = tx.id;
    deleteBtn.setAttribute('aria-label', 'Delete ' + tx.name + ', ' + formatRupiah(tx.amount));
    deleteBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    li.appendChild(swatch);
    li.appendChild(textDiv);
    li.appendChild(amountSpan);
    li.appendChild(deleteBtn);
    fragment.appendChild(li);
  });

  listEl.innerHTML = '';
  listEl.appendChild(fragment);
}

// ── Delete ────────────────────────────────────────────────────────────────────

function deleteTransaction(id) {
  transactions = transactions.filter(function (tx) { return tx.id !== id; });
  saveTransactions();
  render();
}

// ── Form Validation & Submit ───────────────────────────────────────────────────

function showFormError(el, message) {
  el.textContent = message;
  el.removeAttribute('hidden');
}

function hideFormError(el) {
  el.textContent = '';
  el.setAttribute('hidden', '');
}

function handleFormSubmit(event) {
  event.preventDefault();

  const nameInput     = document.getElementById('itemName');
  const amountInput   = document.getElementById('amount');
  const categoryInput = document.getElementById('category');
  const errorEl       = document.getElementById('formError');

  const name      = nameInput.value.trim();
  const amountRaw = amountInput.value.trim();
  const category  = categoryInput.value;

  // Validation — first failing check shows its message and exits
  if (!name) {
    showFormError(errorEl, 'Please enter an item name.');
    nameInput.focus();
    return;
  }
  if (!amountRaw) {
    showFormError(errorEl, 'Please enter an amount.');
    amountInput.focus();
    return;
  }
  const amount = parseFloat(amountRaw);
  if (isNaN(amount) || amount <= 0) {
    showFormError(errorEl, 'Amount must be a positive number.');
    amountInput.focus();
    return;
  }
  if (!category) {
    showFormError(errorEl, 'Please select a category.');
    focusControl(categoryInput);
    return;
  }

  // All valid → clear error, persist & render, reset form
  hideFormError(errorEl);
  addTransaction(name, amount, category);
  nameInput.value    = '';
  amountInput.value  = '';
  categoryInput.value = '';
  syncDropdown(categoryInput);
  nameInput.focus();
}

// ── Render: Total Balance ─────────────────────────────────────────────────────

function renderTotal() {
  const total = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const el    = document.getElementById('totalBalance');

  // Write the balance with the reduced "Rp" prefix span
  const figure = total.toLocaleString('id-ID');
  el.innerHTML = '<span class="currency">Rp</span>\u00a0' + figure;

  // Step the font size down for long totals so the figure stays on one line
  el.classList.toggle('balance__figure--long',  figure.length > 11 && figure.length <= 15);
  el.classList.toggle('balance__figure--xlong', figure.length > 15);

  // Over-limit logic is handled in task 6.2 — call it here
  updateLimitDisplay(total);
}

// Stub for task 6.2
function updateLimitDisplay(total) {
  const limitWarning = document.getElementById('limitWarning');
  const limitStatus  = document.getElementById('limitStatus');
  const balanceEl    = document.getElementById('totalBalance');

  if (spendingLimit > 0 && total > spendingLimit) {
    balanceEl.classList.add('over-limit');
    const over = total - spendingLimit;
    limitWarning.innerHTML =
      '<span class="pill__icon" aria-hidden="true">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>' +
      '</span> Over budget by ' + formatRupiah(over);
    limitWarning.removeAttribute('hidden');
    limitStatus.setAttribute('hidden', '');
  } else {
    balanceEl.classList.remove('over-limit');
    limitWarning.setAttribute('hidden', '');
    limitStatus.removeAttribute('hidden');
    if (spendingLimit > 0) {
      const remaining = spendingLimit - total;
      limitStatus.textContent = formatRupiah(remaining) + ' left of ' + formatRupiah(spendingLimit);
    } else {
      limitStatus.textContent = 'No limit set';
    }
  }
}

// ── Chart Instance ────────────────────────────────────────────────────────────

let chartInstance = null;

// ── Render: Pie Chart ─────────────────────────────────────────────────────────

function renderChart() {
  // Aggregate by category
  const totals = { Food: 0, Transport: 0, Fun: 0 };
  transactions.forEach(function (tx) {
    if (totals.hasOwnProperty(tx.category)) {
      totals[tx.category] += tx.amount;
    }
  });

  // Always render step bars (they handle the empty state themselves)
  renderStepBars(totals);

  // Guard: Chart.js not loaded
  if (typeof Chart === 'undefined') return;

  const canvas   = document.getElementById('expenseChart');
  const emptyEl  = document.getElementById('chartEmpty');
  const allZero  = Object.values(totals).every(function (v) { return v === 0; });

  // Empty state
  if (allZero) {
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    emptyEl.removeAttribute('hidden');
    canvas.setAttribute('hidden', '');
    return;
  }

  // Non-empty state
  emptyEl.setAttribute('hidden', '');
  canvas.removeAttribute('hidden');

  // Destroy previous instance before recreating
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  // Read theme-aware colours from CSS custom properties
  const style       = getComputedStyle(document.body);
  const catFood      = style.getPropertyValue('--cat-food').trim();
  const catTransport = style.getPropertyValue('--cat-transport').trim();
  const catFun       = style.getPropertyValue('--cat-fun').trim();
  const borderColor  = style.getPropertyValue('--canvas').trim();

  chartInstance = new Chart(canvas, {
    type: 'pie',
    data: {
      labels: ['Food', 'Transport', 'Fun'],
      datasets: [{
        data: [totals.Food, totals.Transport, totals.Fun],
        backgroundColor: [catFood, catTransport, catFun],
        borderColor: borderColor,
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (context) {
              return ' ' + formatRupiah(context.parsed);
            }
          }
        }
      }
    }
  });
}

// ── Render: Step Bars ─────────────────────────────────────────────────────────

function renderStepBars(totals) {
  const values     = Object.values(totals);
  const maxTotal   = Math.max.apply(null, values.concat([1]));
  const grandTotal = values.reduce(function (a, b) { return a + b; }, 0);
  const categories = ['Food', 'Transport', 'Fun'];

  const items = categories.map(function (cat) {
    const val     = totals[cat];
    const share   = val / maxTotal;                       // bar length vs. largest category
    const rawPct  = grandTotal ? (val / grandTotal) * 100 : 0;
    // A small but non-zero share reads "<1%" rather than a misleading "0%"
    const percent = (val > 0 && rawPct < 1) ? '&lt;1' : String(Math.round(rawPct));

    const li = document.createElement('li');
    li.className        = 'step-bar';
    li.dataset.category = cat;
    li.style.setProperty('--share', share);

    li.innerHTML =
      '<span class="step-bar__label">' + cat +
        '<span class="step-bar__share">' + percent + '%</span></span>' +
      '<span class="step-bar__figure"><span class="currency">Rp</span>\u00a0' +
        val.toLocaleString('id-ID') + '</span>' +
      '<span class="step-bar__bar' + (val === 0 ? ' step-bar__bar--empty' : '') +
        '" aria-hidden="true"></span>';

    return li;
  });

  const barsEl = document.getElementById('categoryBars');
  barsEl.innerHTML = '';
  items.forEach(function (li) { barsEl.appendChild(li); });
}

// ── Spending Limit ────────────────────────────────────────────────────────────

function setSpendingLimit(value) {
  const parsed = parseFloat(value);
  const limitInput = document.getElementById('limitInput');

  if (isNaN(parsed) || parsed <= 0) {
    // Show inline error near the limit field
    let errEl = document.getElementById('limitError');
    if (!errEl) {
      errEl = document.createElement('p');
      errEl.id = 'limitError';
      errEl.className = 'limit-error';
      limitInput.parentNode.insertBefore(errEl, limitInput.nextSibling);
    }
    errEl.textContent = 'Please enter a positive amount.';
    errEl.removeAttribute('hidden');
    limitInput.classList.add('field--error');
    limitInput.setAttribute('aria-invalid', 'true');
    limitInput.setAttribute('aria-describedby', 'limitError');
    return;
  }

  // Clear any error
  const errEl = document.getElementById('limitError');
  if (errEl) errEl.setAttribute('hidden', '');
  limitInput.classList.remove('field--error');
  limitInput.removeAttribute('aria-invalid');
  limitInput.removeAttribute('aria-describedby');

  spendingLimit = parsed;
  try {
    localStorage.setItem(LS_LIMIT, String(parsed));
  } catch (e) {
    console.warn('Could not save limit to localStorage:', e);
  }
  limitInput.value = '';
  render();
}

// ── Add Transaction ───────────────────────────────────────────────────────────

function addTransaction(name, amount, category) {
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : Date.now().toString();

  transactions.push({ id, name, amount, category });
  saveTransactions();
  render();
}
function render() {
  renderTotal();
  renderList();
  renderChart();
}
function wireEvents() {
  document.getElementById('transactionForm')
    .addEventListener('submit', handleFormSubmit);

  // Delegated delete — single listener on the list handles all delete buttons
  document.getElementById('transactionList').addEventListener('click', function (e) {
    const btn = e.target.closest('.tx__delete');
    if (btn) deleteTransaction(btn.dataset.id);
  });

  // Sort order change
  document.getElementById('sortSelect').addEventListener('change', function (e) {
    sortKey = e.target.value;
    render();
  });

  // Theme toggle
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);

  // Spending limit
  document.getElementById('limitBtn').addEventListener('click', function () {
    setSpendingLimit(document.getElementById('limitInput').value);
  });
  document.getElementById('limitInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      setSpendingLimit(this.value);
    }
  });
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', function () {
  loadState();
  document.querySelectorAll('select.field').forEach(enhanceSelect);
  render();
  wireEvents();
});
