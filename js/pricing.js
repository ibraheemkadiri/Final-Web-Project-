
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
    serviceSelect.value = service;

    updateSelectedPlan();

    contactStatus.hidden = true;

    document.getElementById("contact").scrollIntoView({
        behavior: "smooth"
    });

    contactForm.elements["name"].focus({
        preventScroll: true
    });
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

async function startPricing() {
    setPricingButtons(true);
    submitButton.disabled = true;

    try {
        await initializeData();

        loadPlans();
        fillBusinessInformation();
        setupPricingEvents();

        submitButton.disabled = false;

    } catch (error) {
        showPricingError();

        showStatus(
            "Unable to load pricing data. Please reload the page.",
            true
        );
    }
}

startPricing();
