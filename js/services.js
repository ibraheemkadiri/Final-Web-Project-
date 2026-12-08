
function servicePrice(value) {
    const price = Number(value);

    if (Number.isInteger(price)) {
        return "$" + price;
    }

    return "$" + price.toFixed(2);
}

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
            document.getElementById(service + "-price")
                .textContent = servicePrice(price);

            document.getElementById("compare-" + service + "-price")
                .textContent = servicePrice(price) + " / month";
        }

        if (plan.description) {
            document.getElementById(service + "-description")
                .textContent = plan.description;
        }
    });

    if (plans.waiter && plans.callcenter) {
        document.getElementById("faq-price").textContent =
            "AI Waiter is available for " +
            servicePrice(plans.waiter.price) +
            " per month, while AI Call Center is available for " +
            servicePrice(plans.callcenter.price) +
            " per month. Visit our Pricing & Contact page for more details.";
    }
}

function createServiceWaveform() {
    const waveform = document.getElementById("service-waveform");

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

function setupServiceFAQs() {
    const questions = document.querySelectorAll(
        ".sv-faq-list details"
    );

    questions.forEach(function(question) {
        question.addEventListener("toggle", function() {
            if (!question.open) {
                return;
            }

            questions.forEach(function(other) {
                if (other !== question) {
                    other.open = false;
                }
            });
        });
    });
}

function setupServiceLinks() {
    const links = document.querySelectorAll('a[href^="#"]');

    links.forEach(function(link) {
        link.addEventListener("click", function(event) {
            const id = link.getAttribute("href").slice(1);
            const target = document.getElementById(id);

            if (target) {
                event.preventDefault();

                target.scrollIntoView({
                    behavior: window.matchMedia(
                        "(prefers-reduced-motion: reduce)"
                    ).matches ? "auto" : "smooth"
                });
            }
        });
    });
}

async function startServices() {
    createServiceWaveform();
    setupServiceFAQs();
    setupServiceLinks();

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
        document.getElementById("faq-price").textContent =
            "Pricing is currently unavailable. Please reload the page.";
    }
}

startServices();
