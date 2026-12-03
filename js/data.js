const defaultAccounts = [
  { id: 1, role: "superadmin", email: "admin@hub.com", password: "admin123" },
  { id: 2, role: "business", name: "Beirut Grill", email: "grill@demo.com",
    password: "1234", services: ["waiter"], active: true },
  { id: 3, role: "business", name: "Zahle Clinic", email: "clinic@demo.com",
    password: "1234", services: ["waiter", "callcenter"], active: true }
];

function getAccounts() {
  return JSON.parse(localStorage.getItem("accounts")) || defaultAccounts;
}

function saveAccounts(accounts) {
  localStorage.setItem("accounts", JSON.stringify(accounts));
}

function getOrders() {
  return JSON.parse(localStorage.getItem("orders")) || [];
}
function saveOrders(orders) {
  localStorage.setItem("orders", JSON.stringify(orders));
}
function getRequests() {
  return JSON.parse(localStorage.getItem("requests")) || [];
}
function saveRequests(requests) {
  localStorage.setItem("requests", JSON.stringify(requests));
}// ----- Plans (the super admin can edit them) -----
const defaultPlans = {
  waiter:     { name: "AI Waiter",      price: 49, description: "Takes dine-in and takeaway orders from your customers." },
  callcenter: { name: "AI Call Center", price: 79, description: "Answers phone calls and records customer requests." }
};
function getPlans() {
  return JSON.parse(localStorage.getItem("plans")) || defaultPlans;
}
function savePlans(plans) {
  localStorage.setItem("plans", JSON.stringify(plans));
}

// ----- Dates -----
function addDays(dateString, days) {
  const d = new Date(dateString);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function daysFromNow(days) {
  return addDays(new Date().toISOString().slice(0, 10), days);
}
function daysLeft(sub) {
  return Math.ceil((new Date(sub.end) - new Date()) / 86400000);
}

// ----- Subscriptions -----
// { id, accountId, service: "waiter" | "callcenter", price, method: "card" | "cash" | "transfer", paid: true/false, start, end }
const defaultSubscriptions = [
  { id: 1, accountId: 2, service: "waiter",     price: 49, method: "card",     paid: true,  start: daysFromNow(-25), end: daysFromNow(5) },
  { id: 2, accountId: 3, service: "waiter",     price: 49, method: "transfer", paid: true,  start: daysFromNow(-10), end: daysFromNow(20) },
  { id: 3, accountId: 3, service: "callcenter", price: 79, method: "card",     paid: true,  start: daysFromNow(-40), end: daysFromNow(-10) },
  { id: 4, accountId: 2, service: "callcenter", price: 79, method: "cash",     paid: false, start: daysFromNow(0),   end: daysFromNow(30) }
];
function getSubscriptions() {
  return JSON.parse(localStorage.getItem("subscriptions")) || defaultSubscriptions;
}
function saveSubscriptions(subs) {
  localStorage.setItem("subscriptions", JSON.stringify(subs));
}

// Status of one subscription
function subscriptionStatus(sub) {
  if (!sub.paid) return "Pending payment";
  const days = daysLeft(sub);
  if (days < 0) return "Expired";
  if (days <= 7) return "Expiring soon";
  return "Active";
}

// A restaurant calls this when it subscribes (card = paid now, cash/transfer = waits for the admin)
function addSubscription(accountId, service, method) {
  const subs = getSubscriptions();
  const sub = {
    id: Date.now(), accountId, service, method,
    price: getPlans()[service].price,
    paid: method === "card",
    start: daysFromNow(0), end: daysFromNow(30)
  };
  subs.push(sub);
  saveSubscriptions(subs);
  syncServices();
  return sub;
}

// account.services = only the agents with a paid, not expired subscription
function syncServices() {
  const accounts = getAccounts();
  const subs = getSubscriptions();
  accounts.forEach(account => {
    if (account.role !== "business") return;
    account.services = subs
      .filter(s => s.accountId === account.id && s.paid && daysLeft(s) >= 0)
      .map(s => s.service);
  });
  saveAccounts(accounts);
}

function getAccountName(id) {
  const account = getAccounts().find(a => a.id === id);
  return account ? account.name : "Unknown";
}

// Pages that need a logged-in user (for example AI Waiter / AI Call Center details)
function requireLogin() {
  if (!sessionStorage.getItem("currentUser")) {
    sessionStorage.setItem("returnTo", window.location.href);
    window.location.href = "login.html";
  }
}