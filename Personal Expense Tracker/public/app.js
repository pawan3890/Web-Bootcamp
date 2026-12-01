const $ = (id) => document.getElementById(id);

// every call to the backend goes through here
async function api(path, method = "GET", body) {
  const token = localStorage.getItem("token");
  const res = await fetch("/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: body && JSON.stringify(body),
  });

  const data = res.status === 204 ? null : await res.json();
  // the token lasts 1 hour; when the server stops accepting it, go back to the login screen
  if (res.status === 401 && token) {
    showLoggedOut("Your session ended. Please log in again.");
  }
  if (!res.ok) {
    throw new Error(data.message);
  }
  return data;
}

const money = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMoney = (amount) => "Rs. " + money.format(amount);
// dates are saved as midnight UTC, so show them in UTC too
const formatDate = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

let transactions = [];
let pendingDelete = null;
let editingId = null;
const filters = { type: "", category: "", month: "", search: "" };

function showFormMessage(form, text, isError = false) {
  const line = form.querySelector(".form-message");
  line.textContent = text;
  line.classList.toggle("is-error", isError);
}

function showApp(user) {
  $("auth").hidden = true;
  $("app").hidden = false;
  $("account").hidden = false;
  $("user-name").textContent = user.name;
  showFormMessage($("login-form"), "");
  showFormMessage($("register-form"), "");
  loadTransactions();
}

function showListStatus(text, failed = false, quiet = false) {
  $("list-status").textContent = text;
  $("list-status").classList.toggle("visually-hidden", quiet); // still read out by screen readers
  $("retry").hidden = !failed;
}

// three grey rows in the shape of the real ones while the list loads
function showPlaceholderRows() {
  const row = () => {
    const tr = document.createElement("tr");
    tr.className = "placeholder";
    tr.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 5; i++) {
      const cell = document.createElement("td");
      cell.append(document.createElement("span"));
      tr.append(cell);
    }
    return tr;
  };
  $("transaction-rows").replaceChildren(row(), row(), row());
  $("transactions").hidden = false;
}

// empty figures show as grey bars until the real numbers arrive
function clearSummary() {
  for (const id of ["total-income", "total-expense", "balance"]) $(id).textContent = "";
  $("summary-status").textContent = "";
  $("figures").hidden = false;
  $("spending-list").replaceChildren();
  $("spending-status").textContent = "";
  $("trend-chart").replaceChildren();
  $("trend-status").textContent = "";
}

async function loadTransactions() {
  showListStatus("Loading your transactions…", false, true);
  showPlaceholderRows();
  clearSummary();
  try {
    transactions = await api("/transactions");
    renderTransactions();
  } catch (err) {
    $("transactions").hidden = true;
    showListStatus("Could not load your transactions: " + err.message, true);
    $("figures").hidden = true;
    $("summary-status").textContent = "Could not load your balance.";
    $("spending-status").textContent = "Could not load your spending.";
    $("trend-status").textContent = "Could not load your balance history.";
  }
}

