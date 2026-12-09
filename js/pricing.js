const contactForm = byId("contact-form");
const serviceSelect = byId("contact-service");
const selectedPlan = byId("selected-plan");
const contactStatus = byId("contact-status");
const pricingError = byId("pricing-error");
const submitButton = contactForm.querySelector('button[type="submit"]');

let currentPlans = null;

function showStatus(message, error) {
    contactStatus.textContent = message;
    contactStatus.className = error ? "error" : "";
    contactStatus.hidden = false;
}

function getSelectedPlan(service) {
    if (service === "other") {
        return {
            name: "General inquiry",
            price: null
        };
    }
    if (!currentPlans) {
        return null;
    }
    if (service === "both") {
        return {
            name: "AI Waiter + AI Call Center",
            price: Number(currentPlans.waiter.price) +
                   Number(currentPlans.callcenter.price)
        };
    }
    if (service === "waiter" || service === "callcenter") {
        return {
            name: currentPlans[service].name,
            price: Number(currentPlans[service].price)
        };
    }
    return null;
}

function updateSelectedPlan() {
    const plan = getSelectedPlan(serviceSelect.value);
    if (!plan || plan.price === null) {
        selectedPlan.hidden = true;
        return;
    }
    selectedPlan.textContent =
        plan.name + " · " +
        displayPrice(plan.price) + " / month";
    selectedPlan.hidden = false;
}

function setPricingButtons(disabled) {
    document.querySelectorAll("[data-service]")
        .forEach(function(button) {
            button.disabled = disabled;
        });
}

function showPricingError() {
    currentPlans = null;
    byId("waiter-price").textContent = "—";
    byId("callcenter-price").textContent = "—";
    byId("bundle-price").textContent = "—";
    pricingError.textContent =
        "Pricing is temporarily unavailable.";
    pricingError.hidden = false;
    selectedPlan.hidden = true;
    setPricingButtons(true);
}

function loadPlans() {
    const plans = getPlans();
    if (!plans.waiter || !plans.callcenter) {
        showPricingError();
        return false;
    }
    const services = ["waiter", "callcenter"];
    for (let i = 0; i < services.length; i++) {
        const service = services[i];
        const price = Number(plans[service].price);
        if (!Number.isFinite(price) || price < 0) {
            showPricingError();
            return false;
        }
    }
    currentPlans = plans;
    services.forEach(function(service) {
        const plan = plans[service];
        byId(service + "-name")
            .textContent = plan.name;
        byId(service + "-price")
            .textContent = displayPrice(plan.price);
        byId(service + "-description")
            .textContent = plan.description;
    });
    const bundlePrice =
        Number(plans.waiter.price) +
        Number(plans.callcenter.price);
    byId("bundle-price").textContent =
        displayPrice(bundlePrice);
    serviceSelect.options[1].textContent =
        plans.waiter.name + " — " +
        displayPrice(plans.waiter.price) + "/month";
    serviceSelect.options[2].textContent =
        plans.callcenter.name + " — " +
        displayPrice(plans.callcenter.price) + "/month";
    serviceSelect.options[3].textContent =
        "Both AI agents — " +
        displayPrice(bundlePrice) + "/month";
    pricingError.hidden = true;
    setPricingButtons(false);
    updateSelectedPlan();
    return true;
}

function selectService(service) {
    const user = getCurrentUser();
    if (!user) {
        location.href = "login.html?service=" + service;
        return;
    }
    if (user.role !== "business") {
        alert("Please sign in with a business account.");
        return;
    }
    openCheckout(service);
}

function validPhone(phone) {
    let digits = 0;
    const allowed = "+0123456789 ().-";
    for (let i = 0; i < phone.length; i++) {
        const character = phone[i];
        if (!allowed.includes(character)) {
            return false;
        }
        if ("0123456789".includes(character)) {
            digits++;
        }
        if (character === "+" && i !== 0) {
            return false;
        }
    }
    return digits >= 7 && digits <= 15;
}

