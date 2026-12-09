const adminServices = ["waiter", "callcenter"];

const adminTitles = {
    overview: "Overview",
    subs: "Subscriptions",
    restaurants: "Restaurants",
    activity: "Activity",
    plans: "Plans & Pricing"
};

function notice(text, error) {
    byId("notice").textContent = text;
    byId("notice").className = error ? "error" : "";
    byId("notice").hidden = false;
}

function showPanel(name) {
    if (!adminTitles[name]) {
        name = "overview";
    }
    document.querySelectorAll(".sa-panel").forEach(function(panel) {
        panel.hidden = panel.id !== "panel-" + name;
    });
    document.querySelectorAll("[data-panel]").forEach(function(button) {
        button.classList.toggle("on", button.dataset.panel === name);
    });
    byId("page-title").textContent = adminTitles[name];
    byId("breadcrumb").textContent = adminTitles[name];
    if (location.hash !== "#" + name) {
        location.hash = name;
    }
}

function restaurants() {
    return getAccounts().filter(function(account) {
        return account.role === "business";
    });
}

function planName(service) {
    const plan = getPlans()[service];
    return plan ? plan.name : service;
}

function badge(status) {
    const className = status.toLowerCase().split(" ").join("-");
    return createNode("span", status, "sa-status " + className);
}

function actionButton(label, action, danger) {
    const className = danger
        ? "sa-button small danger"
        : "sa-button small secondary";
    const button = createNode("button", label, className);
    button.type = "button";
    button.addEventListener("click", function() {
        if (requireLogin("superadmin")) {
            action();
        }
    });
    return button;
}

function actionGroup(buttons) {
    const div = createNode("div", "", "sa-actions");
    buttons.forEach(function(button) {
        div.appendChild(button);
    });
    return div;
}

function saveAndRefresh(subscriptions) {
    saveSubscriptions(subscriptions);
    syncServices();
    renderAdmin();
}

function updateSubscription(id, action) {
    const subscriptions = getSubscriptions();
    const sub = subscriptions.find(function(item) {
        return sameId(item.id, id);
    });
    if (!sub) {
        return;
    }
    action(sub);
    saveAndRefresh(subscriptions);
    notice("Subscription updated successfully.");
}

function subscriptionActions(sub, compact) {
    const buttons = [];
    if (!sub.paid) {
        buttons.push(actionButton("Mark paid / Approve", function() {
          updateSubscription(sub.id, function(item) {
             item.paid = true;
             item.start = daysFromNow(0);
             item.end = daysFromNow(30);
              });
        }));
    }
    const newer = getSubscriptions().find(function(item) {
        return !sameId(item.id, sub.id) && sameId(item.accountId, sub.accountId) &&
            item.service === sub.service && (!item.paid || daysLeft(item) >= 0);
    });
    if (sub.paid && !newer) {
        buttons.push(actionButton("Renew +30d", function() {
            updateSubscription(sub.id, function(item) {
                const base = daysLeft(item) < 0
                    ? daysFromNow(0)
                    : item.end;
                item.end = addDays(base, 30);
                item.paid = true;
            });
        }));
    }
    if (!compact) {
        buttons.push(actionButton("Remove", function() {
            if (!confirm("Remove this subscription?")) {
                return;
            }
            const updated = getSubscriptions().filter(function(item) {
                return !sameId(item.id, sub.id);
            });
            saveAndRefresh(updated);
            notice("Subscription removed.");
        }, true));
    }
    return actionGroup(buttons);
}

function metric(label, value, description) {
    const card = createNode("div", "", "sa-metric");
    card.appendChild(createNode("small", label));
    card.appendChild(createNode("strong", value));
    card.appendChild(createNode("em", description));
    byId("summary").appendChild(card);
}

