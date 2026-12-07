
(() => {

    "use strict";

    const $ = id => document.getElementById(id);

    const money = value => "$" + Number(value).toFixed(2);

    // ========================================
    // 1. SWITCH BETWEEN AI AGENTS
    // ========================================

    document.querySelectorAll(".dm-tab").forEach(tab => {

        tab.addEventListener("click", () => {

            document.querySelectorAll(".dm-tab").forEach(item => {
                item.classList.remove("active");
                item.setAttribute("aria-pressed", "false");
            });

            tab.classList.add("active");
            tab.setAttribute("aria-pressed", "true");

            $("demo-waiter").hidden =
                tab.dataset.target !== "waiter";

            $("demo-callcenter").hidden =
                tab.dataset.target !== "callcenter";

            if (tab.dataset.target === "waiter" && callRunning) {
                pauseCall();
            }

        });

    });


    // ========================================
    // 2. RESTAURANT MENU
    // ========================================

    const menu = [

        {
            id: 1,
            name: "Chicken Burger",
            category: "Burgers",
            price: 6,
            icon: "🍔",
            options: [
                { name: "No mayonnaise", price: 0 },
                { name: "No onions", price: 0 },
                { name: "Extra cheese", price: 1 }
            ]
        },

        {
            id: 2,
            name: "Classic Beef Burger",
            category: "Burgers",
            price: 8,
            icon: "🍔",
            options: [
                { name: "No onions", price: 0 },
                { name: "Extra cheese", price: 1 }
            ]
        },

        {
            id: 3,
            name: "Margherita Pizza",
            category: "Pizza",
            price: 9,
            icon: "🍕",
            options: [
                { name: "Extra cheese", price: 1 },
                { name: "Extra olives", price: 0.5 }
            ]
        },

        {
            id: 4,
            name: "Pepperoni Pizza",
            category: "Pizza",
            price: 11,
            icon: "🍕",
            options: [
                { name: "Extra cheese", price: 1 },
                { name: "Extra pepperoni", price: 2 }
            ]
        },

        {
            id: 5,
            name: "French Fries",
            category: "Sides",
            price: 2.5,
            icon: "🍟",
            options: [
                { name: "Extra ketchup", price: 0 }
            ]
        },

        {
            id: 6,
            name: "Mozzarella Sticks",
            category: "Sides",
            price: 4.5,
            icon: "🧀",
            options: []
        },

        {
            id: 7,
            name: "Lemonade",
            category: "Drinks",
            price: 2,
            icon: "🍋",
            options: [
                { name: "No ice", price: 0 }
            ]
        },

        {
            id: 8,
            name: "Soft Drink",
            category: "Drinks",
            price: 1.5,
            icon: "🥤",
            options: [
                { name: "No ice", price: 0 }
            ]
        }

    ];

    const categories = [
        "All",
        "Burgers",
        "Pizza",
        "Sides",
        "Drinks"
    ];

    let currentCategory = "All";
    let selectedItem = null;
    let cart = [];
    let orderConfirmed = false;
    let orderTimers = [];


    // ========================================
    // 3. DISPLAY MENU CATEGORIES
    // ========================================

    function renderCategories() {

        const container = $("menu-categories");

        container.innerHTML = "";

        categories.forEach(category => {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "dm-category";

            if (category === currentCategory) {
                button.classList.add("active");
            }

            button.textContent = category;

            button.addEventListener("click", () => {

                currentCategory = category;
                selectedItem = null;

                $("customization").hidden = true;

                renderCategories();
                renderMenu();

            });

            container.appendChild(button);

        });

    }


    // ========================================
    // 4. DISPLAY FOOD ITEMS
    // ========================================

    function renderMenu() {

        const container = $("menu-items");

        container.innerHTML = "";

        const filtered = menu.filter(item =>
            currentCategory === "All" ||
            item.category === currentCategory
        );

        filtered.forEach(item => {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "dm-food";
            button.disabled = orderConfirmed;

            if (selectedItem && selectedItem.id === item.id) {
                button.classList.add("selected");
            }

            button.innerHTML = `
                <span class="dm-food-icon">${item.icon}</span>
                <strong>${item.name}</strong>
                <small>${money(item.price)}</small>
            `;

            button.addEventListener("click", () => {
                selectItem(item);
            });

            container.appendChild(button);

        });

    }


    // ========================================
    // 5. CUSTOMIZE FOOD
    // ========================================

    function selectItem(item) {

        if (orderConfirmed) return;

        selectedItem = item;

        renderMenu();

        $("customization").hidden = false;

        $("custom-title").textContent =
            "Customize: " + item.name;

        const options = $("custom-options");

        options.innerHTML = "";

        if (item.options.length === 0) {

            options.textContent =
                "No additional customization available.";

        }

        item.options.forEach((option, index) => {

            const label = document.createElement("label");

            const checkbox = document.createElement("input");

            checkbox.type = "checkbox";
            checkbox.value = index;

            const text = document.createTextNode(
                option.name +
                (option.price > 0
                    ? " (+" + money(option.price) + ")"
                    : "")
            );

            label.appendChild(checkbox);
            label.appendChild(text);

            options.appendChild(label);

        });

    }


    // ========================================
    // 6. ADD ITEM TO CART
    // ========================================

    function addToCart(item, options = []) {

        if (orderConfirmed) return;

        const sortedOptions = [...options].sort(
            (a, b) => a.name.localeCompare(b.name)
        );

        const key = item.id + "-" +
            sortedOptions.map(option => option.name).join("|");

        const extraPrice = sortedOptions.reduce(
            (sum, option) => sum + option.price, 0
        );

        const existing = cart.find(row => row.key === key);

        if (existing) {

            existing.quantity++;

        } else {

            cart.push({
                key: key,
                name: item.name,
                price: item.price + extraPrice,
                options: sortedOptions.map(option => option.name),
                quantity: 1
            });

        }

        renderCart();

        addMessage(
            "Added " + item.name + " to your order. " +
            "Your total is now " + money(getTotal()) + ".",
            "ai"
        );

    }


    $("add-custom-item").addEventListener("click", () => {

        if (!selectedItem || orderConfirmed) return;

        const checked = document.querySelectorAll(
            "#custom-options input:checked"
        );

        const options = Array.from(checked).map(input =>
            selectedItem.options[Number(input.value)]
        );

        addToCart(selectedItem, options);

        selectedItem = null;

        $("customization").hidden = true;

        renderMenu();

    });


    // ========================================
    // 7. CART TOTAL
    // ========================================

    function getTotal() {

        return cart.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

    }


    // ========================================
    // 8. DISPLAY CART
    // ========================================

    function renderCart() {

        const container = $("cart-items");

        container.innerHTML = "";

        if (cart.length === 0) {

            container.innerHTML =
                '<p class="dm-empty">Your order is empty.<br>' +
                'Choose an item from the menu.</p>';

        }

        cart.forEach(item => {

            const row = document.createElement("div");

            row.className = "dm-cart-row";

            const top = document.createElement("div");

            top.className = "dm-cart-top";

            const name = document.createElement("strong");
            name.textContent = item.name;

            const price = document.createElement("strong");
            price.textContent = money(item.price * item.quantity);

            top.append(name, price);

            row.appendChild(top);

            if (item.options.length) {

                const details = document.createElement("small");

                details.textContent = item.options.join(", ");

                row.appendChild(details);

            }

            const controls = document.createElement("div");

            controls.className = "dm-quantity";

            const minus = document.createElement("button");
            minus.type = "button";
            minus.textContent = "−";
            minus.disabled = orderConfirmed;
            minus.setAttribute("aria-label", "Remove one " + item.name);

            const quantity = document.createElement("span");
            quantity.textContent = item.quantity;

            const plus = document.createElement("button");
            plus.type = "button";
            plus.textContent = "+";
            plus.disabled = orderConfirmed;
            plus.setAttribute("aria-label", "Add one " + item.name);

            minus.addEventListener("click", () => {
                changeQuantity(item.key, -1);
            });

            plus.addEventListener("click", () => {
                changeQuantity(item.key, 1);
            });

            controls.append(minus, quantity, plus);

            row.appendChild(controls);

            container.appendChild(row);

        });

        $("cart-total").textContent = money(getTotal());

        $("confirm-order").disabled =
            cart.length === 0 || orderConfirmed;

    }


    function changeQuantity(key, amount) {

        if (orderConfirmed) return;

        const item = cart.find(row => row.key === key);

        if (!item) return;

        item.quantity += amount;

        cart = cart.filter(row => row.quantity > 0);

        renderCart();

    }


    // ========================================
    // 9. AI WAITER CHAT
    // ========================================

    function addMessage(message, sender) {

        const bubble = document.createElement("div");

        bubble.className = "dm-message " + sender;

        bubble.textContent = message;

        bubble.dir = /[\u0600-\u06FF]/.test(message)
            ? "rtl"
            : "ltr";

        $("chat-messages").appendChild(bubble);

        $("chat-messages").scrollTop =
            $("chat-messages").scrollHeight;

    }


    function processMessage(message) {

        const text = message.toLowerCase().trim();

        addMessage(message, "user");

        if (/total|price of my order|المجموع|الحساب/.test(text)) {

            addMessage(
                "Your current order total is " +
                money(getTotal()) + ".",
                "ai"
            );

            return;

        }

        if (/recommend|suggest|شو بتنصح/.test(text)) {

            addMessage(
                "I recommend our Chicken Burger with French Fries " +
                "and Lemonade for $10.50!",
                "ai"
            );

            return;

        }

        if (/menu|منيو|قائمة/.test(text)) {

            addMessage(
                "We have burgers, pizzas, sides and drinks. " +
                "Select a category from the interactive menu.",
                "ai"
            );

            return;

        }

        if (/hello|^hi$|مرحبا|أهلا|اهلا/.test(text)) {

            addMessage(
                "أهلا وسهلا فيك بمطعم سفرة! شو بتحب تطلب اليوم؟",
                "ai"
            );

            return;

        }

        const item = menu.find(food =>
            text.includes(food.name.toLowerCase())
        );

        if (item && !orderConfirmed) {

            const options = item.options.filter(option =>
                text.includes(option.name.toLowerCase()) ||
                (option.name === "No mayonnaise" &&
                    text.includes("no mayo"))
            );

            if (/\badd\b|\bwant\b|\border\b/.test(text)) {

                addToCart(item, options);

            } else {

                addMessage(
                    item.name + " costs " + money(item.price) +
                    ". You can select it from the menu to customize it.",
                    "ai"
                );

            }

            return;

        }

        if (/برغر|برجر|بيتزا|بطاطا|ليموناضة/.test(text)) {

            addMessage(
                "أكيد! اختار الأكلة من المنيو، وفيك تعدّل الطلب متل ما بتحب.",
                "ai"
            );

            return;

        }

        if (/thank|شكرا|شكراً/.test(text)) {

            addMessage(
                "You're welcome! صحتين وعافية.",
                "ai"
            );

            return;

        }

        addMessage(
            "I can show the menu, recommend meals, add named " +
            "menu items and calculate your order total. " +
            "Try: Add Chicken Burger with no mayo.",
            "ai"
        );

    }


    $("chat-form").addEventListener("submit", event => {

        event.preventDefault();

        const input = $("chat-input");

        const message = input.value.trim();

        if (!message) return;

        processMessage(message);

        input.value = "";

    });


    document.querySelectorAll("[data-message]").forEach(button => {

        button.addEventListener("click", () => {

            processMessage(button.dataset.message);

        });

    });


    // ========================================
    // 10. CONFIRM ORDER
    // ========================================

    function setOrderStage(stage, message) {

        $("order-status").hidden = false;

        $("order-status-text").textContent = message;

        document.querySelectorAll("[data-stage]").forEach(item => {

            item.classList.toggle(
                "active",
                Number(item.dataset.stage) <= stage
            );

        });

    }


    $("confirm-order").addEventListener("click", () => {

        if (!cart.length || orderConfirmed) return;

        orderConfirmed = true;

        $("confirm-order").textContent = "Order confirmed ✓";

        $("order-type").disabled = true;

        $("customization").hidden = true;

        renderMenu();
        renderCart();

        setOrderStage(1, "Order received!");

        addMessage(
            "Your " + $("order-type").value.toLowerCase() +
            " demo order is confirmed. Total: " +
            money(getTotal()) + ". صحتين!",
            "ai"
        );

        orderTimers.push(setTimeout(() => {

            setOrderStage(2, "Your order is being prepared.");

        }, 3000));

        orderTimers.push(setTimeout(() => {

            setOrderStage(3, "Your order is ready!");

            addMessage(
                "Your order is ready! Thank you for trying Sofra.",
                "ai"
            );

        }, 7000));

    });


    // ========================================
    // 11. RESET WAITER
    // ========================================

    function resetWaiter() {

        orderTimers.forEach(clearTimeout);

        orderTimers = [];

        cart = [];

        selectedItem = null;

        currentCategory = "All";

        orderConfirmed = false;

        $("chat-messages").innerHTML = "";

        $("chat-input").value = "";

        $("customization").hidden = true;

        $("order-status").hidden = true;

        $("order-type").disabled = false;

        $("order-type").selectedIndex = 0;

        $("confirm-order").textContent = "Confirm order →";

        renderCategories();

        renderMenu();

        renderCart();

        addMessage(
            "أهلا وسهلا! أنا المساعد الذكي من سفرة. شو بتحب تطلب اليوم؟",
            "ai"
        );

    }

    $("reset-waiter").addEventListener("click", resetWaiter);


    // ========================================
    // 12. CALL CENTER SCENARIOS
    // ========================================

    const scenarios = {

        delivery: [

            {
                speaker: "agent",
                text: "أهلا فيك بمطعم سفرة، كيف فيني ساعدك؟",
                details: {
                    Language: "Lebanese Arabic"
                }
            },

            {
                speaker: "customer",
                text: "مرحبا، بدي بيتزا بيبروني كبيرة مع ليموناضة.",
                details: {
                    Request: "Delivery order",
                    Item: "Pepperoni Pizza",
                    Drink: "Lemonade"
                }
            },

            {
                speaker: "agent",
                text: "أكيد! وين عنوان التوصيل؟"
            },

            {
                speaker: "customer",
                text: "بصيدا، بالقرب من وسط البلد.",
                details: {
                    Delivery: "Saida, city center"
                }
            },

            {
                speaker: "agent",
                text: "تمام، المجموع 13 دولار. بتأكدلي الطلب؟",
                details: {
                    Total: "$13.00"
                }
            },

            {
                speaker: "customer",
                text: "إيه أكيد، شكراً كتير."
            },

            {
                speaker: "agent",
                text: "تم تأكيد طلبك، صحتين وعافية!",
                details: {
                    Status: "Confirmed"
                }
            }

        ],

        reservation: [

            {
                speaker: "agent",
                text: "أهلا وسهلا بمطعم سفرة، كيف فيني ساعدك؟",
                details: {
                    Language: "Lebanese Arabic"
                }
            },

            {
                speaker: "customer",
                text: "بدي احجز طاولة لأربعة أشخاص.",
                details: {
                    Request: "Table reservation",
                    Guests: "4 people"
                }
            },

            {
                speaker: "agent",
                text: "أكيد، لأي وقت بتحب الحجز؟"
            },

            {
                speaker: "customer",
                text: "بكرا الساعة تمانية المسا.",
                details: {
                    Date: "Tomorrow",
                    Time: "8:00 PM"
                }
            },

            {
                speaker: "agent",
                text: "تمام، فيني أعرف الاسم؟"
            },

            {
                speaker: "customer",
                text: "أحمد.",
                details: {
                    Customer: "Ahmad"
                }
            },

            {
                speaker: "agent",
                text: "شكراً أحمد، سجلنا طلب الحجز.",
                details: {
                    Status: "Reservation requested"
                }
            }

        ],

        hours: [

            {
                speaker: "agent",
                text: "أهلا فيك بمطعم سفرة، كيف فيني ساعدك؟",
                details: {
                    Language: "Lebanese Arabic"
                }
            },

            {
                speaker: "customer",
                text: "مرحبا، لأي ساعة بتضلوا فاتحين؟",
                details: {
                    Request: "Opening hours"
                }
            },

            {
                speaker: "agent",
                text: "المطعم بيفتح من الساعة 11 الصبح للساعة 11 بالليل.",
                details: {
                    "Opening hours": "11 AM – 11 PM"
                }
            },

            {
                speaker: "customer",
                text: "تمام، شكراً."
            },

            {
                speaker: "agent",
                text: "أهلا وسهلا فيك بأي وقت!",
                details: {
                    Status: "Answered"
                }
            }

        ]

    };


    // ========================================
    // 13. CALL CENTER STATE
    // ========================================

    let callRunning = false;
    let callPaused = false;
    let callFinished = false;

    let callSeconds = 0;
    let callIndex = 0;

    let callTimer = null;
    let transcriptTimer = null;

    let activeScenario = [];
    let extractedDetails = {};


    // ========================================
    // 14. GENERATE WAVEFORM
    // ========================================

    for (let i = 0; i < 24; i++) {

        const bar = document.createElement("i");

        bar.style.setProperty(
            "--bar-height",
            (15 + Math.random() * 45) + "px"
        );

        bar.style.animationDelay =
            (Math.random() * 0.7) + "s";

        $("waveform").appendChild(bar);

    }


    // ========================================
    // 15. CALL TIMER
    // ========================================

    function renderTimer() {

        const minutes = Math.floor(callSeconds / 60);

        const seconds = callSeconds % 60;

        $("call-timer").textContent =
            String(minutes).padStart(2, "0") +
            ":" +
            String(seconds).padStart(2, "0");

    }


    function startTimer() {

        clearInterval(callTimer);

        callTimer = setInterval(() => {

            callSeconds++;

            renderTimer();

        }, 1000);

    }


    // ========================================
    // 16. DISPLAY CALL DETAILS
    // ========================================

    function renderCallDetails() {

        const container = $("call-details");

        container.innerHTML = "";

        Object.entries(extractedDetails).forEach(([key, value]) => {

            const row = document.createElement("div");

            row.className = "dm-detail-row";

            const label = document.createElement("span");
            label.textContent = key;

            const detail = document.createElement("strong");
            detail.textContent = value;

            row.append(label, detail);

            container.appendChild(row);

        });

    }


    // ========================================
    // 17. SIMULATE LIVE TRANSCRIPT
    // ========================================

    function nextTranscript() {

        if (!callRunning) return;

        if (callIndex >= activeScenario.length) {

            finishCall(true);

            return;

        }

        const line = activeScenario[callIndex];

        const message = document.createElement("div");

        message.className =
            "dm-call-message " + line.speaker;

        const speaker = document.createElement("small");

        speaker.textContent =
            line.speaker === "agent"
                ? "Sofra AI Agent"
                : "Customer";

        const text = document.createElement("p");

        text.textContent = line.text;

        text.dir = "rtl";

        message.append(speaker, text);

        $("call-transcript").appendChild(message);

        $("call-transcript").scrollTop =
            $("call-transcript").scrollHeight;

        if (line.details) {

            Object.assign(extractedDetails, line.details);

            renderCallDetails();

        }

        $("call-state").textContent =
            line.speaker === "agent"
                ? "AI agent is responding..."
                : "Customer is speaking...";

        callIndex++;

        transcriptTimer = setTimeout(nextTranscript, 2400);

    }


    // ========================================
    // 18. START CALL
    // ========================================

    function startCall() {

        if (callRunning) return;

        if (callPaused) {

            resumeCall();

            return;

        }

        resetCall();

        activeScenario = scenarios[$("call-scenario").value];

        callRunning = true;

        $("call-transcript").innerHTML = "";

        $("call-scenario").disabled = true;

        $("start-call").disabled = true;

        $("pause-call").disabled = false;

        $("end-call").disabled = false;

        $("call-indicator").textContent = "● Live simulation";

        $("waveform").classList.add("running");

        startTimer();

        nextTranscript();

    }


    // ========================================
    // 19. PAUSE / RESUME
    // ========================================

    function pauseCall() {

        if (!callRunning) return;

        callRunning = false;

        callPaused = true;

        clearInterval(callTimer);

        clearTimeout(transcriptTimer);

        $("waveform").classList.remove("running");

        $("call-state").textContent = "Call paused";

        $("call-indicator").textContent = "● Paused";

        $("pause-call").textContent = "Resume";

    }


    function resumeCall() {

        if (!callPaused || callFinished) return;

        callPaused = false;

        callRunning = true;

        $("pause-call").textContent = "Pause";

        $("call-indicator").textContent = "● Live simulation";

        $("waveform").classList.add("running");

        startTimer();

        nextTranscript();

    }


    // ========================================
    // 20. FINISH CALL
    // ========================================

    function finishCall(completed) {

        if (!callRunning && !callPaused) return;

        clearInterval(callTimer);

        clearTimeout(transcriptTimer);

        callRunning = false;

        callPaused = false;

        callFinished = true;

        $("waveform").classList.remove("running");

        $("call-state").textContent =
            completed ? "Conversation completed" : "Call ended";

        $("call-indicator").textContent =
            completed ? "● Completed" : "● Ended";

        $("start-call").disabled = false;

        $("start-call").textContent = "Start new call";

        $("pause-call").disabled = true;

        $("pause-call").textContent = "Pause";

        $("end-call").disabled = true;

        $("call-scenario").disabled = false;

        if (!completed) {

            extractedDetails.Status = "Call ended early";

            renderCallDetails();

        }

        $("call-result").hidden = false;

        $("call-result").textContent = completed
            ? "✓ Demo conversation completed successfully."
            : "Call ended. Partial details are displayed.";

    }


    // ========================================
    // 21. RESET CALL CENTER
    // ========================================

    function resetCall() {

        clearInterval(callTimer);

        clearTimeout(transcriptTimer);

        callRunning = false;

        callPaused = false;

        callFinished = false;

        callSeconds = 0;

        callIndex = 0;

        activeScenario = [];

        extractedDetails = {};

        renderTimer();

        $("waveform").classList.remove("running");

        $("call-indicator").textContent = "● Ready";

        $("call-state").textContent = "Waiting to start";

        $("call-transcript").innerHTML =
            '<p class="dm-empty">' +
            'Start a call to see the conversation.</p>';

        $("call-details").innerHTML =
            '<p class="dm-empty">' +
            'Customer details will appear here.</p>';

        $("call-result").hidden = true;

        $("start-call").disabled = false;

        $("start-call").textContent = "Start demo call";

        $("pause-call").disabled = true;

        $("pause-call").textContent = "Pause";

        $("end-call").disabled = true;

        $("call-scenario").disabled = false;

    }


    // ========================================
    // 22. CALL CENTER EVENTS
    // ========================================

    $("start-call").addEventListener("click", startCall);

    $("pause-call").addEventListener("click", () => {

        if (callRunning) {

            pauseCall();

        } else if (callPaused) {

            resumeCall();

        }

    });

    $("end-call").addEventListener("click", () => {

        finishCall(false);

    });

    $("reset-call").addEventListener("click", resetCall);


    // ========================================
    // 23. INITIALIZE DEMOS
    // ========================================

    resetWaiter();

    resetCall();

})();
