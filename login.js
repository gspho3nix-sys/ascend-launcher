
const loginButton = document.querySelector("#discord-login");
const loginStatus = document.querySelector("#login-status");

async function checkLogin() {
    try {
        const user = await window.ascendAuth.getUser();

        if (user) {
            window.location.href = "index.html";
        }
    } catch (error) {
        console.error("Login check failed:", error);
    }
}

loginButton.addEventListener("click", async () => {
    loginButton.disabled = true;
    loginStatus.textContent = "Connecting to Discord...";

    try {
        const user = await window.ascendAuth.login();

        if (user) {
            loginStatus.textContent = "Login successful!";
            window.location.href = "index.html";
        }
    } catch (error) {
        console.error(error);
        loginStatus.textContent =
            "Login failed. Please try again.";

        loginButton.disabled = false;
    }
});

checkLogin();