function createBar(container, label, count, total) {
    const wrapper = createNode("div", "", "sa-bar-row");
    const labelRow = createNode("div", "", "sa-bar-label");
    const track = createNode("div", "", "sa-track");
    const className = label.toLowerCase().split(" ").join("-");
    const fill = createNode("div", "", "sa-fill " + className);
    labelRow.appendChild(createNode("span", label));
    labelRow.appendChild(createNode("b", count));
    const percentage = total > 0 ? count / total * 100 : 0;
    fill.style.width = percentage + "%";
    track.appendChild(fill);
    wrapper.appendChild(labelRow);
    wrapper.appendChild(track);
    container.appendChild(wrapper);
}

function renderOverview() {
    const subscriptions = getSubscriptions();
    const active = subscriptions.filter(function(sub) {
        return sub.paid && daysLeft(sub) >= 0;
    });
    const attention = subscriptions.filter(function(sub) {
        return subscriptionStatus(sub) !== "Active";
    });
    let revenue = 0;
    active.forEach(function(sub) {
        revenue += Number(sub.price) || 0;
    });
    syncPaymentHistory(subscriptions, true);
    let approvedSales = 0;
    let pendingSales = 0;
    getPayments().forEach(function(payment) {
        if (payment.status === "Paid") {
            approvedSales += Number(payment.amount) || 0;
        }
        if (payment.status === "Pending") {
            pendingSales += Number(payment.amount) || 0;
        }
    });
    byId("summary").innerHTML = "";
    metric("Restaurants", restaurants().length,
        "Registered business accounts");
    metric("Active subscriptions", active.length,
        "Paid and not expired");
    metric("Active monthly plan value", money(revenue),
        "Current subscription value");
    metric("Needs attention", attention.length,
        "Expiring, expired or unpaid");
    metric("Approved payments", money(approvedSales),
        "All recorded paid demo sales");
    metric("Pending payments", money(pendingSales),
        "Awaiting admin approval");
    byId("health").innerHTML = "";
    const statuses = [
        "Active",
        "Expiring soon",
        "Expired",
        "Pending payment"
    ];
    statuses.forEach(function(status) {
        const count = subscriptions.filter(function(sub) {
            return subscriptionStatus(sub) === status;
        }).length;
        createBar(byId("health"), status, count, subscriptions.length);
    });
    byId("portfolio").innerHTML = "";
    adminServices.forEach(function(service) {
        const count = active.filter(function(sub) {
            return sub.service === service;
        }).length;
        createBar(byId("portfolio"), planName(service), count, active.length);
    });
    const body = byId("attention-body");
    body.innerHTML = "";
    attention.forEach(function(sub) {
        createRow(body, [
            getAccountName(sub.accountId),
            planName(sub.service),
            badge(subscriptionStatus(sub)),
            daysLeft(sub),
            subscriptionActions(sub, true)
        ]);
    });
    emptyTable(body, 5, "Everything is up to date.");
}

function renderSubscriptions() {
    const body = byId("subs-body");
    body.innerHTML = "";
    const query = byId("sub-search").value.trim().toLowerCase();
    const filter = byId("sub-filter").value;
    getSubscriptions().forEach(function(sub) {
        const name = getAccountName(sub.accountId);
        const service = planName(sub.service);
        const status = subscriptionStatus(sub);
        const searchText = (name + " " + service).toLowerCase();
        if (!searchText.includes(query)) {
            return;
        }
        if (filter !== "All" && status !== filter) {
            return;
        }
        createRow(body, [
            name,
            service,
            money(sub.price),
            (sub.method || "—") + " · " +
                (sub.paid ? "Paid" : "Unpaid"),
            sub.end,
            daysLeft(sub),
            badge(status),
            subscriptionActions(sub, false)
        ]);
    });
    emptyTable(body, 8, "No matching subscriptions.");
}

function updateAccount(id, action) {
    const accounts = getAccounts();
    const account = accounts.find(function(item) {
        return sameId(item.id, id);
    });
    if (!account) {
        return;
    }
    action(account);
    saveAccounts(accounts);
    renderAdmin();
    notice("Account updated successfully.");
}

function newSubscription(accountId, service, id) {
    return {
        id: id,
        accountId: accountId,
        service: service,
        price: getPlans()[service].price,
        method: "admin",
        paid: true,
        start: daysFromNow(0),
        end: daysFromNow(30)
    };
}

