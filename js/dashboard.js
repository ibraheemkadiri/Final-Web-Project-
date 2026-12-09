async function startDashboard() {
    try {
        await initializeData();
        const business = requireLogin("business");
        if (!business) {
            return;
        }
        syncServices();
        const account = getAccounts().find(function(item) {
            return sameId(item.id, business.id);
        });
        if (account) {
            showDashboard(account);
            window.addEventListener("focus", checkDashboardAccess);
            document.addEventListener("visibilitychange", function() {
                if (!document.hidden) checkDashboardAccess();
            });
            setInterval(checkDashboardAccess, 30000);
        }
    } catch (error) {
        console.error(error);
        document.body.hidden = false;
        byId("business-name").textContent =
            "Unable to load dashboard";
    }
}

function checkDashboardAccess() {
    const user = requireLogin("business");
    if (!user) {
        document.body.hidden = true;
        return;
    }
    const services = user.services || [];
    if (services.find(function(service) {
        return !hasActiveSubscription(user.id, service);
    })) {
        location.reload();
    }
}

function showDashboard(account) {
    const services = account.services || [];
    const storageKey = "business-" + account.id + "-";
    const feedback = byId("feedback");
    byId("business-name").textContent =
        account.name;
    byId("agent-count").textContent =
        services.length;
    const orders = getOrders().filter(function(order) {
        return sameId(order.businessId, account.id);
    });
    const requests = getRequests().filter(function(request) {
        return sameId(request.businessId, account.id);
    });
    byId("order-count").textContent =
        orders.length;
    byId("request-count").textContent =
        requests.length;
    document.querySelectorAll("[data-service]")
        .forEach(function(section) {
            if (!services.includes(section.dataset.service)) {
                section.remove();
            }
        });
    byId("empty-services").hidden =
        services.length > 0;
    const subscriptions = getSubscriptions().filter(function(sub) {
        return sameId(sub.accountId, account.id);
    });
    let total = 0;
    subscriptions.forEach(function(sub) {
        if (sub.paid && daysLeft(sub) >= 0) {
            total += Number(sub.price);
        }
    });
    byId("cost").textContent =
        "$" + total.toFixed(2);
    renderSubscriptions(subscriptions);
    renderPaymentHistory(account.id);
    const params = new URLSearchParams(location.search);
    if (params.get("intent") === "subscribe") {
        byId("subscribe-next").hidden = false;
    }
    document.querySelectorAll("[data-panel]")
        .forEach(function(button) {
            button.addEventListener("click", function() {
                showPanel(button.dataset.panel);
                feedback.textContent = "";
            });
        });
    if (services.includes("waiter")) {
        setupMenu(storageKey + "menu", feedback);
        showOrders(account.id);
    }
    if (services.includes("callcenter")) {
        setupFAQs(storageKey + "faqs", feedback);
        showRequests(account.id);
    }
    byId("logout").addEventListener("click", logoutUser);
    document.body.hidden = false;
}

function showPanel(name) {
    document.querySelectorAll(".panel")
        .forEach(function(panel) {
            panel.hidden = panel.id !== name;
        });
    document.querySelectorAll(".bd-navigation button")
        .forEach(function(button) {
            button.setAttribute(
                "aria-pressed",
                button.dataset.panel === name
            );
        });
}

function renderSubscriptions(subscriptions) {
    const body = byId("subscription-body");
    const plans = getPlans();
    body.innerHTML = "";
    Object.keys(plans).forEach(function(service) {
        const records = subscriptions.filter(function(sub) {
            return sub.service === service;
        });
        records.sort(function(a, b) {
            return new Date(b.end) - new Date(a.end);
        });
        const active = records.find(function(sub) {
            return sub.paid && daysLeft(sub) >= 0;
        });
        const pending = records.find(function(sub) {
            return !sub.paid;
        });
        const sub = active || pending || records[0];
        const label = sub ? subscriptionStatus(sub) : "Not subscribed";
        const status = createNode("span", label, "subscription-status " + label.toLowerCase().split(" ").join("-"));
        let action;
        if (!sub || (sub.paid && daysLeft(sub) < 0)) {
            action = createNode("a", sub ? "Renew" : "Subscribe", "subscription-action");
            action.href = "pricing-contact.html?service=" + service + "#checkout";
        } else if (!sub.paid) {
            action = "Awaiting payment";
        } else {
            const days = daysLeft(sub);
            action = days === 0 ? "Expires today" : days + " days remaining";
        }
        createRow(body, [plans[service].name, money(plans[service].price),
            sub && sub.paid ? sub.end : "—", status, action]);
    });
}

function addMenuRow(item) {
    const row = document.createElement("div");
    row.className = "menu-row";
    row.innerHTML =
        '<label>Item name<input required></label>' +
        '<label>Price ($)<input type="number" min="0" step="0.01" required></label>' +
        '<button type="button">Remove</button>';
    row.querySelector("input").value = item.name;
    row.querySelector('input[type="number"]').value =
        item.price;
    row.querySelector("button")
        .addEventListener("click", function() {
            row.remove();
        });
    byId("menu").appendChild(row);
}

