const STORAGE_USERS_KEY = "fintrack_users";
const STORAGE_DATA_PREFIX = "fintrack_data_";

async function hashPassword(password) {
    if (window.crypto && window.crypto.subtle) {
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(password);
            const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
        } catch (e) {
            console.warn("crypto.subtle failed, using fallback hash", e);
        }
    }
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
        const char = password.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return "demo_hash_" + Math.abs(hash).toString(16);
}

function getUsers() {
    let users = [];
    try {
        const stored = localStorage.getItem(STORAGE_USERS_KEY);
        if (stored) {
            users = JSON.parse(stored);
        } else {
            const oldStored = localStorage.getItem("fintrackUsers");
            if (oldStored) {
                users = JSON.parse(oldStored);
                localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
            }
        }
    } catch (e) {
        console.error("Error reading users from localStorage", e);
        users = [];
    }
    return Array.isArray(users) ? users : [];
}

function saveUsers(users) {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
}

function usernameExists(username) {
    if (!username) return false;
    const users = getUsers();
    const cleanUsername = username.trim().toLowerCase();
    return users.some(u => u.username && u.username.toLowerCase() === cleanUsername);
}

function createEmptyFinancialData() {
    return {
        transactions: [],
        budgets: [],
        savingsGoal: null,
        dailyBudgetPlan: null,
        profile: {}
    };
}

function getUserDataKey(username) {
    if (!username) return "";
    return STORAGE_DATA_PREFIX + username.trim().toLowerCase();
}

function initUserFinancialData(username) {
    const key = getUserDataKey(username);
    if (!key) return createEmptyFinancialData();

    const existing = localStorage.getItem(key);
    if (!existing) {
        const initialData = createEmptyFinancialData();
        localStorage.setItem(key, JSON.stringify(initialData));
        return initialData;
    }
    try {
        return JSON.parse(existing);
    } catch (e) {
        const initialData = createEmptyFinancialData();
        localStorage.setItem(key, JSON.stringify(initialData));
        return initialData;
    }
}

async function registerUser(username, password) {
    const cleanUsername = (username || "").trim();
    if (cleanUsername.length < 3) {
        return { success: false, message: "Username must contain at least 3 characters." };
    }
    if (!password || password.length < 8) {
        return { success: false, message: "Password must contain at least 8 characters." };
    }

    if (usernameExists(cleanUsername)) {
        return { success: false, message: "This username is already registered." };
    }

    const hashed = await hashPassword(password);
    const users = getUsers();
    users.push({
        username: cleanUsername,
        passwordHash: hashed,
        createdAt: new Date().toISOString()
    });
    saveUsers(users);

    initUserFinancialData(cleanUsername);

    return { success: true, message: "Account created successfully! Redirecting to Log In..." };
}

async function validateUserLogin(username, password) {
    const cleanUsername = (username || "").trim();
    if (!cleanUsername || !password) {
        return { success: false, message: "Please enter both username and password." };
    }

    const users = getUsers();
    const user = users.find(u => u.username && u.username.toLowerCase() === cleanUsername.toLowerCase());

    if (!user) {
        return { success: false, message: "Account not found. Please sign up first." };
    }

    const inputHash = await hashPassword(password);
    const isValid = (user.passwordHash && user.passwordHash === inputHash) ||
                    (user.password && user.password === password);

    if (!isValid) {
        return { success: false, message: "Incorrect password. Please try again." };
    }

    sessionStorage.setItem("isLoggedIn", "true");
    sessionStorage.setItem("username", user.username);

    initUserFinancialData(user.username);

    return { success: true, user: user };
}

function getCurrentUsername() {
    return sessionStorage.getItem("username");
}

function getCurrentUser() {
    const username = getCurrentUsername();
    if (!username) return null;
    return getUsers().find(user =>
        user.username && user.username.toLowerCase() === username.toLowerCase()
    ) || null;
}

function isUserLoggedIn() {
    const isLoggedIn = sessionStorage.getItem("isLoggedIn") === "true";
    const username = getCurrentUsername();
    if (!isLoggedIn || !username) {
        return false;
    }
    return usernameExists(username);
}

function getCurrentUserFinancialData() {
    const username = getCurrentUsername();
    if (!username) {
        return createEmptyFinancialData();
    }
    const key = getUserDataKey(username);
    const raw = localStorage.getItem(key);
    if (!raw) {
        return initUserFinancialData(username);
    }
    try {
        const data = JSON.parse(raw);
        return {
            transactions: Array.isArray(data.transactions) ? data.transactions : [],
            budgets: Array.isArray(data.budgets) ? data.budgets : [],
            savingsGoal: data.savingsGoal || null,
            dailyBudgetPlan: data.dailyBudgetPlan || null,
            profile: data.profile && typeof data.profile === "object" && !Array.isArray(data.profile)
                ? data.profile
                : {}
        };
    } catch (e) {
        console.error("Error parsing user financial data", e);
        return initUserFinancialData(username);
    }
}