function addService(account) {
    const subscriptions = getSubscriptions();
    const available = adminServices.filter(function(service) {
        const existing = subscriptions.find(function(sub) {
            return sameId(sub.accountId, account.id) &&
                sub.service === service;
        });
        return !existing;
    });
    if (available.length === 0) {
        notice("Manage existing services from Subscriptions.", true);
        return;
    }
    const service = prompt(
        "Enter a service: " + available.join(" or "),
        available[0]
    );
    if (service === null) {
        return;
    }
    if (!available.includes(service)) {
        notice("Invalid or existing service.", true);
        return;
    }
    subscriptions.push(
        newSubscription(account.id, service, Date.now())
    );
    saveAndRefresh(subscriptions);
    notice("Service added for 30 days.");
}

function resetPassword(account) {
    const password = prompt("New password for " + account.name);
    if (password === null) {
        return;
    }
    if (password.length < 4) {
        notice("Password must have at least 4 characters.", true);
        return;
    }
    updateAccount(account.id, function(item) {
        item.password = password;
    });
}

function deleteRestaurant(account) {
    if (!confirm("Delete " + account.name + " and its subscriptions?")) {
        return;
    }
    const accounts = getAccounts().filter(function(item) {
        return !sameId(item.id, account.id);
    });
    const subscriptions = getSubscriptions().filter(function(sub) {
        return !sameId(sub.accountId, account.id);
    });
    saveAccounts(accounts);
    saveAndRefresh(subscriptions);
    notice("Restaurant deleted successfully.");
}

function renderAccounts() {
    const body = byId("accounts-body");
    const query = byId("account-search").value.trim().toLowerCase();
    body.innerHTML = "";
    restaurants().forEach(function(account) {
        const searchText = (
            account.name + " " + account.email
        ).toLowerCase();
        if (!searchText.includes(query)) {
            return;
        }
        const names = (account.services || []).map(function(service) {
            return planName(service);
        });
        const buttons = [
            actionButton(
                account.active === false ? "Enable" : "Disable",
                function() {
                    updateAccount(account.id, function(item) {
                        item.active = item.active === false;
                    });
                }
            ),
            actionButton("Add service", function() {
                addService(account);
            }),
            actionButton("Reset password", function() {
                resetPassword(account);
            }),
            actionButton("Delete", function() {
                deleteRestaurant(account);
            }, true)
        ];
        createRow(body, [
            account.name,
            account.email,
            names.join(", ") || "None",
            badge(account.active === false ? "Disabled" : "Active"),
            actionGroup(buttons)
        ]);
    });
    emptyTable(body, 5, "No matching restaurants.");
}

function createRestaurant(event) {
    event.preventDefault();
    if (!requireLogin("superadmin")) {
        return;
    }
    const form = event.currentTarget;
    const fields = form.elements;
    const name = fields["name"].value.trim();
    const email = fields["email"].value.trim().toLowerCase();
    const password = fields["password"].value;
    if (!name || !email || password.length < 4) {
        notice("Enter valid account information.", true);
        return;
    }
    const accounts = getAccounts();
    const existing = accounts.find(function(account) {
        return account.email.toLowerCase() === email;
    });
    if (existing) {
        notice("This email already has an account.", true);
        return;
    }
    const id = Date.now();
    accounts.push({
        id: id,
        role: "business",
        name: name,
        email: email,
        password: password,
        services: [],
        active: true
    });
    saveAccounts(accounts);
    const subscriptions = getSubscriptions();
    adminServices.forEach(function(service, index) {
        if (fields[service].checked) {
            subscriptions.push(
                newSubscription(id, service, id + index + 1)
            );
        }
    });
    saveAndRefresh(subscriptions);
    form.reset();
    notice("Account created successfully for " + name + ".");
}

