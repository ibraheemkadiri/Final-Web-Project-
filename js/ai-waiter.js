let waiterMenu = [];
let waiterCart = [];
let selectedCategory = "All";
let demoOrderNumber = 1042;

const menuContainer = byId("aw-menu");
const cartContainer = byId("aw-cart");
const totalElement = byId("aw-total");
const confirmButton = byId("aw-confirm");
const clearButton = byId("aw-clear");
const orderStatus = byId("aw-order-status");
const notesInput = byId("aw-notes");
const chatMessages = byId("aw-chat-messages");
const chatForm = byId("aw-chat-form");
const chatInput = byId("aw-chat-input");

async function loadWaiterMenu() {
    const user = getActiveBusiness("waiter");
    if (user) {
        const saved = localStorage.getItem(
            "business-" + user.id + "-menu"
        );
        if (saved !== null) {
            const items = JSON.parse(saved);
            waiterMenu = items.map(function(item, index) {
                return {
                    id: index + 1,
                    name: item.name,
                    price: Number(item.price),
                    category: "Restaurant Menu",
                    icon: "🍽️"
                };
            });
            return;
        }
    }
    const data = await fetchJSON("../data/demo-data.json");
    waiterMenu = data.menu;
}

function renderWaiterCategories() {
    const container = byId("aw-categories");
    const categories = ["All"];
    waiterMenu.forEach(function(item) {
        if (!categories.includes(item.category)) {
            categories.push(item.category);
        }
    });
    container.innerHTML = "";
    categories.forEach(function(category) {
        const button = createNode("button", category);
        button.type = "button";
        button.dataset.category = category;
        button.classList.toggle(
            "active",
            category === selectedCategory
        );
        button.setAttribute(
            "aria-pressed",
            String(category === selectedCategory)
        );
        button.addEventListener("click", function() {
            selectWaiterCategory(category);
        });
        container.appendChild(button);
    });
}

function selectWaiterCategory(category) {
    selectedCategory = category;
    renderWaiterCategories();
    renderWaiterMenu();
}

function renderWaiterMenu() {
    menuContainer.innerHTML = "";
    const filtered = waiterMenu.filter(function(item) {
        return selectedCategory === "All" ||
               item.category === selectedCategory;
    });
    if (filtered.length === 0) {
        menuContainer.appendChild(createNode("p", "No menu items available."));
        return;
    }
    filtered.forEach(function(item) {
        const card = createNode(
            "article", "", "aw-menu-item"
        );
        const image = createNode(
            "div", item.icon, "aw-menu-image"
        );
        const details = createNode(
            "div", "", "aw-menu-details"
        );
        const bottom = createNode(
            "div", "", "aw-menu-bottom"
        );
        const button = createNode(
            "button", "+", "aw-add"
        );
        button.type = "button";
        button.setAttribute(
            "aria-label",
            "Add " + item.name
        );
        button.addEventListener("click", function() {
            addWaiterItem(item.id);
        });
        details.appendChild(createNode("h4", item.name));
        details.appendChild(createNode("p", item.description || item.category));
        bottom.appendChild(createNode("strong", money(item.price)));
        bottom.appendChild(button);
        details.appendChild(bottom);
        card.appendChild(image);
        card.appendChild(details);
        menuContainer.appendChild(card);
    });
}

function addWaiterItem(id) {
    const product = waiterMenu.find(function(item) {
        return item.id === id;
    });
    if (!product) {
        return;
    }
    const existing = waiterCart.find(function(item) {
        return item.id === id;
    });
    if (existing) {
        existing.quantity++;
    } else {
        waiterCart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1
        });
    }
    orderStatus.textContent = "";
    renderWaiterCart();
}

function changeWaiterQuantity(id, amount) {
    const item = waiterCart.find(function(product) {
        return product.id === id;
    });
    if (!item) {
        return;
    }
    item.quantity += amount;
    waiterCart = waiterCart.filter(function(product) {
        return product.quantity > 0;
    });
    orderStatus.textContent = "";
    renderWaiterCart();
}