function setupMenu(key, feedback) {
    const items = JSON.parse(localStorage.getItem(key)) || [];
    items.forEach(function(item) {
        addMenuRow(item);
    });
    byId("add-item").addEventListener("click", function() {
            addMenuRow({
                name: "",
                price: ""
            });
        });
    byId("menu-form").addEventListener("submit", function(event) {
            event.preventDefault();
            const user = requireLogin("business");
            if (!user || !hasActiveSubscription(user.id, "waiter")) {
                return;
            }
            const menu = [];
            const rows = document.querySelectorAll(".menu-row");
            for (let i = 0; i < rows.length; i++) {
                const name = rows[i]
                    .querySelector("input").value.trim();
                const price = rows[i]
                    .querySelector('input[type="number"]').valueAsNumber;
                if (!name || !Number.isFinite(price) || price < 0) {
                    feedback.textContent =
                        "Please enter valid item names and prices.";
                    return;
                }
                menu.push({
                    name: name,
                    price: price
                });
            }
            localStorage.setItem(key, JSON.stringify(menu));
            feedback.textContent = "Menu saved successfully.";
        });
}

function setupFAQs(key, feedback) {
    const faqs = byId("faqs");
    faqs.value = localStorage.getItem(key) || "";
    byId("faq-form").addEventListener("submit", function(event) {
            event.preventDefault();
            const user = requireLogin("business");
            if (!user || !hasActiveSubscription(user.id, "callcenter")) {
                return;
            }
            localStorage.setItem(key, faqs.value.trim());
            feedback.textContent =
                "Knowledge base saved successfully.";
        });
}

function addLine(list, text) {
    const line = document.createElement("li");
    line.textContent = text;
    list.appendChild(line);
    return line;
}

function orderLabel(order) {
    if (Array.isArray(order.items)) {
        const names = order.items.map(function(item) {
            if (typeof item === "string") {
                return item;
            }
            const quantity = item.quantity || item.qty || 1;
            return quantity + " × " + item.name;
        });
        return names.join(", ");
    }
    return order.item ||
           order.description ||
           order.items ||
           "Order #" + order.id;
}

function showOrders(businessId) {
    const list = byId("orders");
    list.innerHTML = "";
    const orders = getOrders().filter(function(order) {
        return sameId(order.businessId, businessId);
    });
    if (orders.length === 0) {
        addLine(list, "No orders yet.");
        return;
    }
    orders.forEach(function(order) {
        const line = addLine(
            list,
            orderLabel(order) + " · " +
            (order.status || "pending")
        );
        if (order.status === "done") {
            return;
        }
        const button = document.createElement("button");
        button.textContent = "Mark done";
        button.addEventListener("click", function() {
            const user = requireLogin("business");
            if (!user || !hasActiveSubscription(user.id, "waiter")) {
                return;
            }
            const allOrders = getOrders();
            const selected = allOrders.find(function(item) {
                return sameId(item.businessId, businessId) &&
                       sameId(item.id, order.id);
            });
            if (selected) {
                selected.status = "done";
                saveOrders(allOrders);
            }
            showOrders(businessId);
        });
        line.appendChild(button);
    });
}

function showRequests(businessId) {
    const list = byId("requests");
    list.innerHTML = "";
    const requests = getRequests().filter(function(request) {
        return sameId(request.businessId, businessId);
    });
    if (requests.length === 0) {
        addLine(list, "No customer requests yet.");
        return;
    }
    requests.forEach(function(request) {
        addLine(
            list,
            request.message ||
            request.request ||
            request.text ||
            request.description ||
            "Request #" + request.id
        );
    });
}

window.addEventListener("pageshow", function(event) {
    if (event.persisted) {
        location.reload();
    }
});

window.addEventListener("storage", function(event) {
    const keys = [
        "accounts",
        "subscriptions",
        "plans",
        "orders",
        "requests",
        "payments"
    ];
    if (keys.includes(event.key) || event.key === null) {
        location.reload();
    }
});

function paymentMethodName(method) {
    if (method === "card") {
        return "Demo Card";
    }
    if (method === "cash") {
        return "Cash";
    }
    if (method === "transfer") {
        return "Bank Transfer";
    }
    if (method === "admin") {
        return "Admin";
    }
    return method || "Unknown";
}

function renderPaymentHistory(accountId) {
    const payments = getPaymentHistory(accountId);
    const body = byId("payment-body");
    let totalPaid = 0;
    let totalPending = 0;
    body.innerHTML = "";
    payments.sort(function(a, b) {
        return new Date(b.date) - new Date(a.date);
    });
    payments.forEach(function(payment) {
        if (payment.status === "Paid") totalPaid += payment.amount;
        if (payment.status === "Pending") totalPending += payment.amount;
        const status = createNode("span", payment.status,
            "payment-status " + payment.status.toLowerCase().split(" ").join("-"));
        createRow(body, [payment.id, payment.serviceName, payment.date,
            paymentMethodName(payment.method), money(payment.amount), status]);
    });
    emptyTable(body, 6, "No transactions yet.");
    byId("payment-total").textContent = money(totalPaid);
    byId("payment-pending").textContent = money(totalPending);
    byId("payment-count").textContent = payments.length;
}

startDashboard();
