function loadServicePlans() {
    const plans = getPlans();
    const services = ["waiter", "callcenter"];
    services.forEach(function(service) {
        const plan = plans[service];
        if (!plan) {
            return;
        }
        const price = Number(plan.price);
        if (Number.isFinite(price) && price >= 0) {
            byId(service + "-price")
                .textContent = displayPrice(price);
            byId("compare-" + service + "-price")
                .textContent = displayPrice(price) + " / month";
        }
        if (plan.description) {
            byId(service + "-description")
                .textContent = plan.description;
        }
    });
    if (plans.waiter && plans.callcenter) {
        byId("faq-price").textContent =
            "AI Waiter is available for " +
            displayPrice(plans.waiter.price) +
            " per month, while AI Call Center is available for " +
            displayPrice(plans.callcenter.price) +
            " per month. Visit our Pricing & Contact page for more details.";
    }
}

function createServiceWaveform() {
    const waveform = byId("service-waveform");
    const heights = [
        12, 24, 17, 35, 26, 42,
        20, 32, 45, 18, 37, 28,
        40, 15, 30, 22, 35, 12
    ];
    waveform.innerHTML = "";
    heights.forEach(function(height, index) {
        const bar = document.createElement("i");
        bar.style.setProperty(
            "--wave-height",
            height + "px"
        );
        bar.style.animationDelay = index * 0.07 + "s";
        waveform.appendChild(bar);
    });
}

async function startServices() {
    createServiceWaveform();
    setupFAQAccordion(".sv-faq-list details");
    try {
        await initializeData();
        loadServicePlans();
        window.addEventListener("storage", function(event) {
            if (event.key === "plans" || event.key === null) {
                loadServicePlans();
            }
        });
        window.addEventListener("pageshow", function(event) {
            if (event.persisted) {
                loadServicePlans();
            }
        });
    } catch (error) {
        byId("faq-price").textContent =
            "Pricing is currently unavailable. Please reload the page.";
    }
}

startServices();