function renderWaiterCart() {
    cartContainer.innerHTML = "";
    if (waiterCart.length === 0) {
        cartContainer.appendChild(
            createNode(
                "div",
                "Your order is empty. Add something from the menu.",
                "aw-empty"
            )
        );
    }
    waiterCart.forEach(function(item) {
        const row = createNode(
            "div", "", "aw-cart-item"
        );
        const top = createNode(
            "div", "", "aw-cart-item-top"
        );
        const quantity = createNode(
            "div", "", "aw-quantity"
        );
        const minus = createNode("button", "−");
        const plus = createNode("button", "+");
        minus.type = "button";
        plus.type = "button";
        minus.setAttribute(
            "aria-label", "Decrease " + item.name
        );
        plus.setAttribute(
            "aria-label", "Increase " + item.name
        );
        minus.addEventListener("click", function() {
            changeWaiterQuantity(item.id, -1);
        });
        plus.addEventListener("click", function() {
            changeWaiterQuantity(item.id, 1);
        });
        top.appendChild(createNode("strong", item.name));
        top.appendChild(
            createNode(
                "span",
                money(item.price * item.quantity)
            )
        );
        quantity.appendChild(minus);
        quantity.appendChild(createNode("span", item.quantity));
        quantity.appendChild(plus);
        row.appendChild(top);
        row.appendChild(quantity);
        cartContainer.appendChild(row);
    });
    totalElement.textContent =
        money(cartTotal(waiterCart));
    confirmButton.disabled = waiterCart.length === 0;
}