// "2026-11" from a saved date, in UTC like the dates on screen
const monthOf = (t) => t.date.slice(0, 7);
const formatMonth = (month) => new Date(month + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const inChosenMonth = (t) => !filters.month || monthOf(t) === filters.month;

// the months you have transactions in, newest first
function updateMonthOptions() {
  const months = [...new Set(transactions.map(monthOf))].sort().reverse();
  if (!months.includes(filters.month)) filters.month = "";
  $("filter-month").replaceChildren(new Option("All time", ""), ...months.map((m) => new Option(formatMonth(m), m)));
  $("filter-month").value = filters.month;
}

// the list shows only what matches the filters; the summary follows only the month
// search ignores capital letters and extra spaces
function matchesSearch(t) {
  const words = filters.search.trim().toLowerCase();
  return !words || t.category.toLowerCase().includes(words) || (t.description ?? "").toLowerCase().includes(words);
}

function visibleTransactions() {
  return transactions.filter((t) => inChosenMonth(t) && (!filters.type || t.type === filters.type) && (!filters.category || t.category === filters.category) && matchesSearch(t));
}

// the category list is built from the categories you have used
function updateCategoryOptions() {
  const categories = [...new Set(transactions.map((t) => t.category))].sort((a, b) => a.localeCompare(b));
  if (!categories.includes(filters.category)) filters.category = "";
  const options = categories.map((c) => new Option(c, c));
  $("filter-category").replaceChildren(new Option("All categories", ""), ...options);
  $("filter-category").value = filters.category;
}

function renderTransactions() {
  updateMonthOptions();
  updateCategoryOptions();
  const rows = visibleTransactions().map((t) => {
    const row = document.createElement("tr");
    if (t._id === editingId) row.setAttribute("aria-current", "true");
    // textContent, never innerHTML, so typed text can't run as code
    for (const text of [formatDate(t.date), t.category, t.description ?? ""]) {
      const cell = document.createElement("td");
      cell.textContent = text;
      row.append(cell);
    }
    const amount = document.createElement("td");
    amount.className = "num";
    amount.textContent = (t.type === "income" ? "+" : "−") + formatMoney(t.amount);

    const actions = document.createElement("td");
    actions.className = "actions";
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "btn btn--small";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete ${t.category}, ${formatMoney(t.amount)}`);
    deleteButton.addEventListener("click", () => deleteWithUndo(t));

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "btn btn--small";
    editButton.textContent = "Edit";
    editButton.setAttribute("aria-label", `Edit ${t.category}, ${formatMoney(t.amount)}`);
    editButton.addEventListener("click", () => startEdit(t));

    actions.append(editButton, deleteButton);
    row.append(actions, amount);
    return row;
  });
  $("transaction-rows").replaceChildren(...rows);
  $("transactions").hidden = rows.length === 0;
  $("filters").hidden = transactions.length === 0;
  if (transactions.length === 0) {
    showListStatus("No transactions yet. Add your first one to see your balance.");
  } else {
    const filtering = filters.type || filters.category || filters.month || filters.search.trim();
    if (rows.length === 0) {
      showListStatus("No transactions match these filters.");
    } else {
      showListStatus(filtering ? `Showing ${rows.length} of ${transactions.length} transactions.` : "");
    }
  }
  $("clear-filters").hidden = !(transactions.length > 0 && rows.length === 0);
  saveFiltersToAddress();
  renderSummary();
}

function renderSummary() {
  const total = (type) => transactions.filter((t) => inChosenMonth(t) && t.type === type).reduce((sum, t) => sum + t.amount, 0);
  const income = total("income");
  const expense = total("expense");
  const balance = income - expense;
  $("total-income").textContent = formatMoney(income);
  $("total-expense").textContent = formatMoney(expense);
  $("balance").textContent = (balance < 0 ? "−" : "") + formatMoney(Math.abs(balance));
  renderSpending();
  renderTrend();
}

const DAY = 24 * 60 * 60 * 1000;
const dayStart = (key) => Date.parse(key + "T00:00:00Z"); // "2026-11-20" to a UTC timestamp
const shortDate = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const roundMoney = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const axisMoney = (amount) => (amount < 0 ? "−" : "") + "Rs. " + roundMoney.format(Math.abs(amount));

// the balance at the end of every day: the chosen month (starting at 0, like the summary) or all time
function dailyBalances() {
  const items = transactions.filter(inChosenMonth);
  if (items.length === 0) return [];
  const net = new Map();
  for (const t of items) {
    const key = t.date.slice(0, 10);
    net.set(key, (net.get(key) ?? 0) + (t.type === "income" ? t.amount : -t.amount));
  }
  const keys = [...net.keys()].sort();
  let start = dayStart(keys[0]);
  let end = dayStart(keys.at(-1));
  if (filters.month) {
    start = dayStart(filters.month + "-01");
    const next = new Date(start);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const today = dayStart(new Date().toLocaleDateString("en-CA"));
    // the current month stops at today; past months run to their last day
    end = Math.max(end, Math.min(next.getTime() - DAY, today >= start ? today : next.getTime() - DAY));
  }
  const days = [];
  let balance = 0;
  for (let ms = start; ms <= end; ms += DAY) {
    balance += net.get(new Date(ms).toISOString().slice(0, 10)) ?? 0;
    days.push({ ms, balance });
  }
  return days;
}

const svgNS = "http://www.w3.org/2000/svg";
function svgEl(name, attrs) {
  const el = document.createElementNS(svgNS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function renderTrend() {
  const box = $("trend-chart");
  const days = dailyBalances();
  $("trend-status").textContent = days.length ? "" : filters.month ? "No transactions in this month yet." : "No transactions yet.";
  $("trend-caption").textContent = "";
  if (days.length === 0) return box.replaceChildren();

  const width = box.clientWidth || 600;
  const height = 180;
  const pad = { left: 88, right: 8, top: 8, bottom: 24 };
  const values = days.map((d) => d.balance);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values) === low ? low + 1 : Math.max(0, ...values);
  const x = (i) => pad.left + (days.length === 1 ? (width - pad.left - pad.right) / 2 : (i / (days.length - 1)) * (width - pad.left - pad.right));
  const y = (v) => pad.top + ((high - v) / (high - low)) * (height - pad.top - pad.bottom);

  const svg = svgEl("svg", { width, height, viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Balance over time" });
  // three ruled lines: the highest balance, zero, the lowest
  for (const v of new Set([high, 0, low])) {
    svg.append(svgEl("line", { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: v === 0 ? "trend-zero" : "trend-grid" }));
    const label = svgEl("text", { x: pad.left - 8, y: y(v), "text-anchor": "end", "dominant-baseline": "middle", class: "trend-label" });
    label.textContent = axisMoney(v);
    svg.append(label);
  }
  // the balance stays flat between days and moves on the day money comes in or goes out
  let path = `M${x(0)} ${y(0)}`;
  days.forEach((d, i) => {
    path += ` V${y(d.balance)}`;
    if (i < days.length - 1) path += ` H${x(i + 1)}`;
  });
  svg.append(svgEl("path", { d: path, class: "trend-line" }));
  svg.append(svgEl("circle", { cx: x(days.length - 1), cy: y(values.at(-1)), r: 4, class: "trend-dot" }));
  for (const [i, anchor] of [[0, "start"], [days.length - 1, "end"]]) {
    const label = svgEl("text", { x: x(i), y: height - 4, "text-anchor": days.length === 1 ? "middle" : anchor, class: "trend-label" });
    label.textContent = shortDate(days[i].ms);
    svg.append(label);
    if (days.length === 1) break;
  }
  // a guide line, a dot and a small label follow the pointer or the arrow keys
  const guide = svgEl("line", { y1: pad.top, y2: height - pad.bottom, class: "trend-guide", visibility: "hidden" });
  const marker = svgEl("circle", { r: 4, class: "trend-dot", visibility: "hidden" });
  svg.append(guide, marker);
  const tip = document.createElement("div");
  tip.className = "trend-tip";
  tip.hidden = true;
  let current = days.length - 1;

  const show = (i) => {
    current = Math.max(0, Math.min(days.length - 1, i));
    const d = days[current];
    for (const [k, v] of [["x1", x(current)], ["x2", x(current)]]) guide.setAttribute(k, v);
    marker.setAttribute("cx", x(current));
    marker.setAttribute("cy", y(d.balance));
    guide.setAttribute("visibility", "visible");
    marker.setAttribute("visibility", "visible");
    const amount = document.createElement("strong");
    amount.textContent = (d.balance < 0 ? "−" : "") + formatMoney(Math.abs(d.balance));
    tip.replaceChildren(amount, " " + formatDate(new Date(d.ms).toISOString()));
    tip.hidden = false;
    tip.style.left = Math.min(Math.max(x(current), pad.left), width - pad.right) + "px";
    $("trend-readout").textContent = tip.textContent;
  };
  const hide = () => {
    guide.setAttribute("visibility", "hidden");
    marker.setAttribute("visibility", "hidden");
    tip.hidden = true;
  };

  svg.setAttribute("tabindex", "0");
  svg.addEventListener("pointermove", (e) => {
    const plot = width - pad.left - pad.right;
    const px = e.clientX - svg.getBoundingClientRect().left - pad.left;
    show(days.length === 1 ? 0 : Math.round((px / plot) * (days.length - 1)));
  });
  svg.addEventListener("pointerleave", () => document.activeElement === svg ? show(current) : hide());
  svg.addEventListener("focus", () => show(current));
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (e) => {
    const moves = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: days.length - 1 };
    if (e.key in moves) {
      e.preventDefault();
      show(moves[e.key]);
    }
  });

  // say it in words: where it ended, its highest and its lowest day
  const money = (v) => (v < 0 ? "−" : "") + formatMoney(Math.abs(v));
  const top = days.reduce((a, b) => (b.balance > a.balance ? b : a));
  const bottom = days.reduce((a, b) => (b.balance < a.balance ? b : a));
  const ended = `Ended at ${money(values.at(-1))}.`;
  $("trend-caption").textContent = top.balance === bottom.balance ? ended : `${ended} Highest ${money(top.balance)} on ${shortDate(top.ms)}, lowest ${money(bottom.balance)} on ${shortDate(bottom.ms)}.`;

  // the days the balance changed, as a table that screen readers read instead of the picture
  const table = document.createElement("table");
  table.className = "visually-hidden";
  const head = table.createTHead().insertRow();
  for (const text of ["Date", "Balance"]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = text;
    head.append(th);
  }
  const body = table.createTBody();
  days.forEach((d, i) => {
    if (i > 0 && d.balance === days[i - 1].balance) return;
    const row = body.insertRow();
    row.insertCell().textContent = formatDate(new Date(d.ms).toISOString());
    row.insertCell().textContent = money(d.balance);
  });
  svg.setAttribute("aria-label", "Balance over time, shown as a table below");

  box.replaceChildren(svg, tip, table);
}

// redraw at the new width when the window or the column changes size
new ResizeObserver(() => {
  if (!$("app").hidden && transactions.length) renderTrend();
}).observe($("trend-chart"));

// one bar per category, biggest first; every amount is written as text, the bar only shows the size
function renderSpending() {
  const totals = new Map();
  for (const t of transactions) {
    if (t.type === "expense" && inChosenMonth(t)) totals.set(t.category, (totals.get(t.category) ?? 0) + t.amount);
  }
  let rows = [...totals].sort((a, b) => b[1] - a[1]);
  // more than six bars stop being easy to compare: keep the top five, add up the rest
  if (rows.length > 6) {
    const rest = rows.slice(5).reduce((sum, [, amount]) => sum + amount, 0);
    rows = [...rows.slice(0, 5), ["Other categories", rest]];
  }
  const biggest = Math.max(0, ...rows.map(([, amount]) => amount));
  const spent = rows.reduce((sum, [, amount]) => sum + amount, 0);

  $("spending-list").replaceChildren(...rows.map(([category, amount]) => {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.className = "spending-name";
    name.textContent = category;
    const value = document.createElement("span");
    value.className = "spending-amount num";
    value.textContent = formatMoney(amount);
    const share = document.createElement("span");
    share.className = "spending-share";
    const percent = (amount / spent) * 100;
    share.textContent = percent < 1 ? "under 1%" : Math.round(percent) + "%";
    value.append(" ", share);
    const bar = document.createElement("span");
    bar.className = "spending-bar";
    bar.setAttribute("aria-hidden", "true");
    bar.style.setProperty("--share", amount / biggest);
    item.append(name, value, bar);
    return item;
  }));
  $("spending-list").hidden = rows.length === 0;
  $("spending-status").textContent = rows.length ? "" : filters.month ? "No spending in this month." : "No spending yet.";
}

$("register-form").addEventListener("submit", async (e) => {
  e.preventDefault(); // stop the page from reloading
  const form = e.target;
  try {
    await api("/auth/register", "POST", Object.fromEntries(new FormData(form)));
    form.reset();
    showFormMessage(form, "Account created. You can log in now.");
  } catch (err) {
    showFormMessage(form, err.message, true);
  }
});

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  try {
    const data = await api("/auth/login", "POST", Object.fromEntries(new FormData(form)));
    localStorage.setItem("token", data.token);
    form.reset();
    showApp(data.user);
  } catch (err) {
    showFormMessage(form, err.message, true);
  }
});

function setToday() {
  $("transaction-form").elements.date.value = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
}

function startEdit(t) {
  const fields = $("transaction-form").elements;
  fields.type.value = t.type;
  fields.amount.value = t.amount;
  fields.category.value = t.category;
  fields.date.value = t.date.slice(0, 10);
  fields.description.value = t.description ?? "";
  editingId = t._id;
  $("form-title").textContent = "Edit transaction";
  $("save-button").textContent = "Save changes";
  $("cancel-edit").hidden = false;
  renderTransactions();
  fields.amount.focus();
}

function stopEdit() {
  editingId = null;
  $("transaction-form").reset();
  setToday();
  $("form-title").textContent = "Add a transaction";
  $("save-button").textContent = "Add transaction";
  $("cancel-edit").hidden = true;
  renderTransactions();
}

$("transaction-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  data.amount = Number(data.amount); // inputs give text, the API wants a number

  $("save-button").disabled = true;
  try {
    if (editingId) {
      await api("/transactions/" + editingId, "PUT", data);
    } else {
      await api("/transactions", "POST", data);
    }
    stopEdit();
    showFormMessage(form, "");
    await loadTransactions();
  } catch (err) {
    showFormMessage(form, err.message, true);
  } finally {
    $("save-button").disabled = false;
  }
});

// hide the row now, really delete it after 6 seconds unless Undo is pressed
// shortcut: closing the tab within those 6 seconds keeps the transaction, fine for one user
function deleteWithUndo(t) {
  if (t._id === editingId) stopEdit();
  finishPendingDelete();
  transactions = transactions.filter((x) => x !== t);
  renderTransactions();
  $("undo-text").textContent = `Deleted ${t.category}, ${formatMoney(t.amount)}.`;
  $("undo-bar").hidden = false;
  pendingDelete = { t, timer: setTimeout(finishPendingDelete, 6000) };
}

async function finishPendingDelete() {
  if (!pendingDelete) return;
  const { t, timer } = pendingDelete;
  pendingDelete = null;
  clearTimeout(timer);
  $("undo-bar").hidden = true;
  try {
    await api("/transactions/" + t._id, "DELETE");
  } catch (err) {
    await loadTransactions();
    showListStatus("Could not delete: " + err.message);
  }
}

$("undo").addEventListener("click", () => {
  clearTimeout(pendingDelete.timer);
  pendingDelete = null;
  $("undo-bar").hidden = true;
  loadTransactions();
});

for (const radio of document.querySelectorAll('[name="filter-type"]')) {
  radio.addEventListener("change", () => {
    filters.type = radio.value;
    renderTransactions();
  });
}

function saveFiltersToAddress() {
  const params = new URLSearchParams();
  if (filters.type) params.set("type", filters.type);
  if (filters.category) params.set("category", filters.category);
  if (filters.month) params.set("month", filters.month);
  if (filters.search.trim()) params.set("q", filters.search.trim());
  const query = params.toString();
  history.replaceState(null, "", query ? "?" + query : location.pathname);
}

function clearFilters() {
  filters.type = "";
  filters.category = "";
  filters.month = "";
  filters.search = "";
  $("filter-all").checked = true;
  $("filter-search").value = "";
  renderTransactions();
}

$("clear-filters").addEventListener("click", clearFilters);

$("filter-search").addEventListener("input", (e) => {
  filters.search = e.target.value;
  renderTransactions();
});

$("filter-month").addEventListener("change", (e) => {
  filters.month = e.target.value;
  renderTransactions();
});

$("filter-category").addEventListener("change", (e) => {
  filters.category = e.target.value;
  renderTransactions();
});

$("cancel-edit").addEventListener("click", stopEdit);

$("retry").addEventListener("click", loadTransactions);

function showLoggedOut(message) {
  localStorage.removeItem("token");
  transactions = [];
  clearFilters();
  stopEdit();
  $("app").hidden = true;
  $("account").hidden = true;
  $("auth").hidden = false;
  showFormMessage($("login-form"), message);
}

$("logout").addEventListener("click", async () => {
  await finishPendingDelete();
  showLoggedOut("You are logged out.");
});

setToday();

// read filters from the address, e.g. ?type=expense&category=Food&month=2026-11&q=momo
const params = new URLSearchParams(location.search);
if (["income", "expense"].includes(params.get("type"))) filters.type = params.get("type");
filters.category = params.get("category") ?? "";
if (/^\d{4}-\d{2}$/.test(params.get("month"))) filters.month = params.get("month");
filters.search = params.get("q") ?? "";
$("filter-search").value = filters.search;
$("filter-" + (filters.type || "all")).checked = true;

function showAuth() {
  $("auth").hidden = false;
}

// still logged in from last time? the forms stay hidden until we know
if (localStorage.getItem("token")) {
  api("/auth/me")
    .then(showApp)
    .catch(() => {
      localStorage.removeItem("token");
      showAuth();
    });
} else {
  showAuth();
}