function submitInquiry(event) {
    event.preventDefault();
    const fields = contactForm.elements;
    const name = fields["name"].value.trim();
    const restaurant = fields["restaurant"].value.trim();
    const email = fields["email"].value.trim().toLowerCase();
    const phone = fields["phone"].value.trim();
    const service = fields["service"].value;
    const message = fields["message"].value.trim();
    if (!name || !restaurant || !email || !phone || !service) {
        showStatus("Please complete all required fields.", true);
        return;
    }
    if (!validPhone(phone)) {
        showStatus("Please enter a valid phone number.", true);
        return;
    }
    if (!fields["consent"].checked) {
        showStatus("Please confirm your consent.", true);
        return;
    }
    try {
        loadPlans();
        const plan = getSelectedPlan(service);
        if (!plan) {
            showStatus("The selected plan is unavailable.", true);
            return;
        }
        const inquiries = getInquiries();
        const inquiry = {
            id: Date.now() + "-" + Math.random().toString(36).slice(2),
            name: name,
            restaurant: restaurant,
            email: email,
            phone: phone,
            service: service,
            serviceName: plan.name,
            quotedPrice: plan.price,
            message: message,
            status: "New",
            createdAt: new Date().toISOString()
        };
        inquiries.push(inquiry);
        saveInquiries(inquiries);
        contactForm.reset();
        selectedPlan.hidden = true;
        showStatus(
            "Thank you, " + name +
            "! Your inquiry has been saved successfully in this browser.",
            false
        );
    } catch (error) {
        showStatus(
            "Unable to save your inquiry. Please try again.",
            true
        );
    }
}

function fillBusinessInformation() {
    const user = getCurrentUser();
    if (!user || user.role !== "business") {
        return;
    }
    contactForm.elements["restaurant"].value = user.name;
    contactForm.elements["email"].value = user.email;
}

function setupPricingEvents() {
    document.querySelectorAll("[data-service]")
        .forEach(function(button) {
            button.addEventListener("click", function() {
                selectService(button.dataset.service);
            });
        });
    serviceSelect.addEventListener("change", function() {
        updateSelectedPlan();
        contactStatus.hidden = true;
    });
    contactForm.addEventListener("submit", submitInquiry);
    setupFAQAccordion(".pc-faq-list details");
    window.addEventListener("storage", function(event) {
        if (event.key === "plans" || event.key === null) {
            loadPlans();
        }
        if (["accounts", "subscriptions", "plans"].includes(event.key) || event.key === null) {
            showAccountStatus();
        }
    });
    window.addEventListener("pageshow", function(event) {
        if (event.persisted) {
            loadPlans();
        }
    });
}

let checkoutServices = [];
let checkoutPrices = {};

function addCheckoutLine(container, label, value) {
    const row = createNode("div", "", "checkout-line");
    row.appendChild(createNode("span", label));
    row.appendChild(createNode("strong", value));
    container.appendChild(row);
}

function hasExistingSubscription(accountId, service) {
    return getSubscriptions().find(function(sub) {
        return sameId(sub.accountId, accountId) &&
            sub.service === service &&
            (!sub.paid || daysLeft(sub) >= 0);
    });
}

function openCheckout(service) {
    const user = getCurrentUser();
    if (!user || user.role !== "business") {
        return;
    }
    const plans = getPlans();
    let requested = [];
    if (service === "both") {
        requested = ["waiter", "callcenter"];
    } else if (service === "waiter" || service === "callcenter") {
        requested = [service];
    } else {
        return;
    }
    checkoutServices = requested.filter(function(item) {
        return !hasExistingSubscription(user.id, item);
    });
    const section = byId("checkout");
    const items = byId("checkout-items");
    const status = byId("checkout-status");
    const button = byId("checkout-submit");
    byId("checkout-form").reset();
    updatePaymentMethod();
    byId("checkout-form").hidden = false;
    byId("payment-receipt").hidden = true;
    byId("checkout-business").textContent =
        user.name + " · " + user.email;
    items.innerHTML = "";
    status.textContent = "";
    checkoutPrices = {};
    let total = 0;
    checkoutServices.forEach(function(item) {
        const plan = plans[item];
        checkoutPrices[item] = Number(plan.price);
        total += checkoutPrices[item];
        addCheckoutLine(
            items,
            plan.name,
            "$" + Number(plan.price).toFixed(2)
        );
    });
    byId("checkout-total").textContent =
        "$" + total.toFixed(2);
    button.disabled = checkoutServices.length === 0;
    if (checkoutServices.length === 0) {
        status.textContent =
            "You already have an active or pending subscription.";
    } else if (checkoutServices.length < requested.length) {
        status.textContent =
            "Existing subscriptions have been excluded.";
    }
    if (!section.open) {
        section.showModal();
    }
}

