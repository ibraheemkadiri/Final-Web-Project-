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
}