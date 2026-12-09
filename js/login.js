let authMode = "login";

function setAuthMode(mode) {
    authMode = mode;
    const signup = mode === "signup";
    byId("business-field").hidden = !signup;
    byId("confirm-field").hidden = !signup;
    byId("business-name").disabled = !signup;
    byId("confirm-password").disabled = !signup;
    byId("login-tab").classList.toggle("auth-active", !signup);
    byId("signup-tab").classList.toggle("auth-active", signup);
    showError("");
    byId("password").value = "";
    byId("confirm-password").value = "";
    byId("auth-title").textContent = signup ? "Create your account." : "Welcome back.";
    byId("auth-description").textContent = signup
        ? "Start your business journey with Sofra." : "Enter your account details to continue.";
    byId("auth-submit").textContent = signup ? "Create Account →" : "Sign in to your workspace →";
    byId("auth-question").textContent = signup ? "Already have an account?" : "Don't have an account?";
    byId("auth-switch").textContent = signup ? "Login →" : "Create an account →";
    byId("password").autocomplete = signup ? "new-password" : "current-password";
}

function showError(message) {
    byId("error").textContent = message;
}

function createAccount(email, password) {
    const name = byId("business-name").value.trim();
    const confirmPassword =
        byId("confirm-password").value;
    if (!name) {
        showError("Please enter your business name.");
        return;
    }
    if (password.length < 8) {
        showError("Password must contain at least 8 characters.");
        return;
    }
    if (password !== confirmPassword) {
        showError("Passwords do not match.");
        return;
    }
    const accounts = getAccounts();
    const existing = accounts.find(function(account) {
        return account.email.toLowerCase() === email;
    });
    if (existing) {
        showError("This email already has an account.");
        return;
    }
    const account = {
        id: Date.now(),
        role: "business",
        name: name,
        email: email,
        password: password,
        services: [],
        active: true
    };
    accounts.push(account);
    saveAccounts(accounts);
    signIn(account);
}

function loginAccount(email, password) {
    const accounts = getAccounts();
    const account = accounts.find(function(user) {
        return user.email.toLowerCase() === email &&
               user.password === password;
    });
    if (!account) {
        showError("Incorrect email or password.");
        return;
    }
    if (account.active === false) {
        showError("Your account has been disabled.");
        return;
    }
    if (account.role !== "superadmin" &&
        account.role !== "business") {
        showError("Invalid account type.");
        return;
    }
    signIn(account);
}

function signIn(account) {
    syncServices();
    const currentUser = {
        id: account.id,
        email: account.email,
        role: account.role
    };
    sessionStorage.setItem(
        "currentUser",
        JSON.stringify(currentUser)
    );
    openDashboard(currentUser);
}

function openDashboard(user) {
    const service = new URLSearchParams(location.search).get("service");
    sessionStorage.removeItem("checkoutService");
    if (user.role === "superadmin") {
        location.replace("super-admin.html");
    } else if (["waiter", "callcenter", "both"].includes(service)) {
        location.replace("pricing-contact.html?service=" + service + "#checkout");
    } else if (hasActiveSubscription(user.id)) {
        location.replace("business-dashboard.html");
    } else {
        location.replace("pricing-contact.html#account-status");
    }
}

async function startLogin() {
    const form = byId("login-form");
    const button = byId("auth-submit");
    button.disabled = true;
    try {
        await initializeData();
    } catch (error) {
        showError("Unable to load account data.");
        return;
    }
    const loggedUser = getCurrentUser();
    if (loggedUser) {
        openDashboard(loggedUser);
        return;
    }
    button.disabled = false;
    byId("login-tab").addEventListener("click", function() {
            setAuthMode("login");
        });
    byId("signup-tab").addEventListener("click", function() {
            setAuthMode("signup");
        });
    byId("auth-switch").addEventListener("click", function(event) {
            event.preventDefault();
            if (authMode === "login") {
                setAuthMode("signup");
            } else {
                setAuthMode("login");
            }
        });
    form.addEventListener("submit", function(event) {
        event.preventDefault();
        const email = byId("email").value.trim().toLowerCase();
        const password =
            byId("password").value;
        showError("");
        if (authMode === "signup") {
            createAccount(email, password);
        } else {
            loginAccount(email, password);
        }
    });
}

startLogin();