function updatePaymentMethod() {
    const form = byId("checkout-form");
    const method = form.elements["payment"].value;
    const card = method === "card";
    byId("payment-details").hidden = !card;
    byId("cash-details").hidden = card;
    byId("demo-card-number").disabled = !card;
    if (!card) {
        byId("demo-card-number").value = "";
    }
    byId("checkout-submit").textContent =
        card ? "Simulate Payment" : "Confirm Subscription Request";
    byId("checkout-status").textContent = "";
}

function submitCheckout(event) {
    event.preventDefault();
    const user = getCurrentUser();
    const status = byId("checkout-status");
    if (!user || user.role !== "business") {
        location.href = "login.html";
        return;
    }
    if (checkoutServices.length === 0) {
        return;
    }
    const plans = getPlans();
    const priceChanged = checkoutServices.find(function(service) {
        return !plans[service] || Number(plans[service].price) !== checkoutPrices[service];
    });
    if (priceChanged) {
        if (!loadPlans()) {
            status.textContent = "Pricing is unavailable. Please try again later.";
            return;
        }
        const method = event.currentTarget.elements["payment"].value;
        openCheckout(checkoutServices.length === 2 ? "both" : checkoutServices[0]);
        byId("checkout-form").elements["payment"].value = method;
        updatePaymentMethod();
        status.textContent = "The price has changed. Review the updated total and submit again.";
        return;
    }
    const method = event.currentTarget.elements["payment"].value;
    if (method === "card") {
        const input = byId("demo-card-number");
        const number = input.value.split(" ").join("");
        input.value = "";
        if (number === "4000000000000002") {
            status.textContent = "Demo payment declined. Please try again.";
            return;
        }
        if (number !== "4242424242424242") {
            status.textContent = "Enter the accepted test card number. Never use a real card.";
            return;
        }
    }
    for (let i = 0; i < checkoutServices.length; i++) {
        if (hasExistingSubscription(user.id, checkoutServices[i])) {
            status.textContent =
                "A subscription already exists. Please reload.";
            return;
        }
    }
    const subscriptions = getSubscriptions();
    const transactionId = "SFR-" + Date.now();
    let total = 0;
    checkoutServices.forEach(function(service, index) {
        const price = checkoutPrices[service];
        subscriptions.push({
            id: transactionId + "-" + index,
            transactionId: transactionId,
            accountId: user.id,
            service: service,
            price: price,
            method: method,
            paid: false,
            start: daysFromNow(0),
            end: daysFromNow(30),
            createdAt: new Date().toISOString()
        });
        total += price;
    });
    saveSubscriptions(subscriptions);
    syncServices();
    showPaymentReceipt(transactionId, total, method);
    showAccountStatus();
    checkoutServices = [];
}

function showPaymentReceipt(transactionId, total, method) {
    const receipt = byId("payment-receipt");
    const details = byId("receipt-details");
    byId("checkout-form").hidden = true;
    byId("receipt-title").textContent =
        method === "card" ? "Demo payment submitted for approval" : "Subscription request received";
    details.innerHTML = "";
    addCheckoutLine(details, "Transaction ID", transactionId);
    checkoutServices.forEach(function(service) {
        addCheckoutLine(
            details,
            getPlans()[service].name,
            money(checkoutPrices[service])
        );
    });
    addCheckoutLine(details, "Total", "$" + total.toFixed(2));
    addCheckoutLine(
        details,
        "Payment method",
        method === "card" ? "Demo Card" : "Cash"
    );
    addCheckoutLine(
        details,
        "Status",
        "Pending admin approval"
    );
    addCheckoutLine(details, "Date", daysFromNow(0));
    addCheckoutLine(
        details,
        "Expiration",
        "After payment confirmation"
    );
    const link = byId("receipt-link");
    const user = getCurrentUser();
    const active = user && hasActiveSubscription(user.id);
    link.href = active ? "business-dashboard.html" : "pricing-contact.html#account-status";
    link.textContent = active ? "Go to Dashboard" : "View subscription status";
    receipt.hidden = false;
}


