document.querySelector("#login-form").addEventListener("submit", function (event) {
  event.preventDefault();
  const email = document.querySelector("#email").value.trim().toLowerCase();
  const password = document.querySelector("#password").value;
  const account = getAccounts().find(user => user.email.toLowerCase() === email && user.password === password);
  const error = document.querySelector("#error");

  if (!account) {
    error.textContent = "Incorrect email or password.";
    return;
  }
  if (account.active === false) {
    error.textContent = "This account is disabled. Please contact the team.";
    return;
  }

  const currentUser = { ...account };
  delete currentUser.password;
  sessionStorage.setItem("currentUser", JSON.stringify(currentUser));
  const subscribing = new URLSearchParams(location.search).get("intent") === "subscribe";
  if (account.role === "superadmin") {
    location.replace("super-admin.html");
  } else {
    location.replace("business-dashboard.html" + (subscribing ? "?intent=subscribe" : ""));
  }
});
