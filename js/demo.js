async function startDemo() {
    let demoData;
    try {
        await initializeData();
        demoData = await fetchJSON("../data/demo-data.json");
    } catch (error) {
        byId("menu-items").textContent = "Unable to load demo data.";
        byId("start-call").disabled = true;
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
            byId("demo-waiter").hidden =
                tab.dataset.target !== "waiter";
            byId("demo-callcenter").hidden =
                tab.dataset.target !== "callcenter";
            if (tab.dataset.target === "waiter" && callRunning) {
                pauseCall();
            }
        });
    });

    function renderCategories() {
        const container = byId("menu-categories");
        container.innerHTML = "";
        categories.forEach(function(category) {
            const button = createNode(
                "button", category, "dm-category"
            );
            button.type = "button";
            if (category === currentCategory) {
                button.classList.add("active");
            }
            button.addEventListener("click", function() {
                currentCategory = category;
                selectedItem = null;
                byId("customization").hidden = true;
                renderCategories();
                renderMenu();
            });
            container.appendChild(button);
        });
    }

    function renderMenu() {
        const container = byId("menu-items");
        container.innerHTML = "";
        const filtered = menu.filter(function(item) {
            return currentCategory === "All" ||
                   item.category === currentCategory;
        });
        filtered.forEach(function(item) {
            const button = createNode("button", "", "dm-food");
            button.type = "button";
            button.disabled = orderConfirmed;
            if (selectedItem && selectedItem.id === item.id) {
                button.classList.add("selected");
            }
            button.appendChild(createNode("span", item.icon, "dm-food-icon"));
            button.appendChild(createNode("strong", item.name));
            button.appendChild(createNode("small", money(item.price)));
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
        byId("customization").hidden = false;
        byId("custom-title").textContent =
            "Customize: " + item.name;
        const container = byId("custom-options");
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
            ". Your total is now " + money(cartTotal(cart)) + ".",
            "ai"
        );
    }
    byId("add-custom-item").addEventListener("click", function() {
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
        byId("customization").hidden = true;
        renderMenu();
    });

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
        const container = byId("cart-items");
        container.innerHTML = "";
        if (cart.length === 0) {
            container.appendChild(
                createNode(
                    "p",
                    "Your order is empty. Choose an item from the menu.",
                    "dm-empty"
                )
            );
        }
        cart.forEach(function(item) {
            const row = createNode("div", "", "dm-cart-row");
            const top = createNode("div", "", "dm-cart-top");
            top.appendChild(createNode("strong", item.name));
            top.appendChild(
                createNode(
                    "strong",
                    money(item.price * item.quantity)
                )
            );
            row.appendChild(top);
            if (item.options.length > 0) {
                row.appendChild(createNode("small", item.options.join(", ")));
            }
            const controls = createNode("div", "", "dm-quantity");
            const minus = createNode("button", "−");
            const plus = createNode("button", "+");
            const quantity = createNode("span", item.quantity);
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
        byId("cart-total").textContent = money(cartTotal(cart));
        byId("confirm-order").disabled =
            cart.length === 0 || orderConfirmed;
    }

    function addMessage(message, sender) {
        const bubble = createNode(
            "div", message, "dm-message " + sender
        );
        bubble.dir = "auto";
        byId("chat-messages").appendChild(bubble);
        byId("chat-messages").scrollTop =
            byId("chat-messages").scrollHeight;
    }

    function processMessage(message) {
        const text = message.toLowerCase().trim();
        addMessage(message, "user");
        if (containsWords(text, ["total", "الحساب", "المجموع"])) {
            addMessage(
                "Your current total is " + money(cartTotal(cart)) + ".",
                "ai"
            );
            return;
        }
        if (containsWords(text, ["recommend", "suggest", "شو بتنصح"])) {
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
        if (containsWords(text, ["menu", "منيو", "قائمة"])) {
            addMessage(
                "We have burgers, pizzas, sides and drinks. Select a category from the menu.",
                "ai"
            );
            return;
        }
        if (text === "hi" ||
            containsWords(text, ["hello", "مرحبا", "أهلا", "اهلا"])) {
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
            if (containsWords(text, ["add ", "want ", "order "])) {
                addToCart(item, options);
            } else {
                addMessage(
                    item.name + " costs " + money(item.price) + ".",
                    "ai"
                );
            }
            return;
        }
        if (containsWords(text, ["برغر", "برجر", "بيتزا", "بطاطا", "ليموناضة"])) {
            addMessage(
                "أكيد! اختار الأكلة من المنيو وفيك تعدّل الطلب متل ما بتحب.",
                "ai"
            );
            return;
        }
        if (containsWords(text, ["thank", "شكرا", "شكراً"])) {
            addMessage("You're welcome! صحتين وعافية.", "ai");
            return;
        }
        addMessage(
            "I can show the menu, recommend meals and add items to your order. Try: Add Chicken Burger with no mayo.",
            "ai"
        );
    }
    byId("chat-form").addEventListener("submit", function(event) {
        event.preventDefault();
        const input = byId("chat-input");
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
        byId("order-status").hidden = false;
        byId("order-status-text").textContent = message;
        document.querySelectorAll("[data-stage]").forEach(function(item) {
            item.classList.toggle(
                "active",
                Number(item.dataset.stage) <= stage
            );
        });
    }
    byId("confirm-order").addEventListener("click", function() {
        if (cart.length === 0 || orderConfirmed) {
            return;
        }
        const user = getActiveBusiness("waiter");
        if (!user) {
            addMessage("Sign in and activate AI Waiter to confirm an order.", "ai");
            return;
        }
        if (user) {
            const orders = getOrders();
            orders.push({
                id: Date.now(),
                businessId: user.id,
                items: cart,
                total: cartTotal(cart),
                type: byId("order-type").value,
                status: "pending",
                simulation: true
            });
            saveOrders(orders);
        }
        orderConfirmed = true;
        byId("confirm-order").textContent = "Order confirmed ✓";
        byId("order-type").disabled = true;
        byId("customization").hidden = true;
        renderMenu();
        renderCart();
        setOrderStage(1, "Order received!");
        addMessage(
            "Your demo order is confirmed. Total: " +
            money(cartTotal(cart)) + ". صحتين!",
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
        byId("chat-messages").innerHTML = "";
        byId("chat-input").value = "";
        byId("customization").hidden = true;
        byId("order-status").hidden = true;
        byId("order-type").disabled = false;
        byId("order-type").selectedIndex = 0;
        byId("confirm-order").textContent = "Confirm order →";
        renderCategories();
        renderMenu();
        renderCart();
        addMessage(
            "أهلا وسهلا! أنا المساعد الذكي من سفرة. شو بتحب تطلب اليوم؟",
            "ai"
        );
    }
    byId("reset-waiter").addEventListener("click", resetWaiter);
    byId("waveform").innerHTML = "";
    for (let i = 0; i < 24; i++) {
        const bar = document.createElement("i");
        bar.style.setProperty(
            "--bar-height",
            (15 + Math.random() * 45) + "px"
        );
        bar.style.animationDelay =
            Math.random() * 0.7 + "s";
        byId("waveform").appendChild(bar);
    }

    function renderTimer() {
        byId("call-timer").textContent = formatCallTime(callSeconds);
    }

    function startTimer() {
        clearInterval(callTimer);
        callTimer = setInterval(function() {
            callSeconds++;
            renderTimer();
        }, 1000);
    }

    function renderCallDetails() {
        const container = byId("call-details");
        container.innerHTML = "";
        Object.keys(extractedDetails).forEach(function(key) {
            const row = createNode("div", "", "dm-detail-row");
            row.appendChild(createNode("span", key));
            row.appendChild(createNode("strong", extractedDetails[key]));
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
        const message = createNode(
            "div", "", "dm-call-message " + line.speaker
        );
        const speaker = createNode(
            "small",
            line.speaker === "agent"
                ? "Sofra AI Agent"
                : "Customer"
        );
        const text = createNode("p", line.text);
        text.dir = "auto";
        message.appendChild(speaker);
        message.appendChild(text);
        byId("call-transcript").appendChild(message);
        byId("call-transcript").scrollTop =
            byId("call-transcript").scrollHeight;
        if (line.details) {
            Object.keys(line.details).forEach(function(key) {
                extractedDetails[key] = line.details[key];
            });
            renderCallDetails();
        }
        byId("call-state").textContent =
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
        activeScenario = scenarios[byId("call-scenario").value];
        if (!activeScenario) {
            return;
        }
        callRunning = true;
        byId("call-transcript").innerHTML = "";
        byId("call-scenario").disabled = true;
        byId("start-call").disabled = true;
        byId("pause-call").disabled = false;
        byId("end-call").disabled = false;
        byId("call-indicator").textContent = "● Live simulation";
        byId("waveform").classList.add("running");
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
        byId("waveform").classList.remove("running");
        byId("call-state").textContent = "Call paused";
        byId("call-indicator").textContent = "● Paused";
        byId("pause-call").textContent = "Resume";
    }

    function resumeCall() {
        if (!callPaused) {
            return;
        }
        callPaused = false;
        callRunning = true;
        byId("pause-call").textContent = "Pause";
        byId("call-indicator").textContent = "● Live simulation";
        byId("waveform").classList.add("running");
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
        const user = getActiveBusiness("callcenter");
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
        byId("waveform").classList.remove("running");
        byId("call-state").textContent =
            completed ? "Conversation completed" : "Call ended";
        byId("call-indicator").textContent =
            completed ? "● Completed" : "● Ended";
        byId("start-call").disabled = false;
        byId("start-call").textContent = "Start new call";
        byId("pause-call").disabled = true;
        byId("pause-call").textContent = "Pause";
        byId("end-call").disabled = true;
        byId("call-scenario").disabled = false;
        if (!completed) {
            extractedDetails.Status = "Call ended early";
            renderCallDetails();
        }
        byId("call-result").hidden = false;
        byId("call-result").textContent = completed
            ? user ? "✓ Demo conversation saved to dashboard." : "Sample conversation completed. Activate AI Call Center to save requests."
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
        byId("waveform").classList.remove("running");
        byId("call-indicator").textContent = "● Ready";
        byId("call-state").textContent = "Waiting to start";
        byId("call-transcript").innerHTML =
            '<p class="dm-empty">Start a call to see the conversation.</p>';
        byId("call-details").innerHTML =
            '<p class="dm-empty">Customer details will appear here.</p>';
        byId("call-result").hidden = true;
        byId("start-call").disabled = false;
        byId("start-call").textContent = "Start demo call";
        byId("pause-call").disabled = true;
        byId("pause-call").textContent = "Pause";
        byId("end-call").disabled = true;
        byId("call-scenario").disabled = false;
    }
    byId("start-call").addEventListener("click", startCall);
    byId("pause-call").addEventListener("click", function() {
        if (callRunning) {
            pauseCall();
        } else if (callPaused) {
            resumeCall();
        }
    });
    byId("end-call").addEventListener("click", function() {
        finishCall(false);
    });
    byId("reset-call").addEventListener("click", resetCall);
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
        byId("playground").scrollIntoView();
    }
}

startDemo();