function addWaiterMessage(text, sender) {
    const className = sender === "guest"
        ? "aw-chat-bubble aw-guest"
        : "aw-chat-bubble aw-agent";
    const message = createNode("div", text, className);
    message.dir = "auto";
    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function getWaiterReply(message) {
    const text = message.toLowerCase().trim();
    if (containsWords(text, [
        "total", "bill", "المجموع", "الحساب"
    ])) {
        return "Your current total / مجموع طلبك: " +
            money(cartTotal(waiterCart));
    }
    if (containsWords(text, [
        "recommend", "suggest", "بتنصح", "اقتراح"
    ])) {
        if (waiterMenu.length === 0) {
            return "The menu is currently empty.";
        }
        const recommended = waiterMenu[0];
        return "I recommend " + recommended.name +
            " for " + money(recommended.price) + ".";
    }
    const arabicNames = {
        "Chicken Burger": ["برغر دجاج", "برجر دجاج"],
        "Classic Beef Burger": ["برغر لحمة", "برجر لحمة"],
        "Margherita Pizza": ["مارغريتا"],
        "Pepperoni Pizza": ["بيبروني"],
        "French Fries": ["بطاطا"],
        "Mozzarella Sticks": ["موزاريلا"],
        "Lemonade": ["ليموناضة", "ليمونادا"],
        "Soft Drink": ["بيبسي", "مشروب غازي"]
    };
    const matchingItems = waiterMenu.filter(function(item) {
        const names = arabicNames[item.name] || [];
        return text.includes(item.name.toLowerCase()) ||
            containsWords(text, names);
    });
    if (matchingItems.length > 0) {
        const isPriceQuestion = containsWords(text, [
            "price", "how much", "cost",
            "كم", "قديش", "سعر"
        ]);
        const isAddRequest = containsWords(text, [
            "add ", "i want", "order ", "بدي", "ضيف"
        ]);
        if (isAddRequest && !isPriceQuestion) {
            if (matchingItems.length > 1) {
                return "Please add one item at a time.";
            }
            const item = matchingItems[0];
            addWaiterItem(item.id);
            return "Added / تمت إضافة " + item.name +
                ". Total: " + money(cartTotal(waiterCart));
        }
        return matchingItems.map(function(item) {
            return item.name + ": " + money(item.price);
        }).join(" · ");
    }
    const categories = [
        {name: "Burgers", words: ["burger", "برغر", "برجر"]},
        {name: "Pizza", words: ["pizza", "بيتزا"]},
        {name: "Sides", words: ["sides", "مقبلات"]},
        {name: "Drinks", words: ["drink", "مشروب", "عصير"]},
        {name: "Salads", words: ["salad", "سلطة"]}
    ];
    for (let i = 0; i < categories.length; i++) {
        const category = categories[i].name;
        if (containsWords(text, categories[i].words)) {
            const items = waiterMenu.filter(function(item) {
                return item.category === category;
            });
            if (items.length === 0) {
                return "This category is currently unavailable.";
            }
            selectWaiterCategory(category);
            return items.map(function(item) {
                return item.name + ": " +
                    money(item.price);
            }).join(" · ");
        }
    }
    if (containsWords(text, ["menu", "منيو", "قائمة"])) {
        selectWaiterCategory("All");
        return "Here is our full menu. هيدا المنيو الكامل.";
    }
    if (text === "hi" || containsWords(text, [
        "hello", "مرحبا", "أهلا", "اهلا"
    ])) {
        return "Welcome to Sofra! أهلا وسهلا، شو بتحب تطلب؟";
    }
    if (containsWords(text, ["thank", "شكرا", "شكراً"])) {
        return "You're welcome! صحتين وعافية.";
    }
    return "Ask me about menu items, prices, recommendations or your order total.";
}

function sendWaiterMessage(text) {
    const message = text.trim();
    if (!message) {
        return;
    }
    addWaiterMessage(message, "guest");
    const reply = getWaiterReply(message);
    addWaiterMessage(reply, "agent");
}

function clearWaiterOrder() {
    waiterCart = [];
    notesInput.value = "";
    orderStatus.textContent = "";
    renderWaiterCart();
}

function confirmWaiterOrder() {
    if (waiterCart.length === 0) {
        return;
    }
    const total = cartTotal(waiterCart);
    const notes = notesInput.value.trim();
    const user = getActiveBusiness("waiter");
    if (!user) {
        orderStatus.textContent = "Sign in and activate AI Waiter to confirm an order.";
        return;
    }
    const orderNumber = demoOrderNumber++;
    if (user) {
        const orders = getOrders();
        orders.push({
            id: Date.now(),
            businessId: user.id,
            items: waiterCart,
            total: total,
            notes: notes,
            status: "pending",
            simulation: true
        });
        saveOrders(orders);
    }
    let confirmation =
        "Demo order #" + orderNumber +
        " confirmed. Total: " + money(total) + ".";
    if (notes) {
        confirmation += " Instructions: " + notes;
    }
    if (user) {
        confirmation += " Saved to your business dashboard.";
    }
    clearWaiterOrder();
    orderStatus.textContent = confirmation;
    addWaiterMessage(
        "Your demo order has been confirmed. Thank you for trying Sofra!",
        "agent"
    );
}

function loadWaiterPlan() {
    const plans = getPlans();
    const plan = plans.waiter;
    if (!plan) {
        return;
    }
    const price = money(plan.price);
    byId("aw-price").textContent =
        price;
    byId("aw-faq-price").textContent =
        "AI Waiter is available for " + price +
        " per month. Visit our pricing page for subscription details.";
    byId("aw-plan-description").textContent =
        plan.description;
}

function setupWaiterEvents() {
    clearButton.addEventListener("click", clearWaiterOrder);
    confirmButton.addEventListener(
        "click", confirmWaiterOrder
    );
    chatForm.addEventListener("submit", function(event) {
        event.preventDefault();
        sendWaiterMessage(chatInput.value);
        chatInput.value = "";
        chatInput.focus();
    });
    document.querySelectorAll("[data-question]")
        .forEach(function(button) {
            button.addEventListener("click", function() {
                sendWaiterMessage(button.dataset.question);
            });
        });
    setupFAQAccordion(".aw-faq-list details");
    window.addEventListener("storage", function(event) {
        if (event.key === "plans") {
            loadWaiterPlan();
        }
    });
}

async function startWaiter() {
    try {
        await initializeData();
        await loadWaiterMenu();
        renderWaiterCategories();
        renderWaiterMenu();
        renderWaiterCart();
        loadWaiterPlan();
        setupWaiterEvents();
    } catch (error) {
        menuContainer.textContent =
            "Unable to load menu data.";
        confirmButton.disabled = true;
    }
}

startWaiter();
