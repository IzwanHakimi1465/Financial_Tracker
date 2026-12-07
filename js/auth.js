document.addEventListener("DOMContentLoaded", function () {
    const loginForm = document.getElementById("loginForm");
    if (!loginForm) return;

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const usernameInput = document.getElementById("username");
        const passwordInput = document.getElementById("password");
        const errorMessage = document.getElementById("errorMessage");

        const username = usernameInput ? usernameInput.value.trim() : "";
        const password = passwordInput ? passwordInput.value : "";

        if (errorMessage) {
            errorMessage.textContent = "";
        }

        if (!username || !password) {
            if (errorMessage) {
                errorMessage.textContent = "Please enter both username and password.";
            }
            return;
        }

        const submitBtn = loginForm.querySelector("button[type='submit']");
        if (submitBtn) submitBtn.disabled = true;

        try {
            if (typeof validateUserLogin === "function") {
                const result = await validateUserLogin(username, password);

                if (result.success) {
                    window.location.href = "dashboard.html";
                } else {
                    if (errorMessage) {
                        errorMessage.textContent = result.message || "Invalid credentials.";
                    }
                    if (submitBtn) submitBtn.disabled = false;
                }
            } else {
                if (errorMessage) {
                    errorMessage.textContent = "Authentication storage module not loaded.";
                }
                if (submitBtn) submitBtn.disabled = false;
            }
        } catch (error) {
            console.error("Login verification error:", error);
            if (errorMessage) {
                errorMessage.textContent = "An error occurred while logging in. Please try again.";
            }
            if (submitBtn) submitBtn.disabled = false;
        }
    });
});