(() => {

    "use strict";

    // =========================================
    // 1. CONFIGURATION
    // =========================================

    const $ = id => document.getElementById(id);

    const INQUIRIES_KEY = "sofraInquiries";

    const contactForm = $("contact-form");

    const serviceSelect = $("contact-service");

    const selectedPlan = $("selected-plan");

    let currentPlans = null;


    // =========================================
    // 2. FORMAT PRICES
    // =========================================

    function formatPrice(value) {

        return new Intl.NumberFormat("en-US", {

            style: "currency",

            currency: "USD",

            minimumFractionDigits: 0,

            maximumFractionDigits: 2

        }).format(Number(value));

    }


    // =========================================
    // 3. LOAD PLANS FROM DATA.JS
    // =========================================

    function loadPlans() {

        try {

            const plans = getPlans();

            if (!plans || !plans.waiter || !plans.callcenter) {

                throw new Error("Pricing plans are missing.");

            }

            const waiterPrice = Number(plans.waiter.price);

            const callcenterPrice = Number(plans.callcenter.price);

            if (

                !Number.isFinite(waiterPrice) ||

                !Number.isFinite(callcenterPrice) ||

                waiterPrice < 0 ||

                callcenterPrice < 0

            ) {

                throw new Error("Invalid plan prices.");

            }


            currentPlans = plans;


            // AI Waiter

            $("waiter-name").textContent =
                plans.waiter.name;

            $("waiter-price").textContent =
                formatPrice(waiterPrice);

            $("waiter-description").textContent =
                plans.waiter.description;


            // AI Call Center

            $("callcenter-name").textContent =
                plans.callcenter.name;

            $("callcenter-price").textContent =
                formatPrice(callcenterPrice);

            $("callcenter-description").textContent =
                plans.callcenter.description;


            // Combined price

            $("bundle-price").textContent =

                formatPrice(waiterPrice + callcenterPrice);


            // Update contact form options

            serviceSelect.options[1].textContent =

                plans.waiter.name + " — " +

                formatPrice(waiterPrice) + "/month";


            serviceSelect.options[2].textContent =

                plans.callcenter.name + " — " +

                formatPrice(callcenterPrice) + "/month";


            serviceSelect.options[3].textContent =

                "Both AI agents — " +

                formatPrice(waiterPrice + callcenterPrice) +

                "/month";


            $("pricing-error").hidden = true;

            document.querySelectorAll("[data-service]")
                .forEach(button => {

                    button.disabled = false;

                });

            updateSelectedPlan();

        }

        catch (error) {

            console.error("Pricing error:", error);

            currentPlans = null;

            $("waiter-price").textContent = "—";

            $("callcenter-price").textContent = "—";

            $("bundle-price").textContent = "—";

            $("pricing-error").textContent =

                "Pricing is temporarily unavailable. " +

                "Please contact the administrator.";

            $("pricing-error").hidden = false;

            document.querySelectorAll("[data-service]")
                .forEach(button => {

                    button.disabled = true;

                });

            selectedPlan.hidden = true;

        }

    }


    // =========================================
    // 4. GET SELECTED PLAN DETAILS
    // =========================================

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

                price:

                    Number(currentPlans.waiter.price) +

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


    // =========================================
    // 5. DISPLAY SELECTED PLAN
    // =========================================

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


    // =========================================
    // 6. PRICING BUTTONS
    // =========================================

    document.querySelectorAll("[data-service]")
        .forEach(button => {

            button.addEventListener("click", () => {

                serviceSelect.value = button.dataset.service;

                updateSelectedPlan();

                $("contact-status").hidden = true;

                $("contact").scrollIntoView({

                    behavior: "smooth"

                });

                contactForm.elements["name"].focus({

                    preventScroll: true

                });

            });

        });


    serviceSelect.addEventListener(

        "change",

        updateSelectedPlan

    );


    // =========================================
    // 7. LOCAL STORAGE — CONTACT INQUIRIES
    // =========================================

    function getInquiries() {

        const stored = localStorage.getItem(INQUIRIES_KEY);

        if (!stored) {

            return [];

        }

        const inquiries = JSON.parse(stored);

        if (!Array.isArray(inquiries)) {

            throw new Error("Invalid inquiry data.");

        }

        return inquiries;

    }


    function saveInquiries(inquiries) {

        localStorage.setItem(

            INQUIRIES_KEY,

            JSON.stringify(inquiries)

        );

    }


    // =========================================
    // 8. CONTACT FORM STATUS
    // =========================================

    function showStatus(message, error = false) {

        const status = $("contact-status");

        status.textContent = message;

        status.className = error ? "error" : "";

        status.hidden = false;

    }


    // =========================================
    // 9. CONTACT FORM SUBMISSION
    // =========================================

    contactForm.addEventListener("submit", event => {

        event.preventDefault();

        const fields = contactForm.elements;


        const name = fields["name"].value.trim();

        const restaurant = fields["restaurant"].value.trim();

        const email = fields["email"].value.trim().toLowerCase();

        const phone = fields["phone"].value.trim();

        const service = fields["service"].value;

        const message = fields["message"].value.trim();


        // Validate contact details

        if (!name || !restaurant || !email || !phone || !service) {

            showStatus(

                "Please complete all required fields.",

                true

            );

            return;

        }


        const phoneDigits = phone.replace(/\D/g, "");

        if (

            !/^[+\d\s().-]+$/.test(phone) ||

            phoneDigits.length < 7 ||

            phoneDigits.length > 15

        ) {

            showStatus(

                "Please enter a valid phone number.",

                true

            );

            return;

        }


        if (!fields["consent"].checked) {

            showStatus(

                "Please confirm your consent.",

                true

            );

            return;

        }


        // Refresh prices before saving

        loadPlans();

        const plan = getSelectedPlan(service);

        if (!plan) {

            showStatus(

                "The selected plan is unavailable.",

                true

            );

            return;

        }


        try {

            const inquiries = getInquiries();


            const inquiry = {

                id: typeof crypto.randomUUID === "function"

                    ? crypto.randomUUID()

                    : Date.now() + "-" + Math.random().toString(36).slice(2),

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

                "Thank you, " + name + "! " +

                "Your inquiry has been saved successfully " +

                "in this browser for the Sofra project demo."

            );

        }

        catch (error) {

            console.error("Contact form error:", error);

            showStatus(

                "Unable to save your inquiry. Please try again.",

                true

            );

        }

    });


    // =========================================
    // 10. FAQ ACCORDION
    // =========================================

    const faqItems = document.querySelectorAll(

        ".pc-faq-list details"

    );


    faqItems.forEach(item => {

        item.addEventListener("toggle", () => {

            if (!item.open) return;

            faqItems.forEach(other => {

                if (other !== item) {

                    other.open = false;

                }

            });

        });

    });


    // =========================================
    // 11. LIVE PRICING UPDATES
    // =========================================

    window.addEventListener("storage", event => {

        if (event.key === "plans" || event.key === null) {

            loadPlans();

        }

    });


    window.addEventListener("pageshow", loadPlans);


    // =========================================
    // 12. INITIALIZE PAGE
    // =========================================

    loadPlans();


})();