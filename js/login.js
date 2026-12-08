
async function startLogin() {
    const form = document.getElementById("login-form");
    const error = document.getElementById("error");
    const button = form.querySelector("button");

    button.disabled = true;

    try {
        await initializeData();
    } catch (err) {
        error.textContent = "Unable to load account data.";
        return;
    }

    const loggedUser = getCurrentUser();

    if (loggedUser) {
        openDashboard(loggedUser);
        return;
    }

    button.disabled = false;

    form.addEventListener("submit", function(event) {
        event.preventDefault();

        const email = document.getElementById("email")
            .value.trim().toLowerCase();

        const password = document.getElementById("password").value;

        const accounts = getAccounts();

        const account = accounts.find(function(user) {
            return user.email.toLowerCase() === email &&
                   user.password === password;
        });

        error.textContent = "";

        if (!account) {
            error.textContent = "Incorrect email or password.";
            return;
        }

        if (account.active === false) {
            error.textContent = "Your account has been disabled.";
            return;
        }

        if (account.role !== "superadmin" &&
            account.role !== "business") {
            error.textContent = "Invalid account type.";
            return;
        }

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
    });
}

function openDashboard(user) {
    if (user.role === "superadmin") {
        location.replace("super-admin.html");
    } else {
        location.replace("business-dashboard.html");
    }
}

startLogin();
