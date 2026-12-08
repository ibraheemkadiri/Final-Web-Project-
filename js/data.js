
const dataPath = document.currentScript
    .getAttribute("src")
    .replace("js/data.js", "data/");

let dataLoading;

async function loadInitialData() {
    if (localStorage.getItem("accounts") === null) {
        const response = await fetch(dataPath + "accounts.json");

        if (!response.ok) {
            throw new Error("Unable to load accounts.");
        }

        const accounts = await response.json();
        saveAccounts(accounts);
    }

    if (localStorage.getItem("plans") === null) {
        const response = await fetch(dataPath + "plans.json");

        if (!response.ok) {
            throw new Error("Unable to load plans.");
        }

        const plans = await response.json();
        savePlans(plans);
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
    localStorage.setItem("accounts", JSON.stringify(accounts));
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

function addSubscription(accountId, service, method) {
    const subscriptions = getSubscriptions();
    const plans = getPlans();

    const sub = {
        id: Date.now(),
        accountId: accountId,
        service: service,
        method: method,
        price: plans[service].price,
        paid: method === "card",
        start: daysFromNow(0),
        end: daysFromNow(30)
    };

    subscriptions.push(sub);
    saveSubscriptions(subscriptions);
    syncServices();

    return sub;
}

function syncServices() {
    const accounts = getAccounts();
    const subscriptions = getSubscriptions();

    accounts.forEach(function(account) {
        if (account.role === "business") {
            account.services = [];

            subscriptions.forEach(function(sub) {
                if (
                    String(sub.accountId) === String(account.id) &&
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
        return String(item.id) === String(id);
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
                String(item.id) === String(user.id) &&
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
            location.replace("business-dashboard.html");
        }

        return null;
    }

    return user;
}

function logoutUser() {
    sessionStorage.removeItem("currentUser");
    sessionStorage.removeItem("returnTo");
    sessionStorage.removeItem("checkoutService");

    location.replace("login.html");
}

function getPayments() {
    return JSON.parse(
        localStorage.getItem("payments")
    ) || [];
}

function savePayments(payments) {
    localStorage.setItem(
        "payments",
        JSON.stringify(payments)
    );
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
