
const contactForm = document.getElementById("contact-form");
const serviceSelect = document.getElementById("contact-service");
const selectedPlan = document.getElementById("selected-plan");
const contactStatus = document.getElementById("contact-status");
const pricingError = document.getElementById("pricing-error");
const submitButton = contactForm.querySelector('button[type="submit"]');

let currentPlans = null;

function formatPrice(value) {
    const price = Number(value);

    if (Number.isInteger(price)) {
        return "$" + price;
    }

    return "$" + price.toFixed(2);
}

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
        formatPrice(plan.price) + " / month";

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

    document.getElementById("waiter-price").textContent = "—";
    document.getElementById("callcenter-price").textContent = "—";
    document.getElementById("bundle-price").textContent = "—";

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

        document.getElementById(service + "-name")
            .textContent = plan.name;

        document.getElementById(service + "-price")
            .textContent = formatPrice(plan.price);

        document.getElementById(service + "-description")
            .textContent = plan.description;
    });

    const bundlePrice =
        Number(plans.waiter.price) +
        Number(plans.callcenter.price);

    document.getElementById("bundle-price").textContent =
        formatPrice(bundlePrice);

    serviceSelect.options[1].textContent =
        plans.waiter.name + " — " +
        formatPrice(plans.waiter.price) + "/month";

    serviceSelect.options[2].textContent =
        plans.callcenter.name + " — " +
        formatPrice(plans.callcenter.price) + "/month";

    serviceSelect.options[3].textContent =
        "Both AI agents — " +
        formatPrice(bundlePrice) + "/month";

    pricingError.hidden = true;

    setPricingButtons(false);

    updateSelectedPlan();

    return true;
}


function selectService(service) {
    const user = getCurrentUser();

    if (!user) {
        sessionStorage.setItem("checkoutService", service);
        location.href = "login.html";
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

    const faqItems = document.querySelectorAll(
        ".pc-faq-list details"
    );

    faqItems.forEach(function(item) {
        item.addEventListener("toggle", function() {
            if (!item.open) {
                return;
            }

            faqItems.forEach(function(other) {
                if (other !== item) {
                    other.open = false;
                }
            });
        });
    });

    window.addEventListener("storage", function(event) {
        if (event.key === "plans" || event.key === null) {
            loadPlans();
        }
    });

    window.addEventListener("pageshow", function(event) {
        if (event.persisted) {
            loadPlans();
        }
    });
}

let checkoutServices = [];

function addCheckoutLine(container, label, value) {
    const row = document.createElement("div");
    row.className = "checkout-line";

    const name = document.createElement("span");
    name.textContent = label;

    const amount = document.createElement("strong");
    amount.textContent = value;

    row.appendChild(name);
    row.appendChild(amount);
    container.appendChild(row);
}

function hasExistingSubscription(accountId, service) {
    return getSubscriptions().find(function(sub) {
        return String(sub.accountId) === String(accountId) &&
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

    const section = document.getElementById("checkout");
    const items = document.getElementById("checkout-items");
    const status = document.getElementById("checkout-status");
    const button = document.getElementById("checkout-submit");

    section.hidden = false;

    document.getElementById("checkout-form").hidden = false;
    document.getElementById("payment-receipt").hidden = true;

    document.getElementById("checkout-business").textContent =
        user.name + " · " + user.email;

    items.innerHTML = "";
    status.textContent = "";

    let total = 0;

    checkoutServices.forEach(function(item) {
        const plan = plans[item];

        total += Number(plan.price);

        addCheckoutLine(
            items,
            plan.name,
            "$" + Number(plan.price).toFixed(2)
        );
    });

    document.getElementById("checkout-total").textContent =
        "$" + total.toFixed(2);

    button.disabled = checkoutServices.length === 0;

    if (checkoutServices.length === 0) {
        status.textContent =
            "You already have an active or pending subscription.";
    } else if (checkoutServices.length < requested.length) {
        status.textContent =
            "Existing subscriptions have been excluded.";
    }

    section.scrollIntoView({
        behavior: "smooth"
    });
}

function updatePaymentMethod() {
    const form = document.getElementById("checkout-form");
    const method = form.elements["payment"].value;
    const card = method === "card";

    document.getElementById("payment-details").hidden = !card;
    document.getElementById("cash-details").hidden = card;

    document.getElementById("checkout-submit").textContent =
        card ? "Simulate Payment" : "Confirm Subscription Request";

    document.getElementById("checkout-status").textContent = "";
}

function submitCheckout(event) {
    event.preventDefault();

    const user = getCurrentUser();
    const status = document.getElementById("checkout-status");

    if (!user || user.role !== "business") {
        location.href = "login.html";
        return;
    }

    if (checkoutServices.length === 0) {
        return;
    }

    const method = event.currentTarget.elements["payment"].value;

    if (method === "card" &&
        document.getElementById("demo-result").value === "failed") {
        status.textContent =
            "Payment declined. Please try again.";
        return;
    }

    for (let i = 0; i < checkoutServices.length; i++) {
        if (hasExistingSubscription(user.id, checkoutServices[i])) {
            status.textContent =
                "A subscription already exists. Please reload.";
            return;
        }
    }

    const plans = getPlans();
    const subscriptions = getSubscriptions();
    const transactionId = "SFR-" + Date.now();
    const paid = method === "card";

    let total = 0;

    checkoutServices.forEach(function(service, index) {
        const price = Number(plans[service].price);

        subscriptions.push({
            id: transactionId + "-" + index,
            transactionId: transactionId,
            accountId: user.id,
            service: service,
            price: price,
            method: method,
            paid: paid,
            start: daysFromNow(0),
            end: daysFromNow(30),
            createdAt: new Date().toISOString()
        });

        total += price;
    });

    saveSubscriptions(subscriptions);
    syncServices();

    showPaymentReceipt(transactionId, total, method, paid);

    checkoutServices = [];
}

function showPaymentReceipt(transactionId, total, method, paid) {
    const receipt = document.getElementById("payment-receipt");
    const details = document.getElementById("receipt-details");

    document.getElementById("checkout-form").hidden = true;

    document.getElementById("receipt-title").textContent =
        paid ? "Demo Payment Successful!" : "Subscription Request Received!";

    details.innerHTML = "";

    addCheckoutLine(details, "Transaction ID", transactionId);

    checkoutServices.forEach(function(service) {
        addCheckoutLine(
            details,
            getPlans()[service].name,
            "$" + Number(getPlans()[service].price).toFixed(2)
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
        paid ? "Paid - Demo" : "Pending payment"
    );

    addCheckoutLine(details, "Date", daysFromNow(0));

    addCheckoutLine(
        details,
        "Expiration",
        paid ? daysFromNow(30) : "After payment confirmation"
    );

    receipt.hidden = false;
}

function setupCheckout() {
    const form = document.getElementById("checkout-form");

    form.addEventListener("submit", submitCheckout);

    form.querySelectorAll('input[name="payment"]')
        .forEach(function(input) {
            input.addEventListener("change", updatePaymentMethod);
        });

    const params = new URLSearchParams(location.search);

    const requested = params.get("service");

    const pending = sessionStorage.getItem("checkoutService");

    const service = requested || pending;

    const user = getCurrentUser();

    if (service === "waiter" ||
        service === "callcenter" ||
        service === "both") {

        if (!user) {
            sessionStorage.setItem("checkoutService", service);
            location.href = "login.html";
            return;
        }

        if (user.role === "business") {
            sessionStorage.removeItem("checkoutService");
            openCheckout(service);
        }
    }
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
