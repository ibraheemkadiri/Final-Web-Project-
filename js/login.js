
let authMode = "login";

function setAuthMode(mode) {
    authMode = mode;

    const signup = mode === "signup";

    document.getElementById("business-field").hidden = !signup;
    document.getElementById("confirm-field").hidden = !signup;

    document.getElementById("business-name").disabled = !signup;
    document.getElementById("confirm-password").disabled = !signup;

    document.getElementById("login-tab")
        .classList.toggle("auth-active", !signup);

    document.getElementById("signup-tab")
        .classList.toggle("auth-active", signup);

    document.getElementById("error").textContent = "";

    document.getElementById("password").value = "";
    document.getElementById("confirm-password").value = "";

    if (signup) {
        document.getElementById("auth-title").textContent =
            "Create your account.";

        document.getElementById("auth-description").textContent =
            "Start your business journey with Sofra.";

        document.getElementById("auth-submit").textContent =
            "Create Account →";

        document.getElementById("auth-question").textContent =
            "Already have an account?";

        document.getElementById("auth-switch").textContent =
            "Login →";

        document.getElementById("password").autocomplete =
            "new-password";
    } else {
        document.getElementById("auth-title").textContent =
            "Welcome back.";

        document.getElementById("auth-description").textContent =
            "Enter your account details to continue.";

        document.getElementById("auth-submit").textContent =
            "Sign in to your workspace →";

        document.getElementById("auth-question").textContent =
            "Don't have an account?";

        document.getElementById("auth-switch").textContent =
            "Create an account →";

        document.getElementById("password").autocomplete =
            "current-password";
    }
}

function showError(message) {
    document.getElementById("error").textContent = message;
}

function createAccount(email, password) {
    const name = document.getElementById("business-name")
        .value.trim();

    const confirmPassword =
        document.getElementById("confirm-password").value;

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
    if (user.role === "superadmin") {
        sessionStorage.removeItem("checkoutService");
        location.replace("super-admin.html");
    } else {
        const service = sessionStorage.getItem("checkoutService");

        if (service) {
            location.replace("pricing-contact.html#checkout");
        } else {
            location.replace("business-dashboard.html");
        }
    }
}


async function startLogin() {
    const form = document.getElementById("login-form");
    const button = document.getElementById("auth-submit");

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

    document.getElementById("login-tab")
        .addEventListener("click", function() {
            setAuthMode("login");
        });

    document.getElementById("signup-tab")
        .addEventListener("click", function() {
            setAuthMode("signup");
        });

    document.getElementById("auth-switch")
        .addEventListener("click", function(event) {
            event.preventDefault();

            if (authMode === "login") {
                setAuthMode("signup");
            } else {
                setAuthMode("login");
            }
        });

    form.addEventListener("submit", function(event) {
        event.preventDefault();

        const email = document.getElementById("email")
            .value.trim().toLowerCase();

        const password =
            document.getElementById("password").value;

        showError("");

        if (authMode === "signup") {
            createAccount(email, password);
        } else {
            loginAccount(email, password);
        }
    });
}

startLogin();
