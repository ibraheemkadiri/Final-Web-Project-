const dataPath = document.currentScript
    .getAttribute("src")
    .replace("js/data.js", "data/");

let dataLoading;

async function loadInitialData() {
    if (localStorage.getItem("accounts") === null) {
        saveAccounts(await fetchJSON(dataPath + "accounts.json"));
    }
    if (localStorage.getItem("plans") === null) {
        savePlans(await fetchJSON(dataPath + "plans.json"));
    }
}

function initializeData() {
    if (!dataLoading) {
        dataLoading = loadInitialData();
    }
    return dataLoading;
}

function getAccounts() {
    return JSON.parse(localStorage.getItem("accounts")) || [];
}

function saveAccounts(accounts) {
    const value = JSON.stringify(accounts);
    if (localStorage.getItem("accounts") !== value) {
        localStorage.setItem("accounts", value);
    }
}

function getPlans() {
    return JSON.parse(localStorage.getItem("plans")) || {};
}

function savePlans(plans) {
    localStorage.setItem("plans", JSON.stringify(plans));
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

function getInquiries() {
    return JSON.parse(localStorage.getItem("sofraInquiries")) || [];
}

function saveInquiries(inquiries) {
    localStorage.setItem("sofraInquiries", JSON.stringify(inquiries));
}

function addDays(dateString, days) {
    const date = new Date(dateString);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

function daysFromNow(days) {
    const today = new Date().toISOString().slice(0, 10);
    return addDays(today, days);
}

function daysLeft(sub) {
    const end = new Date(sub.end);
    const today = new Date(
        new Date().toISOString().slice(0, 10)
    );
    return (end - today) / 86400000;
}

const defaultSubscriptions = [
    {
        id: 1,
        accountId: 2,
        service: "waiter",
        price: 49,
        method: "card",
        paid: true,
        start: daysFromNow(-25),
        end: daysFromNow(5)
    },
    {
        id: 2,
        accountId: 3,
        service: "waiter",
        price: 49,
        method: "transfer",
        paid: true,
        start: daysFromNow(-10),
        end: daysFromNow(20)
    },
    {
        id: 3,
        accountId: 3,
        service: "callcenter",
        price: 79,
        method: "card",
        paid: true,
        start: daysFromNow(-40),
        end: daysFromNow(-10)
    },
    {
        id: 4,
        accountId: 2,
        service: "callcenter",
        price: 79,
        method: "cash",
        paid: false,
        start: daysFromNow(0),
        end: daysFromNow(30)
    }
];

function getSubscriptions() {
    const saved = localStorage.getItem("subscriptions");
    if (saved === null) {
        saveSubscriptions(defaultSubscriptions);
        return defaultSubscriptions;
    }
    return JSON.parse(saved);
}

function saveSubscriptions(subscriptions) {
    const previous = JSON.parse(
        localStorage.getItem("subscriptions")
    ) || [];
    syncPaymentHistory(previous, false);
    localStorage.setItem(
        "subscriptions",
        JSON.stringify(subscriptions)
    );
    syncPaymentHistory(subscriptions, true);
}

function subscriptionStatus(sub) {
    if (!sub.paid) {
        return "Pending payment";
    }
    const days = daysLeft(sub);
    if (days < 0) {
        return "Expired";
    }
    if (days <= 7) {
        return "Expiring soon";
    }
    return "Active";
}

function syncServices() {
    const accounts = getAccounts();
    const subscriptions = getSubscriptions();
    accounts.forEach(function(account) {
        if (account.role === "business") {
            account.services = [];
            subscriptions.forEach(function(sub) {
                if (
                    sameId(sub.accountId, account.id) &&
                    sub.paid &&
                    daysLeft(sub) >= 0
                ) {
                    if (!account.services.includes(sub.service)) {
                        account.services.push(sub.service);
                    }
                }
            });
        }
    });
    saveAccounts(accounts);
}

function getAccountName(id) {
    const account = getAccounts().find(function(item) {
        return sameId(item.id, id);
    });
    if (account) {
        return account.name || account.email;
    }
    return "Unknown";
}

function getCurrentUser() {
    const saved = sessionStorage.getItem("currentUser");
    if (!saved) {
        return null;
    }
    if (localStorage.getItem("accounts") === null) {
        return null;
    }
    try {
        const user = JSON.parse(saved);
        const account = getAccounts().find(function(item) {
            return (
                sameId(item.id, user.id) &&
                item.role === user.role &&
                item.active !== false
            );
        });
        if (!account) {
            sessionStorage.removeItem("currentUser");
            return null;
        }
        delete account.password;
        return account;
    } catch (error) {
        sessionStorage.removeItem("currentUser");
        return null;
    }
}

function requireLogin(role) {
    const user = getCurrentUser();
    if (!user) {
        location.replace("login.html");
        return null;
    }
    if (role && user.role !== role) {
        if (user.role === "superadmin") {
            location.replace("super-admin.html");
        } else {
            location.replace(hasActiveSubscription(user.id) ? "business-dashboard.html" : "pricing-contact.html#account-status");
        }
        return null;
    }
    if (role === "business" && !hasActiveSubscription(user.id)) {
        location.replace("pricing-contact.html#account-status");
        return null;
    }
    return user;
}

function logoutUser() {
    clearLoginSession();
    location.replace("login.html");
}

function getPayments() {
    return JSON.parse(
        localStorage.getItem("payments")
    ) || [];
}

function savePayments(payments) {
    const value = JSON.stringify(payments);
    if (localStorage.getItem("payments") !== value) {
        localStorage.setItem("payments", value);
    }
}

function syncPaymentHistory(subscriptions, checkRemoved) {
    const payments = getPayments();
    const plans = getPlans();
    subscriptions.forEach(function(sub) {
        const existing = payments.find(function(payment) {
            return String(payment.subscriptionId) ===
                String(sub.id) &&
                String(payment.accountId) ===
                String(sub.accountId);
        });
        const status = sub.method === "admin"
            ? "Admin assigned"
            : sub.paid ? "Paid" : "Pending";
        if (existing) {
            if (existing.status === "Pending" && sub.paid) {
                existing.status = status;
                existing.date = daysFromNow(0);
            }
        } else {
            payments.push({
                id: sub.transactionId || "SFR-" + sub.id,
                subscriptionId: sub.id,
                accountId: sub.accountId,
                service: sub.service,
                serviceName: plans[sub.service]
                    ? plans[sub.service].name
                    : sub.service,
                amount: Number(sub.price),
                method: sub.method,
                date: sub.createdAt
                    ? sub.createdAt.slice(0, 10)
                    : sub.start,
                status: status
            });
        }
    });
    if (checkRemoved) {
        payments.forEach(function(payment) {
            const subscription = subscriptions.find(
                function(sub) {
                    return String(sub.id) ===
                        String(payment.subscriptionId) &&
                        String(sub.accountId) ===
                        String(payment.accountId);
                }
            );
            if (!subscription &&
                payment.status === "Pending") {
                payment.status = "Cancelled";
            }
        });
    }
    savePayments(payments);
}

function getPaymentHistory(accountId) {
    syncPaymentHistory(getSubscriptions(), true);
    return getPayments().filter(function(payment) {
        return String(payment.accountId) ===
            String(accountId);
    });
}

function byId(id) {
    return document.getElementById(id);
}

function createNode(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function money(value) {
    return "$" + Number(value).toFixed(2);
}

function displayPrice(value) {
    const price = Number(value);
    if (Number.isInteger(price)) return "$" + price;
    return money(price);
}

function sameId(a, b) {
    return String(a) === String(b);
}

async function fetchJSON(path) {
    const response = await fetch(path);
    if (!response.ok) {
        throw new Error("Unable to load " + path);
    }
    return await response.json();
}

function hasActiveSubscription(accountId, service) {
    const subscription = getSubscriptions().find(function(sub) {
        return sameId(sub.accountId, accountId) &&
            (!service || sub.service === service) &&
            sub.paid && daysLeft(sub) >= 0;
    });
    return subscription !== undefined;
}

function getActiveBusiness(service) {
    const user = getCurrentUser();
    if (!user || user.role !== "business") return null;
    return hasActiveSubscription(user.id, service) ? user : null;
}

function cartTotal(cart) {
    let total = 0;
    for (let i = 0; i < cart.length; i++) {
        total += cart[i].price * cart[i].quantity;
    }
    return total;
}

function containsWords(text, words) {
    for (let i = 0; i < words.length; i++) {
        if (text.includes(words[i])) return true;
    }
    return false;
}

function formatCallTime(value) {
    let minutes = Math.floor(value / 60);
    let seconds = value % 60;
    if (minutes < 10) minutes = "0" + minutes;
    if (seconds < 10) seconds = "0" + seconds;
    return minutes + ":" + seconds;
}

function setupFAQAccordion(selector) {
    const questions = document.querySelectorAll(selector);
    questions.forEach(function(question) {
        question.addEventListener("toggle", function() {
            if (question.open) {
                questions.forEach(function(other) {
                    if (other !== question) other.open = false;
                });
            }
        });
    });
}

function createRow(body, values) {
    const row = document.createElement("tr");
    values.forEach(function(value) {
        const cell = document.createElement("td");
        if (value instanceof Node) {
            cell.appendChild(value);
        } else {
            cell.textContent = value == null ? "—" : value;
        }
        row.appendChild(cell);
    });
    body.appendChild(row);
}

function emptyTable(body, columns, message) {
    if (body.children.length === 0) {
        const row = document.createElement("tr");
        const cell = createNode("td", message);
        cell.colSpan = columns;
        row.appendChild(cell);
        body.appendChild(row);
    }
}

function clearLoginSession() {
    sessionStorage.removeItem("currentUser");
    sessionStorage.removeItem("returnTo");
    sessionStorage.removeItem("checkoutService");
}
