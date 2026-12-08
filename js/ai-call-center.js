
let callMessages = [];
let currentMessage = 0;
let callSeconds = 0;
let timerInterval = null;
let playbackTimeout = null;
let playing = false;
let callBusinessId = null;

const callButton = document.getElementById("cc-demo-button");
const transcript = document.getElementById("cc-messages");
const callTimer = document.getElementById("cc-timer");
const callStatus = document.getElementById("cc-call-status");
const waveform = document.getElementById("cc-waveform");

function getCallBusiness() {
    const user = getCurrentUser();

    if (!user || user.role !== "business") {
        return null;
    }

    const subscription = getSubscriptions().find(function(sub) {
        return String(sub.accountId) === String(user.id) &&
               sub.service === "callcenter" &&
               sub.paid &&
               daysLeft(sub) >= 0;
    });

    if (subscription) {
        return user;
    }

    return null;
}

async function loadCallMessages() {
    const response = await fetch("../data/demo-data.json");

    if (!response.ok) {
        throw new Error("Unable to load conversation.");
    }

    const data = await response.json();

    callMessages = data.scenarios.delivery;

    const user = getCallBusiness();

    if (user) {
        const faqs = localStorage.getItem(
            "business-" + user.id + "-faqs"
        );

        if (faqs && faqs.trim()) {
            callMessages = [
                {
                    speaker: "agent",
                    text: "أهلا وسهلا بمطعم " + user.name +
                          "، كيف فيني ساعدك؟"
                },
                {
                    speaker: "customer",
                    text: "مرحبا، فيني أعرف معلومات عن المطعم؟",
                    details: {
                        "Request": "Restaurant information"
                    }
                },
                {
                    speaker: "agent",
                    text: faqs
                },
                {
                    speaker: "customer",
                    text: "تمام، شكراً كتير."
                },
                {
                    speaker: "agent",
                    text: "أهلا وسهلا فيك بأي وقت!",
                    details: {
                        "Status": "Answered"
                    }
                }
            ];
        }
    }
}

function formatCallTime(value) {
    let minutes = Math.floor(value / 60);
    let seconds = value % 60;

    if (minutes < 10) {
        minutes = "0" + minutes;
    }

    if (seconds < 10) {
        seconds = "0" + seconds;
    }

    return minutes + ":" + seconds;
}

function updateCallTimer() {
    callSeconds++;

    callTimer.textContent = formatCallTime(callSeconds);
}

function addCallMessage(message) {
    const element = document.createElement("div");

    if (message.speaker === "customer") {
        element.className = "cc-message customer-message";
    } else {
        element.className = "cc-message agent-message";
    }

    element.textContent = message.text;
    element.dir = "auto";

    transcript.appendChild(element);

    transcript.scrollTop = transcript.scrollHeight;
}

function resetCallDemo() {
    clearInterval(timerInterval);
    clearTimeout(playbackTimeout);

    playing = false;
    currentMessage = 0;
    callSeconds = 0;
    callBusinessId = null;

    callTimer.textContent = "00:00";
    transcript.innerHTML = "";

    callStatus.textContent = "Ready for demo";

    waveform.classList.remove("active");

    callButton.disabled = false;
    callButton.textContent = "▶ Play call simulation";
}

function playCallMessage() {
    if (!playing) {
        return;
    }

    if (currentMessage >= callMessages.length) {
        finishCallDemo();
        return;
    }

    const message = callMessages[currentMessage];

    addCallMessage(message);

    currentMessage++;

    if (message.speaker === "customer") {
        callStatus.textContent = "Customer is speaking...";
    } else {
        callStatus.textContent = "AI agent is responding...";
    }

    playbackTimeout = setTimeout(playCallMessage, 1700);
}

function saveCallRequest() {
    const user = getCallBusiness();

    if (!user ||
        String(user.id) !== String(callBusinessId)) {
        return false;
    }

    const details = {};

    callMessages.forEach(function(message) {
        if (message.details) {
            Object.keys(message.details).forEach(function(key) {
                details[key] = message.details[key];
            });
        }
    });

    const requests = getRequests();

    requests.push({
        id: Date.now(),
        businessId: user.id,
        message: (details.Request || "Customer call") + " (demo)",
        details: details,
        duration: callSeconds,
        status: "completed",
        simulation: true
    });

    saveRequests(requests);

    return true;
}

function finishCallDemo() {
    clearInterval(timerInterval);
    clearTimeout(playbackTimeout);

    playing = false;

    waveform.classList.remove("active");

    callButton.disabled = false;
    callButton.textContent = "↻ Replay simulation";

    if (saveCallRequest()) {
        callStatus.textContent = "Demo call saved to dashboard";
    } else {
        callStatus.textContent = "Sample call completed";
    }
}

async function startCallDemo() {
    if (playing || callButton.disabled) {
        return;
    }

    resetCallDemo();

    callButton.disabled = true;

    try {
        await loadCallMessages();
    } catch (error) {
        callStatus.textContent = "Unable to load conversation.";
        callButton.disabled = false;
        return;
    }

    const user = getCallBusiness();

    if (user) {
        callBusinessId = user.id;
    }

    playing = true;

    callButton.textContent = "Call simulation playing...";
    callStatus.textContent = "Conversation in progress...";

    waveform.classList.add("active");

    timerInterval = setInterval(updateCallTimer, 1000);

    playCallMessage();
}

function initializeWaveform() {
    const heights = [
        12, 25, 17, 35, 23, 42,
        18, 30, 45, 20, 37, 26,
        41, 15, 33, 23, 38, 16
    ];

    waveform.innerHTML = "";

    heights.forEach(function(height, index) {
        const bar = document.createElement("i");

        bar.style.setProperty(
            "--bar-height",
            height + "px"
        );

        bar.style.setProperty(
            "--delay",
            index * 0.06 + "s"
        );

        waveform.appendChild(bar);
    });
}

function loadCallPrice() {
    const plans = getPlans();
    const plan = plans.callcenter;

    if (!plan) {
        return;
    }

    const price = "$" + Number(plan.price).toFixed(2);

    document.getElementById("cc-faq-price").textContent =
        "AI Call Center is available for " + price +
        " per month. Visit our Pricing & Contact page for more details.";
}

function setupCallFAQs() {
    const items = document.querySelectorAll(
        ".cc-faq-list details"
    );

    items.forEach(function(item) {
        item.addEventListener("toggle", function() {
            if (!item.open) {
                return;
            }

            items.forEach(function(other) {
                if (other !== item) {
                    other.open = false;
                }
            });
        });
    });
}

async function initializeCallCenter() {
    callButton.disabled = true;

    try {
        await initializeData();
        await loadCallMessages();

        initializeWaveform();
        loadCallPrice();
        setupCallFAQs();

        resetCallDemo();

        callMessages.slice(0, 4).forEach(function(message) {
            addCallMessage(message);
        });

        callButton.addEventListener("click", startCallDemo);

        window.addEventListener("storage", function(event) {
            if (event.key === "plans") {
                loadCallPrice();
            }
        });

    } catch (error) {
        callStatus.textContent = "Unable to load demo data.";
        callButton.disabled = true;
    }
}

initializeCallCenter();
