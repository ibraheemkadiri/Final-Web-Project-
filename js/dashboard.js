function findBusiness() {
  try {
    const user = JSON.parse(sessionStorage.getItem("currentUser"));
    if (user && user.role === "business") {
      return getAccounts().find(account => account.id === user.id &&
        account.role === "business" && account.active !== false);
    }
  } catch {
    return null;
  }
}

const business = findBusiness();
if (!business) {
  location.replace("login.html");
} else {
  showDashboard(business);
}

// Check access again if the browser restores this page after logout.
window.addEventListener("pageshow", function (event) {
  if (event.persisted) location.reload();
});

function showDashboard(account) {
  const services = account.services || [];
  const storageKey = "business-" + account.id + "-";
  const feedback = document.querySelector("#feedback");
  document.querySelector("#business-name").textContent = account.name;

  document.querySelectorAll("[data-service]").forEach(section => {
    if (!services.includes(section.dataset.service)) section.remove();
  });
  document.querySelector("#empty-services").hidden = services.length > 0;
  // Illustrative monthly prices until the team defines its plans.
  const total = (services.includes("waiter") ? 20 : 0) + (services.includes("callcenter") ? 30 : 0);
  document.querySelector("#cost").textContent = "$" + total + " / month (sample pricing)";

  if (new URLSearchParams(location.search).get("intent") === "subscribe") {
    document.querySelector("#subscribe-next").hidden = false;
  }
  document.querySelectorAll("[data-panel]").forEach(button => {
    button.addEventListener("click", function () {
      document.querySelectorAll(".panel").forEach(panel => {
        panel.hidden = panel.id !== button.dataset.panel;
      });
      document.querySelectorAll("[data-panel]").forEach(tab => {
        tab.setAttribute("aria-pressed", tab === button);
      });
      feedback.textContent = "";
    });
  });

  if (services.includes("waiter")) {
    setupMenu(storageKey + "menu", feedback);
    showOrders(account.id);
  }
  if (services.includes("callcenter")) {
    const faqs = document.querySelector("#faqs");
    faqs.value = localStorage.getItem(storageKey + "faqs") || "";
    document.querySelector("#faq-form").addEventListener("submit", function (event) {
      event.preventDefault();
      localStorage.setItem(storageKey + "faqs", faqs.value);
      feedback.textContent = "FAQs saved.";
    });
    const requests = getRequests().filter(request => String(request.businessId) === String(account.id));
    const list = document.querySelector("#requests");
    requests.forEach(request => addLine(list, request.message || request.request || request.text || request.description || "Request #" + request.id));
    if (!requests.length) addLine(list, "No requests yet.");
  }
  document.querySelector("#logout").addEventListener("click", function () {
    sessionStorage.removeItem("currentUser");
    location.replace("login.html");
  });
  document.body.hidden = false;
}

function addMenuRow(item) {
  const row = document.createElement("div");
  row.className = "menu-row";
  row.innerHTML = '<label>Item name<input required></label>' +
    '<label>Price ($)<input type="number" min="0" step="0.01" required></label>' +
    '<button type="button">Remove</button>';
  row.querySelector("input").value = item.name;
  row.querySelector('input[type="number"]').value = item.price;
  row.querySelector("button").onclick = () => row.remove();
  document.querySelector("#menu").append(row);
}

function setupMenu(key, feedback) {
  const items = JSON.parse(localStorage.getItem(key)) || [];
  items.forEach(addMenuRow);
  document.querySelector("#add-item").onclick = () => addMenuRow({ name: "", price: "" });
  document.querySelector("#menu-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const menu = [];
    for (const row of document.querySelectorAll(".menu-row")) {
      const name = row.querySelector("input").value.trim();
      if (!name) {
        feedback.textContent = "Enter a name for every item.";
        return;
      }
      menu.push({ name: name, price: row.querySelector('input[type="number"]').valueAsNumber });
    }
    localStorage.setItem(key, JSON.stringify(menu));
    feedback.textContent = "Menu saved.";
  });
}

function addLine(list, text) {
  const line = document.createElement("li");
  line.textContent = text;
  list.append(line);
  return line;
}

function orderLabel(order) {
  if (Array.isArray(order.items)) {
    return order.items.map(item => typeof item === "string" ? item :
      (item.quantity || item.qty || 1) + " × " + item.name).join(", ");
  }
  return order.item || order.description || order.items || "Order #" + order.id;
}

function showOrders(businessId) {
  const list = document.querySelector("#orders");
  list.replaceChildren();
  const belongsToBusiness = order => String(order.businessId) === String(businessId);
  const orders = getOrders().filter(belongsToBusiness);
  if (!orders.length) addLine(list, "No orders yet.");
  orders.forEach(order => {
    const line = addLine(list, orderLabel(order) + " · " + (order.status || "pending"));
    if (order.status === "done") return;
    const button = document.createElement("button");
    button.textContent = "Mark done";
    button.onclick = function () {
      const allOrders = getOrders();
      const selected = allOrders.find(entry => belongsToBusiness(entry) &&
        (order.id != null ? entry.id === order.id : JSON.stringify(entry) === JSON.stringify(order)));
      if (selected) {
        selected.status = "done";
        saveOrders(allOrders);
      }
      showOrders(businessId);
    };
    line.append(button);
  });
}
