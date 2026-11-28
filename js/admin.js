(() => {

    "use strict";

    // ==========================================
    // 1. CONFIGURATION AND LOGIN
    // ==========================================

    const TEST_MODE = true;

    const $ = id => document.getElementById(id);

    const services = ["waiter", "callcenter"];

    const titles = {
        overview: "Overview",
        subs: "Subscriptions",
        restaurants: "Restaurants",
        activity: "Activity",
        plans: "Plans & Pricing"
    };

    const money = number => {

        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD"
        }).format(Number(number) || 0);

    };

    const same = (a, b) => String(a) === String(b);


    // ==========================================
    // 2. HELPER FUNCTIONS
    // ==========================================

    function el(tag, text, className) {

        const node = document.createElement(tag);

        if (text !== undefined) {
            node.textContent = text;
        }

        if (className) {
            node.className = className;
        }

        return node;

    }


    function notice(text, error = false) {

        $("notice").textContent = text;

        $("notice").className = error ? "error" : "";

        $("notice").hidden = false;

    }


    function fail(error) {

        console.error(error);

        $("fatal").textContent =
            "Dashboard error: " + error.message;

        $("fatal").hidden = false;

    }


    function safe(fn) {

        return (...args) => {

            try {
                fn(...args);
            }

            catch (error) {
                fail(error);
            }

        };

    }


    // ==========================================
    // 3. SIDEBAR NAVIGATION
    // ==========================================

    function showPanel(name) {

        if (!Object.prototype.hasOwnProperty.call(titles, name)) {
            name = "overview";
        }

        document.querySelectorAll(".sa-panel").forEach(panel => {

            panel.hidden = panel.id !== "panel-" + name;

        });


        document.querySelectorAll("[data-panel]").forEach(button => {

            const active = button.dataset.panel === name;

            button.classList.toggle("on", active);

            if (active) {
                button.setAttribute("aria-current", "page");
            }

            else {
                button.removeAttribute("aria-current");
            }

        });


        $("page-title").textContent = titles[name];

        $("breadcrumb").textContent = titles[name];

        if (location.hash !== "#" + name) {
            location.hash = name;
        }

    }


    // ==========================================
    // 4. DATA HELPERS
    // ==========================================

    function accounts() {

        return getAccounts().filter(account => {

            return account.role === "business";

        });

    }


    function nameOf(id) {

        const account = accounts().find(account => {

            return same(account.id, id);

        });

        return account?.name || "Unknown restaurant";

    }


    function planName(key) {

        return getPlans()[key]?.name ||
            String(key || "Unknown service");

    }


    function status(subscription) {

        return subscriptionStatus(subscription);

    }


    function nextId() {

        const ids = [

            ...getAccounts(),
            ...getSubscriptions()

        ].map(item => Number(item.id) || 0);

        return Math.max(Date.now(), ...ids) + 1;

    }


    // ==========================================
    // 5. TABLE AND BUTTON HELPERS
    // ==========================================

    function row(body, values) {

        const tr = el("tr");

        values.forEach(value => {

            const td = el("td");

            if (value instanceof Node) {

                td.append(value);

            }

            else {

                td.textContent = value ?? "—";

            }

            tr.append(td);

        });

        body.append(tr);

        return tr;

    }


    function empty(body, columns, text) {

        if (!body.children.length) {

            const tr = row(body, [text]);

            tr.firstChild.colSpan = columns;

        }

    }


    function badge(value) {

        const className = value
            .toLowerCase()
            .replace(/\s+/g, "-");

        return el(
            "span",
            value,
            "sa-status " + className
        );

    }


    function button(label, fn, danger = false) {

        const className = danger
            ? "sa-button small danger"
            : "sa-button small secondary";

        const btn = el("button", label, className);

        btn.type = "button";

        btn.addEventListener("click", safe(fn));

        return btn;

    }


    function actions(...buttons) {

        const div = el(
            "div",
            undefined,
            "sa-actions"
        );

        div.append(...buttons);

        return div;

    }


    // ==========================================
    // 6. SUBSCRIPTION MANAGEMENT
    // ==========================================

    function commitSubs(subscriptions) {

        saveSubscriptions(subscriptions);

        syncServices();

        render();

    }


    function changeSub(id, fn) {

        const subscriptions = getSubscriptions();

        const subscription = subscriptions.find(item => {

            return same(item.id, id);

        });

        if (!subscription) {

            throw new Error("Subscription no longer exists.");

        }

        fn(subscription);

        commitSubs(subscriptions);

        notice("Subscription updated successfully.");

    }


    function renew(subscription) {

        const base = daysLeft(subscription) < 0
            ? daysFromNow(0)
            : subscription.end;

        subscription.end = addDays(base, 30);

        subscription.paid = true;

    }


    function subActions(subscription, compact = false) {

        const list = [];


        // Mark subscription as paid

        if (!subscription.paid) {

            list.push(

                button("Mark paid", () => {

                    changeSub(subscription.id, item => {

                        item.paid = true;

                    });

                })

            );

        }


        // Renew subscription

        if (!compact || subscription.paid) {

            list.push(

                button("Renew +30d", () => {

                    changeSub(subscription.id, renew);

                })

            );

        }


        // Remove subscription

        if (!compact) {

            list.push(

                button("Remove", () => {

                    const confirmed = confirm(
                        "Remove this subscription?"
                    );

                    if (!confirmed) return;

                    const updated = getSubscriptions().filter(item => {

                        return !same(item.id, subscription.id);

                    });

                    commitSubs(updated);

                    notice("Subscription removed.");

                }, true)

            );

        }

        return actions(...list);

    }


    // ==========================================
    // 7. DASHBOARD CHARTS
    // ==========================================

    function bar(container, label, count, total) {

        const wrapper = el(
            "div",
            undefined,
            "sa-bar-row"
        );

        const labelRow = el(
            "div",
            undefined,
            "sa-bar-label"
        );

        labelRow.append(

            el("span", label),
            el("b", count)

        );

        const track = el(
            "div",
            undefined,
            "sa-track"
        );

        const colorClass = label
            .toLowerCase()
            .replace(/\s+/g, "-");

        const fill = el(
            "div",
            undefined,
            "sa-fill " + colorClass
        );

        const percentage = total

            ? Math.min(100, count / total * 100)

            : 0;

        fill.style.width = percentage + "%";

        track.append(fill);

        wrapper.append(labelRow, track);

        container.append(wrapper);

    }


    // ==========================================
    // 8. OVERVIEW
    // ==========================================

    function renderOverview() {

        const subscriptions = getSubscriptions();


        const active = subscriptions.filter(item => {

            return ["Active", "Expiring soon"].includes(
                status(item)
            );

        });


        const attention = subscriptions.filter(item => {

            return status(item) !== "Active";

        });


        const revenue = active.reduce((total, item) => {

            return total + (Number(item.price) || 0);

        }, 0);


        const cards = [

            [
                "Restaurants",
                accounts().length,
                "Registered business accounts"
            ],

            [
                "Active subscriptions",
                active.length,
                "Paid and not expired"
            ],

            [
                "Active monthly plan value",
                money(revenue),
                "Current subscription value"
            ],

            [
                "Needs attention",
                attention.length,
                "Expiring, expired or unpaid"
            ]

        ];


        // Render statistics cards

        $("summary").replaceChildren();

        cards.forEach(([label, value, description]) => {

            const card = el(
                "div",
                undefined,
                "sa-metric"
            );

            card.append(

                el("small", label),
                el("strong", value),
                el("em", description)

            );

            $("summary").append(card);

        });


        // Subscription health chart

        $("health").replaceChildren();

        const statuses = [

            "Active",
            "Expiring soon",
            "Expired",
            "Pending payment"

        ];

        statuses.forEach(value => {

            const count = subscriptions.filter(item => {

                return status(item) === value;

            }).length;

            bar(

                $("health"),
                value,
                count,
                subscriptions.length

            );

        });


        // Agent portfolio chart

        $("portfolio").replaceChildren();

        services.forEach(service => {

            const count = active.filter(item => {

                return item.service === service;

            }).length;

            bar(

                $("portfolio"),
                planName(service),
                count,
                active.length

            );

        });


        // Needs attention table

        const body = $("attention-body");

        body.replaceChildren();

        attention.forEach(subscription => {

            row(body, [

                nameOf(subscription.accountId),

                planName(subscription.service),

                badge(status(subscription)),

                daysLeft(subscription),

                subActions(subscription, true)

            ]);

        });

        empty(

            body,
            5,
            "Everything is up to date."

        );

    }


    // ==========================================
    // 9. SUBSCRIPTIONS PAGE
    // ==========================================

    function renderSubs() {

        const body = $("subs-body");

        body.replaceChildren();

        const query = $("sub-search")
            .value
            .trim()
            .toLowerCase();

        const filter = $("sub-filter").value;


        const subscriptions = getSubscriptions().filter(item => {

            const searchText = (

                nameOf(item.accountId) + " " +
                planName(item.service)

            ).toLowerCase();


            const matchesFilter =

                filter === "All" ||
                status(item) === filter;


            return matchesFilter &&
                searchText.includes(query);

        });


        subscriptions.forEach(subscription => {

            row(body, [

                nameOf(subscription.accountId),

                planName(subscription.service),

                money(subscription.price),

                `${subscription.method || "—"} · ${subscription.paid ? "Paid" : "Unpaid"
                }`,

                subscription.end,

                daysLeft(subscription),

                badge(status(subscription)),

                subActions(subscription)

            ]);

        });


        empty(

            body,
            8,
            "No matching subscriptions."

        );

    }


    // ==========================================
    // 10. RESTAURANT ACCOUNT MANAGEMENT
    // ==========================================

    function updateAccount(id, fn) {

        const list = getAccounts();

        const account = list.find(item => {

            return same(item.id, id);

        });

        if (!account) {

            throw new Error("Account no longer exists.");

        }

        fn(account);

        saveAccounts(list);

        render();

        notice("Account updated successfully.");

    }


    // Add AI agent service

    function addService(account) {

        const available = services.filter(service => {

            return !getSubscriptions().some(item => {

                return same(item.accountId, account.id) &&
                    item.service === service;

            });

        });


        if (!available.length) {

            notice(

                "Both services already have subscriptions. " +
                "Manage them from the Subscriptions page.",

                true

            );

            return;

        }


        const key = prompt(

            "Enter a service: " + available.join(" or "),

            available[0]

        );

        if (key === null) return;


        if (!available.includes(key)) {

            notice("Invalid or existing service.", true);

            return;

        }


        const subscriptions = getSubscriptions();

        subscriptions.push({

            id: nextId(),

            accountId: account.id,

            service: key,

            price: getPlans()[key].price,

            method: "admin",

            paid: true,

            start: daysFromNow(0),

            end: daysFromNow(30)

        });

        commitSubs(subscriptions);

        notice("Service added for 30 days.");

    }


    // Reset password

    function resetPassword(account) {

        const password = prompt(

            "New password for " + account.name +
            " (minimum 4 characters):"

        );

        if (password === null) return;


        if (password.length < 4) {

            notice(

                "Password must have at least 4 characters.",

                true

            );

            return;

        }


        updateAccount(account.id, item => {

            item.password = password;

        });

        notice("Password updated successfully.");

    }


    // Delete restaurant

    function deleteRestaurant(account) {

        const confirmed = confirm(

            "Delete " + account.name +
            " and all its subscriptions?"

        );

        if (!confirmed) return;


        const updatedAccounts = getAccounts().filter(item => {

            return !same(item.id, account.id);

        });

        saveAccounts(updatedAccounts);


        const updatedSubscriptions =

            getSubscriptions().filter(item => {

                return !same(item.accountId, account.id);

            });


        commitSubs(updatedSubscriptions);

        notice("Restaurant deleted successfully.");

    }


    // Render all restaurant accounts

    function renderAccounts() {

        const body = $("accounts-body");

        body.replaceChildren();


        const query = $("account-search")
            .value
            .trim()
            .toLowerCase();


        accounts().filter(account => {

            const searchText = (

                account.name + " " + account.email

            ).toLowerCase();

            return searchText.includes(query);

        }).forEach(account => {


            const accountStatus = account.active === false

                ? "Disabled"

                : "Active";


            const agentNames = (account.services || [])

                .map(planName)

                .join(", ") || "None";


            const toggleButton = button(

                account.active === false ? "Enable" : "Disable",

                () => {

                    updateAccount(account.id, item => {

                        item.active = item.active === false;

                    });

                }

            );


            row(body, [

                account.name,

                account.email,

                agentNames,

                badge(accountStatus),

                actions(

                    toggleButton,

                    button("Add service", () => {

                        addService(account);

                    }),

                    button("Reset password", () => {

                        resetPassword(account);

                    }),

                    button("Delete", () => {

                        deleteRestaurant(account);

                    }, true)

                )

            ]);

        });


        empty(body, 5, "No matching restaurants.");

    }


    // ==========================================
    // 11. CREATE RESTAURANT ACCOUNT
    // ==========================================

    function createRestaurant(event) {

        event.preventDefault();


        const form = event.currentTarget;

        const fields = form.elements;


        const name = fields["name"].value.trim();

        const email = fields["email"]
            .value
            .trim()
            .toLowerCase();

        const password = fields["password"].value;


        if (!name || password.length < 4) {

            notice(

                "Enter a valid restaurant name and password.",

                true

            );

            return;

        }


        const list = getAccounts();


        const emailExists = list.some(account => {

            return String(account.email).toLowerCase() === email;

        });


        if (emailExists) {

            notice("This email already has an account.", true);

            return;

        }


        const id = nextId();


        const newAccount = {

            id: id,

            role: "business",

            name: name,

            email: email,

            password: password,

            services: [],

            active: true

        };


        list.push(newAccount);

        saveAccounts(list);


        const subscriptions = getSubscriptions();


        const selectedServices = services.filter(service => {

            return fields[service].checked;

        });


        selectedServices.forEach((service, index) => {

            subscriptions.push({

                id: id + index + 1,

                accountId: id,

                service: service,

                price: getPlans()[service].price,

                method: "admin",

                paid: true,

                start: daysFromNow(0),

                end: daysFromNow(30)

            });

        });


        commitSubs(subscriptions);

        form.reset();

        notice(

            "Account created successfully for " + name + "."

        );

    }


    // ==========================================
    // 12. ACTIVITY PAGE
    // ==========================================

    function renderActivity() {

        const body = $("activity-body");

        body.replaceChildren();


        const orders = getOrders();

        const requests = getRequests();


        accounts().forEach(account => {


            const restaurantOrders = orders.filter(order => {

                return same(order.businessId, account.id);

            });


            const restaurantRequests = requests.filter(request => {

                return same(request.businessId, account.id);

            });


            const totalValue = restaurantOrders.reduce(

                (total, order) => {

                    return total + (Number(order.total) || 0);

                },

                0

            );


            row(body, [

                account.name,

                restaurantOrders.length,

                money(totalValue),

                restaurantRequests.length

            ]);

        });


        empty(

            body,
            4,
            "No restaurant accounts yet."

        );

    }


    // ==========================================
    // 13. PLANS AND PRICING
    // ==========================================

    function fillPlans() {

        const plans = getPlans();

        const fields = $("plans-form").elements;


        services.forEach(service => {

            fields[service + "-price"].value =

                plans[service]?.price ?? 0;


            fields[service + "-description"].value =

                plans[service]?.description ?? "";

        });

    }


    function updatePlans(event) {

        event.preventDefault();


        const fields = event.currentTarget.elements;

        const plans = getPlans();


        for (const service of services) {


            const price = Number(

                fields[service + "-price"].value

            );


            const description =

                fields[service + "-description"].value.trim();


            if (

                !Number.isFinite(price) ||
                price < 0 ||
                !description

            ) {

                notice(

                    "Enter valid prices and descriptions.",

                    true

                );

                return;

            }


            plans[service] = {

                ...plans[service],

                name: planName(service),

                price: price,

                description: description

            };

        }


        savePlans(plans);

        render();

        notice(

            "Plans saved. New subscriptions use the updated prices."

        );

    }


    // ==========================================
    // 14. RENDER DASHBOARD
    // ==========================================

    function render() {

        $("fatal").hidden = true;


        const renderFunctions = [

            renderOverview,

            renderSubs,

            renderAccounts,

            renderActivity

        ];


        renderFunctions.forEach(fn => {

            try {

                fn();

            }

            catch (error) {

                fail(error);

            }

        });

    }


    // ==========================================
    // 15. INITIALIZE APPLICATION
    // ==========================================

    try {


        // Temporary test mode or real login

        const user = TEST_MODE

            ? { role: "superadmin" }

            : JSON.parse(

                sessionStorage.getItem("currentUser") || "null"

            );


        if (user?.role !== "superadmin") {

            location.replace("login.html");

            return;

        }


        // Development mode indicator

        $("mode-label").textContent = TEST_MODE

            ? "Development mode"

            : "Admin session";

        $("mode-label").hidden = !TEST_MODE;


        // Activate sidebar navigation

        document.querySelectorAll(

            "[data-panel], [data-go]"

        ).forEach(btn => {

            btn.addEventListener("click", () => {

                showPanel(

                    btn.dataset.panel || btn.dataset.go

                );

            });

        });


        window.addEventListener("hashchange", () => {

            showPanel(location.hash.slice(1));

        });


        showPanel(location.hash.slice(1));


        // Logout

        $("logout").addEventListener("click", () => {

            sessionStorage.removeItem("currentUser");

            location.href = "login.html";

        });


        // Refresh dashboard

        $("refresh").addEventListener("click", safe(() => {

            syncServices();

            fillPlans();

            render();

            notice("Dashboard refreshed.");

        }));


        // Subscriptions search and filters

        $("sub-search").addEventListener(

            "input",

            safe(renderSubs)

        );


        $("sub-filter").addEventListener(

            "change",

            safe(renderSubs)

        );


        // Search restaurant accounts

        $("account-search").addEventListener(

            "input",

            safe(renderAccounts)

        );


        // Create restaurant

        $("create-form").addEventListener(

            "submit",

            safe(createRestaurant)

        );


        // Update plans

        $("plans-form").addEventListener(

            "submit",

            safe(updatePlans)

        );


        // Update dashboard when data changes in another tab

        window.addEventListener("storage", safe(() => {

            fillPlans();

            render();

        }));


        // Synchronize and load all data

        syncServices();

        fillPlans();

        render();


    }

    catch (error) {

        fail(error);

    }


})();