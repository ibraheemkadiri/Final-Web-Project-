
async function updateNavigation() {
    const nav = document.querySelector("nav");

    if (!nav) {
        return;
    }

    const loginLink = nav.querySelector('a[href$="login.html"]');

    if (!loginLink) {
        return;
    }

    loginLink.classList.remove("pc-login");
    loginLink.classList.add("account-link");

    try {
        await initializeData();
    } catch (error) {
        return;
    }

    const user = getCurrentUser();

    if (!user) {
        return;
    }

    const loginPath = loginLink.getAttribute("href");
    const prefix = loginPath.replace("login.html", "");

    if (user.role === "superadmin") {
        loginLink.textContent = "Admin Dashboard";
        loginLink.href = prefix + "super-admin.html";
    } else {
        loginLink.textContent = "My Dashboard";
        loginLink.href = prefix + "business-dashboard.html";
    }

    const logout = document.createElement("a");

    logout.href = loginPath;
    logout.textContent = "Logout";
    logout.className = "nav-logout";

    logout.addEventListener("click", function(event) {
        event.preventDefault();

        sessionStorage.removeItem("currentUser");
        sessionStorage.removeItem("returnTo");
        sessionStorage.removeItem("checkoutService");

        location.replace(loginPath);
    });

    loginLink.after(logout);
}

function showOpening() {
    const opening = document.getElementById("sofra-opening");

    if (!opening) {
        return;
    }

    if (sessionStorage.getItem("openingShown")) {
        opening.style.display = "none";
    } else {
        setTimeout(function() {
            opening.classList.add("finished");
            sessionStorage.setItem("openingShown", "true");
        }, 4000);
    }
}

document.addEventListener("DOMContentLoaded", function() {
    showOpening();
    updateNavigation();
});

window.addEventListener("pageshow", function(event) {
    if (event.persisted) {
        location.reload();
    }
});
