
let waiterMenu = [];
let waiterCart = [];
let selectedCategory = "All";
let demoOrderNumber = 1042;

const menuContainer = document.getElementById("aw-menu");
const cartContainer = document.getElementById("aw-cart");
const totalElement = document.getElementById("aw-total");
const confirmButton = document.getElementById("aw-confirm");
const clearButton = document.getElementById("aw-clear");
const orderStatus = document.getElementById("aw-order-status");
const notesInput = document.getElementById("aw-notes");
const chatMessages = document.getElementById("aw-chat-messages");
const chatForm = document.getElementById("aw-chat-form");
const chatInput = document.getElementById("aw-chat-input");

function waiterMoney(value) {
    return "$" + Number(value).toFixed(2);
}

function waiterElement(tag, text, className) {
    const element = document.createElement(tag);

    if (text !== undefined) {
        element.textContent = text;
    }

    if (className) {
        element.className = className;
    }

    return element;
}

function getWaiterBusiness() {
    const user = getCurrentUser();

    if (!user || user.role !== "business") {
        return null;
    }

    const subscription = getSubscriptions().find(function(sub) {
        return String(sub.accountId) === String(user.id) &&
               sub.service === "waiter" &&
               sub.paid &&
               daysLeft(sub) >= 0;
    });

    if (subscription) {
        return user;
    }

    return null;
}

async function loadWaiterMenu() {
    const user = getWaiterBusiness();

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

    const response = await fetch("../data/demo-data.json");

    if (!response.ok) {
        throw new Error("Unable to load menu.");
    }

    const data = await response.json();

    waiterMenu = data.menu;
}

function renderWaiterCategories() {
    const container = document.getElementById("aw-categories");
    const categories = ["All"];

    waiterMenu.forEach(function(item) {
        if (!categories.includes(item.category)) {
            categories.push(item.category);
        }
    });

    container.innerHTML = "";

    categories.forEach(function(category) {
        const button = waiterElement("button", category);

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
        menuContainer.appendChild(
            waiterElement("p", "No menu items available.")
        );

        return;
    }

    filtered.forEach(function(item) {
        const card = waiterElement(
            "article", "", "aw-menu-item"
        );

        const image = waiterElement(
            "div", item.icon, "aw-menu-image"
        );

        const details = waiterElement(
            "div", "", "aw-menu-details"
        );

        const bottom = waiterElement(
            "div", "", "aw-menu-bottom"
        );

        const button = waiterElement(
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

        details.appendChild(
            waiterElement("h4", item.name)
        );

        details.appendChild(
            waiterElement("p", item.description || item.category)
        );

        bottom.appendChild(
            waiterElement("strong", waiterMoney(item.price))
        );

        bottom.appendChild(button);

        details.appendChild(bottom);

        card.appendChild(image);
        card.appendChild(details);

        menuContainer.appendChild(card);
    });
}

function getWaiterTotal() {
    let total = 0;

    waiterCart.forEach(function(item) {
        total += item.price * item.quantity;
    });

    return total;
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
            waiterElement(
                "div",
                "Your order is empty. Add something from the menu.",
                "aw-empty"
            )
        );
    }

    waiterCart.forEach(function(item) {
        const row = waiterElement(
            "div", "", "aw-cart-item"
        );

        const top = waiterElement(
            "div", "", "aw-cart-item-top"
        );

        const quantity = waiterElement(
            "div", "", "aw-quantity"
        );

        const minus = waiterElement("button", "−");
        const plus = waiterElement("button", "+");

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

        top.appendChild(
            waiterElement("strong", item.name)
        );

        top.appendChild(
            waiterElement(
                "span",
                waiterMoney(item.price * item.quantity)
            )
        );

        quantity.appendChild(minus);

        quantity.appendChild(
            waiterElement("span", item.quantity)
        );

        quantity.appendChild(plus);

        row.appendChild(top);
        row.appendChild(quantity);

        cartContainer.appendChild(row);
    });

    totalElement.textContent =
        waiterMoney(getWaiterTotal());

    confirmButton.disabled = waiterCart.length === 0;
}

function addWaiterMessage(text, sender) {
    const className = sender === "guest"
        ? "aw-chat-bubble aw-guest"
        : "aw-chat-bubble aw-agent";

    const message = waiterElement("div", text, className);

    message.dir = "auto";

    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function containsWords(text, words) {
    for (let i = 0; i < words.length; i++) {
        if (text.includes(words[i])) {
            return true;
        }
    }

    return false;
}

function getWaiterReply(message) {
    const text = message.toLowerCase().trim();

    if (containsWords(text, [
        "total", "bill", "المجموع", "الحساب"
    ])) {
        return "Your current total / مجموع طلبك: " +
            waiterMoney(getWaiterTotal());
    }

    if (containsWords(text, [
        "recommend", "suggest", "بتنصح", "اقتراح"
    ])) {
        if (waiterMenu.length === 0) {
            return "The menu is currently empty.";
        }

        const recommended = waiterMenu[0];

        return "I recommend " + recommended.name +
            " for " + waiterMoney(recommended.price) + ".";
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
                ". Total: " + waiterMoney(getWaiterTotal());
        }

        return matchingItems.map(function(item) {
            return item.name + ": " + waiterMoney(item.price);
        }).join(" · ");
    }

    const categoryWords = {
        "Burgers": ["burger", "برغر", "برجر"],
        "Pizza": ["pizza", "بيتزا"],
        "Sides": ["sides", "مقبلات"],
        "Drinks": ["drink", "مشروب", "عصير"],
        "Salads": ["salad", "سلطة"]
    };

    const categories = Object.keys(categoryWords);

    for (let i = 0; i < categories.length; i++) {
        const category = categories[i];

        if (containsWords(text, categoryWords[category])) {
            const items = waiterMenu.filter(function(item) {
                return item.category === category;
            });

            if (items.length === 0) {
                return "This category is currently unavailable.";
            }

            selectWaiterCategory(category);

            return items.map(function(item) {
                return item.name + ": " +
                    waiterMoney(item.price);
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

    const total = getWaiterTotal();
    const notes = notesInput.value.trim();
    const user = getWaiterBusiness();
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
        " confirmed. Total: " + waiterMoney(total) + ".";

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

    const price = waiterMoney(plan.price);

    document.getElementById("aw-price").textContent =
        price;

    document.getElementById("aw-faq-price").textContent =
        "AI Waiter is available for " + price +
        " per month. Visit our pricing page for subscription details.";

    document.getElementById("aw-plan-description").textContent =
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

    document.querySelectorAll(".aw-faq-list details")
        .forEach(function(item) {
            item.addEventListener("toggle", function() {
                if (!item.open) {
                    return;
                }

                document.querySelectorAll(".aw-faq-list details")
                    .forEach(function(other) {
                        if (other !== item) {
                            other.open = false;
                        }
                    });
            });
        });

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