function saveCurrentUserFinancialData(data) {
    const username = getCurrentUsername();
    if (!username) {
        console.warn("Cannot save financial data: No user is currently logged in.");
        return false;
    }
    const key = getUserDataKey(username);
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (e) {
        console.error("Error saving user financial data", e);
        return false;
    }
}

function saveCurrentUserProfile(profile) {
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
        console.error("Cannot save profile: Invalid profile data.");
        return false;
    }
    const data = getCurrentUserFinancialData();
    data.profile = Object.assign({}, data.profile || {}, profile);
    return saveCurrentUserFinancialData(data);
}

function logoutCurrentUser() {
    sessionStorage.clear();
    window.location.replace("index.html");
}

function requireAuth() {
    if (!isUserLoggedIn()) {
        sessionStorage.clear();
        window.location.replace("index.html");
    }
}

function injectThemeStyles() {
    if (document.getElementById("fintrack-theme-styles")) return;

    if (!document.querySelector('link[href*="bootstrap-icons"]')) {
        const iconLink = document.createElement("link");
        iconLink.rel = "stylesheet";
        iconLink.href = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css";
        document.head.appendChild(iconLink);
    }

    const style = document.createElement("style");
    style.id = "fintrack-theme-styles";
    style.textContent = `
        .theme-toggle-btn {
            background: rgba(197, 160, 89, 0.16);
            border: 1.5px solid rgba(197, 160, 89, 0.55);
            color: #F5E9CC;
            border-radius: 20px;
            padding: 6px 14px;
            font-size: 0.80rem;
            font-weight: 700;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            cursor: pointer;
            transition: all 0.25s ease;
            white-space: nowrap;
        }

        .theme-toggle-btn:hover {
            background: #C5A059;
            color: #0F192D;
            border-color: #C5A059;
            transform: translateY(-1px);
        }

        html[data-theme="light"] {
            --bg-base: #F6F3EC;
            --bg-card: #FFFFFF;
            --bg-card2: #EFECE4;
            --bg-input: #F8F6F1;
            --bg-track: #E5DFD3;
            --gold-pale: #F5E9CC;
            --cream: #F6F3EC;
            --white: #FFFFFF;

            --txt: #1B2A4A;
            --txt-mid: #3E4C63;
            --txt-muted: #64748B;

            --green: #15803D;
            --green-bg: rgba(21, 128, 61, 0.10);
            --red: #B91C1C;
            --red-bg: rgba(185, 28, 28, 0.10);
            --amber: #B45309;

            --sh-xs: 0 1px 6px rgba(27, 42, 74, 0.06);
            --sh-sm: 0 4px 16px rgba(27, 42, 74, 0.08);
            --sh-md: 0 8px 28px rgba(27, 42, 74, 0.10);
            --sh-lg: 0 16px 48px rgba(27, 42, 74, 0.14);
            --sh: 0 6px 24px rgba(27, 42, 74, 0.08);
        }

        html[data-theme="light"] .ft-nav,
        html[data-theme="light"] footer {
            background: #1B2A4A !important;
        }

        html[data-theme="light"] .ft-table thead tr {
            background: #1B2A4A !important;
        }

        html[data-theme="light"] .card-eyebrow,
        html[data-theme="light"] .sv-savings,
        html[data-theme="light"] .sv-total,
        html[data-theme="light"] .goal-pct-ring,
        html[data-theme="light"] .goal-pill-value,
        html[data-theme="light"] .gp-value,
        html[data-theme="light"] .btn-view-all {
            color: #9E7B34 !important;
        }

        html[data-theme="light"] #editGoalBtn {
            color: #9E7B34 !important;
            border-color: rgba(158, 123, 52, 0.45) !important;
            background: rgba(197, 160, 89, 0.12) !important;
        }

        html[data-theme="light"] .stat-card,
        html[data-theme="light"] .sum-card,
        html[data-theme="light"] .ft-card {
            border-color: rgba(27, 42, 74, 0.12);
        }

        html[data-theme="light"] .chart-card {
            background: #FFFFFF !important;
            border-color: rgba(27, 42, 74, 0.14) !important;
        }

        html[data-theme="light"] .sv-balance {
            color: #1B2A4A !important;
        }

        html[data-theme="light"] .si-balance {
            background: rgba(27, 42, 74, 0.10) !important;
            color: #1B2A4A !important;
        }

        html[data-theme="light"] .ft-table tbody tr {
            border-bottom: 1px solid rgba(27, 42, 74, 0.08);
        }

        html[data-theme="light"] .ft-table tbody tr:hover {
            background: rgba(197, 160, 89, 0.10);
        }

        html[data-theme="light"] .search-input,
        html[data-theme="light"] .ft-form-control,
        html[data-theme="light"] .ft-form-select {
            border-color: rgba(27, 42, 74, 0.22);
        }

        html[data-theme="light"] .ft-form-select option {
            background: #FFFFFF;
            color: #1B2A4A;
        }

        html[data-theme="light"] #savingsGoalModal .modal-content {
            background: #FFFFFF !important;
            color: #1B2A4A !important;
            border-color: rgba(27, 42, 74, 0.2) !important;
        }

        html[data-theme="light"] #savingsGoalModal .modal-title,
        html[data-theme="light"] #savingsGoalModal .form-label {
            color: #1B2A4A !important;
        }

        html[data-theme="light"] #savingsGoalModal .form-control {
            background: #F8F6F1 !important;
            color: #1B2A4A !important;
            border-color: rgba(27, 42, 74, 0.25) !important;
        }

        html[data-theme="light"] #savingsGoalModal .btn-close {
            filter: none !important;
        }

        html[data-theme="light"] body.login-page {
            background:
                linear-gradient(135deg,
                    rgba(246, 243, 236, 0.88),
                    rgba(235, 229, 216, 0.85),
                    rgba(246, 243, 236, 0.92)),
                url("../images/login_bg.jpeg");
            background-size: cover;
            background-position: center top;
            background-attachment: fixed;
            color: #1B2A4A;
        }

        html[data-theme="light"] .login-card {
            background: rgba(255, 255, 255, 0.95);
            border: 1px solid rgba(27, 42, 74, 0.15);
            box-shadow: 0 20px 50px rgba(27, 42, 74, 0.15);
        }

        html[data-theme="light"] .login-card h1 {
            background: linear-gradient(90deg, #1B2A4A 0%, #9E7B34 60%, #1B2A4A 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }

        html[data-theme="light"] .login-heading {
            color: #1B2A4A;
        }

        html[data-theme="light"] .login-card .form-label {
            color: #1B2A4A;
        }

        html[data-theme="light"] .login-card .form-control {
            background-color: #F8F6F1;
            border-color: rgba(27, 42, 74, 0.25);
            color: #1B2A4A;
        }

        html[data-theme="light"] .login-card .text-muted,
        html[data-theme="light"] .login-card p[style] {
            color: #5C6470 !important;
        }

        html[data-theme="light"] .login-card a[style] {
            color: #9E7B34 !important;
        }

        html[data-theme="light"] .theme-toggle-btn {
            background: #1B2A4A;
            color: #F5E9CC;
            border-color: #C5A059;
        }
    `;
    document.head.appendChild(style);
}