function renderActivity() {
    const body = byId("activity-body");
    const orders = getOrders();
    const requests = getRequests();
    body.innerHTML = "";
    restaurants().forEach(function(account) {
        const restaurantOrders = orders.filter(function(order) {
            return sameId(order.businessId, account.id);
        });
        const restaurantRequests = requests.filter(function(request) {
            return sameId(request.businessId, account.id);
        });
        let total = 0;
        restaurantOrders.forEach(function(order) {
            total += Number(order.total) || 0;
        });
        createRow(body, [
            account.name,
            restaurantOrders.length,
            money(total),
            restaurantRequests.length
        ]);
    });
    emptyTable(body, 4, "No restaurant accounts yet.");
}

function renderInquiries() {
    const body = byId("inquiries-body");
    body.innerHTML = "";
    getInquiries().forEach(function(inquiry) {
        const button = actionButton("Mark contacted", function() {
            const inquiries = getInquiries();
            const selected = inquiries.find(function(item) {
                return sameId(item.id, inquiry.id);
            });
            if (selected) {
                selected.status = "Contacted";
                saveInquiries(inquiries);
                renderInquiries();
                notice("Inquiry updated successfully.");
            }
        });
        button.disabled = inquiry.status === "Contacted";
        createRow(body, [
            inquiry.restaurant,
            inquiry.name,
            inquiry.email,
            inquiry.phone,
            inquiry.serviceName || planName(inquiry.service),
            inquiry.message || "—",
            badge(inquiry.status || "New"),
            button
        ]);
    });
    emptyTable(body, 8, "No subscription inquiries yet.");
}

function fillPlans() {
    const plans = getPlans();
    const fields = byId("plans-form").elements;
    adminServices.forEach(function(service) {
        fields[service + "-price"].value = plans[service].price;
        fields[service + "-description"].value =
            plans[service].description;
    });
}

function updatePlans(event) {
    event.preventDefault();
    if (!requireLogin("superadmin")) {
        return;
    }
    const fields = event.currentTarget.elements;
    const plans = getPlans();
    for (let i = 0; i < adminServices.length; i++) {
        const service = adminServices[i];
        const price = Number(fields[service + "-price"].value);
        const description =
            fields[service + "-description"].value.trim();
        if (!Number.isFinite(price) || price < 0 || !description) {
            notice("Enter valid prices and descriptions.", true);
            return;
        }
        plans[service].price = price;
        plans[service].description = description;
    }
    savePlans(plans);
    renderAdmin();
    notice("Plans saved successfully.");
}

function renderAdmin() {
    renderOverview();
    renderSubscriptions();
    renderAccounts();
    renderActivity();
    renderInquiries();
}

async function startAdmin() {
    try {
        await initializeData();
        const user = requireLogin("superadmin");
        if (!user) {
            return;
        }
        syncServices();
        document.body.hidden = false;
        byId("mode-label").textContent = "Admin session";
        byId("mode-label").hidden = false;
        document.querySelectorAll("[data-panel], [data-go]")
            .forEach(function(button) {
                button.addEventListener("click", function() {
                    showPanel(
                        button.dataset.panel || button.dataset.go
                    );
                });
            });
        byId("logout").addEventListener("click", logoutUser);
        byId("refresh").addEventListener("click", function() {
            if (!requireLogin("superadmin")) {
                return;
            }
            syncServices();
            fillPlans();
            renderAdmin();
            notice("Dashboard refreshed.");
        });
        byId("sub-search").addEventListener("input", renderSubscriptions);
        byId("sub-filter").addEventListener("change", renderSubscriptions);
        byId("account-search").addEventListener("input", renderAccounts);
        byId("create-form").addEventListener("submit", createRestaurant);
        byId("plans-form").addEventListener("submit", updatePlans);
        window.addEventListener("hashchange", function() {
            showPanel(location.hash.slice(1));
        });
        window.addEventListener("storage", function() {
            if (requireLogin("superadmin")) {
                fillPlans();
                renderAdmin();
            }
        });
        window.addEventListener("pageshow", function(event) {
            if (event.persisted) {
                location.reload();
            }
        });
        showPanel(location.hash.slice(1));
        fillPlans();
        renderAdmin();
    } catch (error) {
        document.body.hidden = false;
        byId("fatal").textContent = "Dashboard error: " + error.message;
        byId("fatal").hidden = false;
    }
}

startAdmin();
