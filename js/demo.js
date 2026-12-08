
async function startDemo() {
    function $(id) {
        return document.getElementById(id);
    }

    function money(value) {
        return "$" + Number(value).toFixed(2);
    }

    let demoData;

    try {
        await initializeData();

        const response = await fetch("../data/demo-data.json");

        if (!response.ok) {
            throw new Error("Demo data unavailable");
        }

        demoData = await response.json();

    } catch (error) {
        $("menu-items").textContent = "Unable to load demo data.";
        $("start-call").disabled = true;
        return;
    }

    const menu = demoData.menu;
    const scenarios = demoData.scenarios;

    const categories = ["All", "Burgers", "Pizza", "Sides", "Drinks"];

    let currentCategory = "All";
    let selectedItem = null;
    let cart = [];
    let orderConfirmed = false;
    let orderTimers = [];

    let callRunning = false;
    let callPaused = false;
    let callSeconds = 0;
    let callIndex = 0;
    let callTimer = null;
    let transcriptTimer = null;
    let activeScenario = [];
    let extractedDetails = {};

    function createElement(tag, text, className) {
        const element = document.createElement(tag);

        if (text !== undefined) {
            element.textContent = text;
        }

        if (className) {
            element.className = className;
        }

        return element;
    }

    function getBusiness(service) {
        const user = getCurrentUser();

        if (!user || user.role !== "business") {
            return null;
        }

        const subscription = getSubscriptions().find(function(sub) {
            return String(sub.accountId) === String(user.id) &&
                   sub.service === service &&
                   sub.paid &&
                   daysLeft(sub) >= 0;
        });

        if (subscription) {
            return user;
        }

        return null;
    }

    const demoUser = getCurrentUser();

    if (demoUser && demoUser.role === "business") {
        document.querySelector(".dm-demo-note").textContent +=
            " Completed simulations for subscribed services are saved to your dashboard in this browser.";
    }

    document.querySelectorAll(".dm-tab").forEach(function(tab) {
        tab.addEventListener("click", function() {
            document.querySelectorAll(".dm-tab").forEach(function(item) {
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

    function renderCategories() {
        const container = $("menu-categories");

        container.innerHTML = "";

        categories.forEach(function(category) {
            const button = createElement(
                "button", category, "dm-category"
            );

            button.type = "button";

            if (category === currentCategory) {
                button.classList.add("active");
            }

            button.addEventListener("click", function() {
                currentCategory = category;
                selectedItem = null;

                $("customization").hidden = true;

                renderCategories();
                renderMenu();
            });

            container.appendChild(button);
        });
    }

    function renderMenu() {
        const container = $("menu-items");

        container.innerHTML = "";

        const filtered = menu.filter(function(item) {
            return currentCategory === "All" ||
                   item.category === currentCategory;
        });

        filtered.forEach(function(item) {
            const button = createElement("button", "", "dm-food");

            button.type = "button";
            button.disabled = orderConfirmed;

            if (selectedItem && selectedItem.id === item.id) {
                button.classList.add("selected");
            }

            button.appendChild(
                createElement("span", item.icon, "dm-food-icon")
            );

            button.appendChild(
                createElement("strong", item.name)
            );

            button.appendChild(
                createElement("small", money(item.price))
            );

            button.addEventListener("click", function() {
                selectItem(item);
            });

            container.appendChild(button);
        });
    }

    function selectItem(item) {
        if (orderConfirmed) {
            return;
        }

        selectedItem = item;

        renderMenu();

        $("customization").hidden = false;

        $("custom-title").textContent =
            "Customize: " + item.name;

        const container = $("custom-options");

        container.innerHTML = "";

        if (item.options.length === 0) {
            container.textContent =
                "No additional customization available.";
        }

        item.options.forEach(function(option, index) {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");

            checkbox.type = "checkbox";
            checkbox.value = index;

            let text = option.name;

            if (option.price > 0) {
                text += " (+" + money(option.price) + ")";
            }

            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(text));

            container.appendChild(label);
        });
    }

    function addToCart(item, options) {
        if (orderConfirmed) {
            return;
        }

        const selectedOptions = [];
        let price = item.price;

        item.options.forEach(function(option) {
            if (options.includes(option)) {
                selectedOptions.push(option.name);
                price += option.price;
            }
        });

        const key = item.id + "-" + selectedOptions.join("|");

        const existing = cart.find(function(row) {
            return row.key === key;
        });

        if (existing) {
            existing.quantity++;
        } else {
            cart.push({
                key: key,
                name: item.name,
                price: price,
                options: selectedOptions,
                quantity: 1
            });
        }

        renderCart();

        addMessage(
            "Added " + item.name +
            ". Your total is now " + money(getTotal()) + ".",
            "ai"
        );
    }

    $("add-custom-item").addEventListener("click", function() {
        if (!selectedItem || orderConfirmed) {
            return;
        }

        const options = [];

        document.querySelectorAll("#custom-options input:checked")
            .forEach(function(input) {
                options.push(
                    selectedItem.options[Number(input.value)]
                );
            });

        addToCart(selectedItem, options);

        selectedItem = null;

        $("customization").hidden = true;

        renderMenu();
    });

    function getTotal() {
        let total = 0;

        cart.forEach(function(item) {
            total += item.price * item.quantity;
        });

        return total;
    }

    function changeQuantity(key, amount) {
        if (orderConfirmed) {
            return;
        }

        const item = cart.find(function(row) {
            return row.key === key;
        });

        if (!item) {
            return;
        }

        item.quantity += amount;

        cart = cart.filter(function(row) {
            return row.quantity > 0;
        });

        renderCart();
    }

    function renderCart() {
        const container = $("cart-items");

        container.innerHTML = "";

        if (cart.length === 0) {
            container.appendChild(
                createElement(
                    "p",
                    "Your order is empty. Choose an item from the menu.",
                    "dm-empty"
                )
            );
        }

        cart.forEach(function(item) {
            const row = createElement("div", "", "dm-cart-row");
            const top = createElement("div", "", "dm-cart-top");

            top.appendChild(
                createElement("strong", item.name)
            );

            top.appendChild(
                createElement(
                    "strong",
                    money(item.price * item.quantity)
                )
            );

            row.appendChild(top);

            if (item.options.length > 0) {
                row.appendChild(
                    createElement("small", item.options.join(", "))
                );
            }

            const controls = createElement("div", "", "dm-quantity");

            const minus = createElement("button", "−");
            const plus = createElement("button", "+");
            const quantity = createElement("span", item.quantity);

            minus.type = "button";
            plus.type = "button";

            minus.disabled = orderConfirmed;
            plus.disabled = orderConfirmed;

            minus.setAttribute("aria-label", "Remove one " + item.name);
            plus.setAttribute("aria-label", "Add one " + item.name);

            minus.addEventListener("click", function() {
                changeQuantity(item.key, -1);
            });

            plus.addEventListener("click", function() {
                changeQuantity(item.key, 1);
            });

            controls.appendChild(minus);
            controls.appendChild(quantity);
            controls.appendChild(plus);

            row.appendChild(controls);
            container.appendChild(row);
        });

        $("cart-total").textContent = money(getTotal());

        $("confirm-order").disabled =
            cart.length === 0 || orderConfirmed;
    }

    function addMessage(message, sender) {
        const bubble = createElement(
            "div", message, "dm-message " + sender
        );

        bubble.dir = "auto";

        $("chat-messages").appendChild(bubble);

        $("chat-messages").scrollTop =
            $("chat-messages").scrollHeight;
    }

   function containsAny(text, words) {
    for (let i = 0; i < words.length; i++) {
        if (text.includes(words[i])) {
            return true;
        }
    }

    return false;
}

    function processMessage(message) {
        const text = message.toLowerCase().trim();

        addMessage(message, "user");

        if (containsAny(text, ["total", "الحساب", "المجموع"])) {
            addMessage(
                "Your current total is " + money(getTotal()) + ".",
                "ai"
            );

            return;
        }

        if (containsAny(text, ["recommend", "suggest", "شو بتنصح"])) {
            const recommended = menu.filter(function(item) {
                return item.id === 1 ||
                       item.id === 5 ||
                       item.id === 7;
            });

            let total = 0;

            recommended.forEach(function(item) {
                total += item.price;
            });

            addMessage(
                "I recommend Chicken Burger, French Fries and Lemonade for " +
                money(total) + "!",
                "ai"
            );

            return;
        }

        if (containsAny(text, ["menu", "منيو", "قائمة"])) {
            addMessage(
                "We have burgers, pizzas, sides and drinks. Select a category from the menu.",
                "ai"
            );

            return;
        }

        if (text === "hi" ||
            containsAny(text, ["hello", "مرحبا", "أهلا", "اهلا"])) {
            addMessage(
                "أهلا وسهلا فيك بمطعم سفرة! شو بتحب تطلب اليوم؟",
                "ai"
            );

            return;
        }

        const item = menu.find(function(food) {
            return text.includes(food.name.toLowerCase());
        });

        if (item && !orderConfirmed) {
            const options = item.options.filter(function(option) {
                return text.includes(option.name.toLowerCase()) ||
                    (option.name === "No mayonnaise" &&
                     text.includes("no mayo"));
            });

            if (containsAny(text, ["add ", "want ", "order "])) {
                addToCart(item, options);
            } else {
                addMessage(
                    item.name + " costs " + money(item.price) + ".",
                    "ai"
                );
            }

            return;
        }

        if (containsAny(text, ["برغر", "برجر", "بيتزا", "بطاطا", "ليموناضة"])) {
            addMessage(
                "أكيد! اختار الأكلة من المنيو وفيك تعدّل الطلب متل ما بتحب.",
                "ai"
            );

            return;
        }

        if (containsAny(text, ["thank", "شكرا", "شكراً"])) {
            addMessage("You're welcome! صحتين وعافية.", "ai");

            return;
        }

        addMessage(
            "I can show the menu, recommend meals and add items to your order. Try: Add Chicken Burger with no mayo.",
            "ai"
        );
    }

    $("chat-form").addEventListener("submit", function(event) {
        event.preventDefault();

        const input = $("chat-input");
        const message = input.value.trim();

        if (!message) {
            return;
        }

        processMessage(message);

        input.value = "";
    });

    document.querySelectorAll("[data-message]").forEach(function(button) {
        button.addEventListener("click", function() {
            processMessage(button.dataset.message);
        });
    });

    function setOrderStage(stage, message) {
        $("order-status").hidden = false;
        $("order-status-text").textContent = message;

        document.querySelectorAll("[data-stage]").forEach(function(item) {
            item.classList.toggle(
                "active",
                Number(item.dataset.stage) <= stage
            );
        });
    }

    $("confirm-order").addEventListener("click", function() {
        if (cart.length === 0 || orderConfirmed) {
            return;
        }

        const user = getBusiness("waiter");

        if (user) {
            const orders = getOrders();

            orders.push({
                id: Date.now(),
                businessId: user.id,
                items: cart,
                total: getTotal(),
                type: $("order-type").value,
                status: "pending",
                simulation: true
            });

            saveOrders(orders);
        }

        orderConfirmed = true;

        $("confirm-order").textContent = "Order confirmed ✓";
        $("order-type").disabled = true;
        $("customization").hidden = true;

        renderMenu();
        renderCart();

        setOrderStage(1, "Order received!");

        addMessage(
            "Your demo order is confirmed. Total: " +
            money(getTotal()) + ". صحتين!",
            "ai"
        );

        orderTimers.push(setTimeout(function() {
            setOrderStage(2, "Your order is being prepared.");
        }, 3000));

        orderTimers.push(setTimeout(function() {
            setOrderStage(3, "Your order is ready!");

            addMessage(
                "Your order is ready! Thank you for trying Sofra.",
                "ai"
            );
        }, 7000));
    });

    function resetWaiter() {
        orderTimers.forEach(function(timer) {
            clearTimeout(timer);
        });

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

    $("waveform").innerHTML = "";

    for (let i = 0; i < 24; i++) {
        const bar = document.createElement("i");

        bar.style.setProperty(
            "--bar-height",
            (15 + Math.random() * 45) + "px"
        );

        bar.style.animationDelay =
            Math.random() * 0.7 + "s";

        $("waveform").appendChild(bar);
    }

    function renderTimer() {
        let minutes = Math.floor(callSeconds / 60);
        let seconds = callSeconds % 60;

        if (minutes < 10) {
            minutes = "0" + minutes;
        }

        if (seconds < 10) {
            seconds = "0" + seconds;
        }

        $("call-timer").textContent =
            minutes + ":" + seconds;
    }

    function startTimer() {
        clearInterval(callTimer);

        callTimer = setInterval(function() {
            callSeconds++;

            renderTimer();
        }, 1000);
    }

    function renderCallDetails() {
        const container = $("call-details");

        container.innerHTML = "";

        Object.keys(extractedDetails).forEach(function(key) {
            const row = createElement("div", "", "dm-detail-row");

            row.appendChild(
                createElement("span", key)
            );

            row.appendChild(
                createElement("strong", extractedDetails[key])
            );

            container.appendChild(row);
        });
    }

    function nextTranscript() {
        if (!callRunning) {
            return;
        }

        if (callIndex >= activeScenario.length) {
            finishCall(true);
            return;
        }

        const line = activeScenario[callIndex];

        const message = createElement(
            "div", "", "dm-call-message " + line.speaker
        );

        const speaker = createElement(
            "small",
            line.speaker === "agent"
                ? "Sofra AI Agent"
                : "Customer"
        );

        const text = createElement("p", line.text);

        text.dir = "auto";

        message.appendChild(speaker);
        message.appendChild(text);

        $("call-transcript").appendChild(message);

        $("call-transcript").scrollTop =
            $("call-transcript").scrollHeight;

        if (line.details) {
            Object.keys(line.details).forEach(function(key) {
                extractedDetails[key] = line.details[key];
            });

            renderCallDetails();
        }

        $("call-state").textContent =
            line.speaker === "agent"
                ? "AI agent is responding..."
                : "Customer is speaking...";

        callIndex++;

        transcriptTimer = setTimeout(nextTranscript, 2400);
    }

    function startCall() {
        if (callRunning) {
            return;
        }

        if (callPaused) {
            resumeCall();
            return;
        }

        resetCall();

        activeScenario = scenarios[$("call-scenario").value];

        if (!activeScenario) {
            return;
        }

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

    function pauseCall() {
        if (!callRunning) {
            return;
        }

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
        if (!callPaused) {
            return;
        }

        callPaused = false;
        callRunning = true;

        $("pause-call").textContent = "Pause";
        $("call-indicator").textContent = "● Live simulation";

        $("waveform").classList.add("running");

        startTimer();
        nextTranscript();
    }

    function finishCall(completed) {
        if (!callRunning && !callPaused) {
            return;
        }

        clearInterval(callTimer);
        clearTimeout(transcriptTimer);

        callRunning = false;
        callPaused = false;

        const user = getBusiness("callcenter");

        if (completed && user) {
            const requests = getRequests();

            requests.push({
                id: Date.now(),
                businessId: user.id,
                message: extractedDetails.Request + " (demo)",
                details: extractedDetails,
                simulation: true
            });

            saveRequests(requests);
        }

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

    function resetCall() {
        clearInterval(callTimer);
        clearTimeout(transcriptTimer);

        callRunning = false;
        callPaused = false;
        callSeconds = 0;
        callIndex = 0;
        activeScenario = [];
        extractedDetails = {};

        renderTimer();

        $("waveform").classList.remove("running");

        $("call-indicator").textContent = "● Ready";
        $("call-state").textContent = "Waiting to start";

        $("call-transcript").innerHTML =
            '<p class="dm-empty">Start a call to see the conversation.</p>';

        $("call-details").innerHTML =
            '<p class="dm-empty">Customer details will appear here.</p>';

        $("call-result").hidden = true;
        $("start-call").disabled = false;
        $("start-call").textContent = "Start demo call";
        $("pause-call").disabled = true;
        $("pause-call").textContent = "Pause";
        $("end-call").disabled = true;
        $("call-scenario").disabled = false;
    }

    $("start-call").addEventListener("click", startCall);

    $("pause-call").addEventListener("click", function() {
        if (callRunning) {
            pauseCall();
        } else if (callPaused) {
            resumeCall();
        }
    });

    $("end-call").addEventListener("click", function() {
        finishCall(false);
    });

    $("reset-call").addEventListener("click", resetCall);

    resetWaiter();
    resetCall();

    const selectedAgent = new URLSearchParams(
        window.location.search
    ).get("agent");

    if (selectedAgent === "waiter" ||
        selectedAgent === "callcenter") {

        const tabs = document.querySelectorAll(".dm-tab");

        tabs.forEach(function(tab) {
            if (tab.dataset.target === selectedAgent) {
                tab.click();
            }
        });

        $("playground").scrollIntoView();
    }
}

startDemo();