function setupCheckout() {
    const form = byId("checkout-form");
    form.addEventListener("submit", submitCheckout);
    const checkout = byId("checkout");
    byId("close-checkout").addEventListener("click", function() {
        checkout.close();
    });
    checkout.addEventListener("close", function() {
        byId("demo-card-number").value = "";
        checkoutServices = [];
        checkoutPrices = {};
        const url = new URL(location.href);
        if (url.searchParams.has("service") || url.hash === "#checkout") {
            url.searchParams.delete("service");
            if (url.hash === "#checkout") {
                url.hash = "";
            }
            history.replaceState(null, "", url.href);
        }
    });
    byId("receipt-link").addEventListener("click", function() {
        checkout.close();
    });
    form.querySelectorAll('input[name="payment"]').forEach(function(input) {
        input.addEventListener("change", updatePaymentMethod);
    });
    sessionStorage.removeItem("checkoutService");
    showAccountStatus();
    byId("refresh-account-status").addEventListener("click", function() {
        location.reload();
    });
    const service = new URLSearchParams(location.search).get("service");
    const user = getCurrentUser();
    if (user && user.role === "business" && ["waiter", "callcenter", "both"].includes(service)) {
        openCheckout(service);
    }
}

function showAccountStatus() {
    const section = byId("account-status");
    const user = getCurrentUser();
    section.hidden = !user || user.role !== "business";
    if (section.hidden) return;
    const subscriptions = getSubscriptions().filter(function(sub) {
        return sameId(sub.accountId, user.id);
    });
    const active = hasActiveSubscription(user.id);
    const pending = subscriptions.filter(function(sub) {
        return !sub.paid;
    });
    const expired = subscriptions.filter(function(sub) {
        return sub.paid && daysLeft(sub) < 0 && !hasExistingSubscription(user.id, sub.service);
    });
    let title = "Choose your subscription";
    let message = "Your dashboard is locked. Select a plan and submit payment for admin approval.";
    if (active) {
        title = "Your subscriptions";
        message = "Your approved services are available in your dashboard.";
    } else if (pending.length) {
        title = "Awaiting admin approval";
        message = "Your dashboard is locked until the administrator approves payment.";
    } else if (expired.length) {
        title = "Your subscription has expired";
        message = "Your dashboard is locked. Renew your subscription and wait for payment approval to regain access.";
    }
    byId("account-status-title").textContent = title;
    byId("account-status-message").textContent = message;
    const list = byId("account-pending-list");
    list.innerHTML = "";
    const plans = getPlans();
    pending.forEach(function(sub) {
        list.appendChild(createNode("li", plans[sub.service].name + " · " + money(sub.price) + " · Pending approval"));
    });
    const expiredServices = [];
    expired.forEach(function(sub) {
        if (!expiredServices.includes(sub.service)) {
            expiredServices.push(sub.service);
            const item = createNode("li", plans[sub.service].name + " · Expired ");
            const button = createNode("button", "Renew subscription", "pc-btn");
            button.type = "button";
            button.addEventListener("click", function() {
                selectService(sub.service);
            });
            item.appendChild(button);
            list.appendChild(item);
        }
    });
    byId("account-dashboard-link").hidden = !active;
}


async function startPricing() {
    setPricingButtons(true);
    submitButton.disabled = true;
    try {
        await initializeData();
        if (!loadPlans()) {
            return;
        }
        fillBusinessInformation();
        setupPricingEvents();
        setupCheckout();
        submitButton.disabled = false;
    } catch (error) {
        console.error(error);
        showPricingError();
        showStatus(
            "Unable to load pricing data. Please reload the page.",
            true
        );
    }
}

startPricing();