function initTheme() {
    injectThemeStyles();
    const userData = getCurrentUsername() ? getCurrentUserFinancialData() : null;
    const profileTheme = userData && userData.profile ? userData.profile.theme : "";
    const savedTheme = profileTheme === "light" || profileTheme === "dark"
        ? profileTheme
        : getCurrentUsername() ? "dark" : localStorage.getItem("fintrack_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    updateThemeToggleButtons(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute("data-theme") || "light";
    const newTheme = currentTheme === "dark" ? "light" : "dark";
    const username = getCurrentUsername();

    document.documentElement.setAttribute("data-theme", newTheme);
    if (username) {
        if (!saveCurrentUserProfile({ theme: newTheme })) {
            console.error("Could not save the selected theme for the current user.");
        }
    } else {
        localStorage.setItem("fintrack_theme", newTheme);
    }
    updateThemeToggleButtons(newTheme);

    if (typeof renderExpenseChart === "function") {
        renderExpenseChart();
    }
}

function updateThemeToggleButtons(theme) {
    const buttons = document.querySelectorAll(".theme-toggle-btn");
    buttons.forEach(function (btn) {
        if (theme === "dark") {
            btn.innerHTML = '<i class="bi bi-sun-fill"></i> <span>Light Mode</span>';
            btn.setAttribute("aria-label", "Switch to Light Mode");
        } else {
            btn.innerHTML = '<i class="bi bi-moon-stars-fill"></i> <span>Dark Mode</span>';
            btn.setAttribute("aria-label", "Switch to Dark Mode");
        }
    });
}

initTheme();
document.addEventListener("DOMContentLoaded", function () {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    updateThemeToggleButtons(current);
});

window.addEventListener("storage", function (event) {
    const currentUsername = getCurrentUsername();
    if (currentUsername && event.key === getUserDataKey(currentUsername) && event.newValue) {
        try {
            const userData = JSON.parse(event.newValue);
            const theme = userData.profile && userData.profile.theme;
            if (theme === "light" || theme === "dark") {
                document.documentElement.setAttribute("data-theme", theme);
                updateThemeToggleButtons(theme);
            }
        } catch (e) {
            console.error("Error reading updated user theme", e);
        }
    } else if (event.key === "fintrack_theme" && event.newValue && !currentUsername) {
        document.documentElement.setAttribute("data-theme", event.newValue);
        updateThemeToggleButtons(event.newValue);
        if (typeof renderExpenseChart === "function") {
            renderExpenseChart();
        }
    }
});

function getDailyBudgetPlan() {
    const data = getCurrentUserFinancialData();
    return data.dailyBudgetPlan || null;
}

function saveDailyBudgetPlan(plan) {
    const data = getCurrentUserFinancialData();
    data.dailyBudgetPlan = plan;
    return saveCurrentUserFinancialData(data);
}

if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function (err) {
            console.warn("Service Worker registration failed:", err);
        });
    });
}