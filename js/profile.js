const PROFILE_AVATARS = [
    { id: "crown", icon: "bi-award-fill", label: "Crown" },
    { id: "star", icon: "bi-star-fill", label: "Star" },
    { id: "wallet", icon: "bi-wallet-fill", label: "Wallet" },
    { id: "leaf", icon: "bi-leaf-fill", label: "Leaf" },
    { id: "gem", icon: "bi-gem", label: "Gem" },
    { id: "person", icon: "bi-person-fill", label: "Person" }
];

let profileUser = null;
let profileData = null;
let selectedAvatar = "person";
let pendingBackup = null;

document.addEventListener("DOMContentLoaded", function () {
    profileUser = getCurrentUser();
    if (!profileUser) {
        requireAuth();
        return;
    }

    profileData = getCurrentUserFinancialData();
    selectedAvatar = profileData.profile.avatar || "person";
    initializeProfilePage();
});

function initializeProfilePage() {
    document.getElementById("logoutLink").addEventListener("click", function (event) {
        event.preventDefault();
        logoutCurrentUser();
    });

    populateProfileForm();
    renderAvatarPresets();
    renderProfileAvatar();
    renderFinancialSummary();
    renderMilestones();

    document.getElementById("profileForm").addEventListener("submit", saveProfile);
    document.getElementById("preferencesForm").addEventListener("submit", savePreferences);
    document.getElementById("passwordForm").addEventListener("submit", changePassword);
    document.getElementById("avatarUpload").addEventListener("change", uploadAvatar);
    document.getElementById("exportCsvBtn").addEventListener("click", exportTransactionsCsv);
    document.getElementById("exportJsonBtn").addEventListener("click", exportBackup);
    document.getElementById("importBackupBtn").addEventListener("click", reviewBackup);
    document.getElementById("confirmImportBtn").addEventListener("click", restoreBackup);
    document.getElementById("confirmResetBtn").addEventListener("click", resetFinancialData);
    document.getElementById("confirmDeleteBtn").addEventListener("click", deleteAccount);
    document.getElementById("deleteConfirmation").addEventListener("input", updateDeleteButton);

    document.querySelectorAll("[data-password-target]").forEach(function (button) {
        button.addEventListener("click", togglePasswordVisibility);
    });
}

function populateProfileForm() {
    const profile = profileData.profile || {};
    document.getElementById("fullName").value = profile.fullName || profileUser.username;
    document.getElementById("username").value = profileUser.username;
    document.getElementById("email").value = profile.email || "";
    document.getElementById("bio").value = profile.bio || "";
    document.getElementById("currency").value = profile.currency || "RM";
    document.getElementById("defaultTheme").value =
        profile.theme === "light" ? "light" : "dark";
    document.getElementById("profileDisplayName").textContent =
        profile.fullName || profileUser.username;
    document.getElementById("profileHandle").textContent = "@" + profileUser.username;
}

function renderAvatarPresets() {
    const container = document.getElementById("avatarPresets");
    container.replaceChildren();

    PROFILE_AVATARS.forEach(function (avatar) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "profile-avatar-option";
        button.dataset.avatar = avatar.id;
        button.setAttribute("aria-label", avatar.label + " avatar");
        button.setAttribute("aria-pressed", String(selectedAvatar === avatar.id));
        button.innerHTML = '<i class="bi ' + avatar.icon + '" aria-hidden="true"></i>';
        button.addEventListener("click", function () {
            selectedAvatar = avatar.id;
            document.getElementById("avatarUpload").value = "";
            renderAvatarPresets();
            renderProfileAvatar();
        });
        container.appendChild(button);
    });
}

function renderProfileAvatar() {
    const avatar = document.getElementById("profileAvatar");
    avatar.replaceChildren();

    if (typeof selectedAvatar === "string" && selectedAvatar.indexOf("data:image/jpeg;base64,") === 0) {
        const image = document.createElement("img");
        image.src = selectedAvatar;
        image.alt = "Your profile picture";
        avatar.appendChild(image);
        document.querySelectorAll(".profile-avatar-option").forEach(function (button) {
            button.setAttribute("aria-pressed", "false");
        });
        return;
    }

    const preset = PROFILE_AVATARS.find(function (item) {
        return item.id === selectedAvatar;
    }) || PROFILE_AVATARS[5];
    selectedAvatar = preset.id;
    const icon = document.createElement("i");
    icon.className = "bi " + preset.icon;
    icon.setAttribute("aria-hidden", "true");
    avatar.appendChild(icon);
    document.querySelectorAll(".profile-avatar-option").forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.dataset.avatar === preset.id));
    });
}

function uploadAvatar(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type || file.type.indexOf("image/") !== 0) {
        showProfileMessage("Choose a supported image file.", "danger");
        event.target.value = "";
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        showProfileMessage("Choose an image smaller than 10 MB.", "danger");
        event.target.value = "";
        return;
    }

    const reader = new FileReader();
    reader.onerror = function () {
        showProfileMessage("The selected image could not be read.", "danger");
        event.target.value = "";
    };
    reader.onload = function () {
        const image = new Image();
        image.onerror = function () {
            showProfileMessage("The selected image could not be decoded.", "danger");
            event.target.value = "";
        };
        image.onload = function () {
            const canvas = document.createElement("canvas");
            const scale = Math.min(1, 200 / Math.max(image.naturalWidth, image.naturalHeight));
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext("2d");
            if (!context) {
                showProfileMessage("Image processing is unavailable in this browser.", "danger");
                event.target.value = "";
                return;
            }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            let compressed;
            try {
                let quality = 0.82;
                compressed = canvas.toDataURL("image/jpeg", quality);
                while (compressed.length > 180000 && quality > 0.35) {
                    quality -= 0.12;
                    compressed = canvas.toDataURL("image/jpeg", quality);
                }
            } catch (error) {
                console.error("Image compression failed:", error);
                showProfileMessage("The selected image could not be compressed.", "danger");
                event.target.value = "";
                return;
            }
            if (compressed.length > 180000) {
                showProfileMessage("This image is too large to safely store. Choose a smaller image.", "danger");
                event.target.value = "";
                return;
            }

            selectedAvatar = compressed;
            renderAvatarPresets();
            renderProfileAvatar();
        };
        image.src = reader.result;
    };
    reader.readAsDataURL(file);
}

function saveProfile(event) {
    event.preventDefault();
    const profile = {
        fullName: document.getElementById("fullName").value.trim(),
        email: document.getElementById("email").value.trim(),
        bio: document.getElementById("bio").value.trim(),
        avatar: selectedAvatar
    };

    if (!profile.fullName) {
        showProfileMessage("Please enter your full name.", "danger");
        return;
    }
    if (!saveCurrentUserProfile(profile)) {
        showProfileMessage("Your profile could not be saved. Check available device storage and try again.", "danger");
        return;
    }

    profileData = getCurrentUserFinancialData();
    document.getElementById("profileDisplayName").textContent = profile.fullName;
    showProfileMessage("Profile details saved.", "success");
}

function savePreferences(event) {
    event.preventDefault();
    const theme = document.getElementById("defaultTheme").value;
    const currency = document.getElementById("currency").value;
    if (!["dark", "light"].includes(theme) ||
        !["RM", "USD", "SGD", "EUR", "GBP"].includes(currency)) {
        showProfileMessage("Choose a valid currency and theme preference.", "danger");
        return;
    }
    if (!saveCurrentUserProfile({ currency: currency, theme: theme })) {
        showProfileMessage("Your preferences could not be saved. Check available device storage and try again.", "danger");
        return;
    }

    profileData = getCurrentUserFinancialData();
    document.documentElement.setAttribute("data-theme", theme);
    updateThemeToggleButtons(theme);
    showProfileMessage("Currency and theme preferences saved.", "success");
}

function changePassword(event) {
    event.preventDefault();
    updatePassword();
}

async function updatePassword() {
    const currentPassword = document.getElementById("currentPassword").value;
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmNewPassword").value;

    if (newPassword.length < 8) {
        showProfileMessage("Your new password must contain at least 8 characters.", "danger");
        return;
    }
    if (newPassword !== confirmPassword) {
        showProfileMessage("The new password and confirmation do not match.", "danger");
        return;
    }
    if (newPassword === currentPassword) {
        showProfileMessage("Choose a new password that differs from your current password.", "danger");
        return;
    }

    const currentHash = await hashPassword(currentPassword);
    const passwordMatches =
        (profileUser.passwordHash && profileUser.passwordHash === currentHash) ||
        (profileUser.password && profileUser.password === currentPassword);
    if (!passwordMatches) {
        showProfileMessage("Current password is incorrect.", "danger");
        return;
    }

    try {
        const users = getUsers();
        const userIndex = users.findIndex(function (user) {
            return user.username.toLowerCase() === profileUser.username.toLowerCase();
        });
        if (userIndex === -1) {
            showProfileMessage("Your account could not be found. Sign in again and retry.", "danger");
            return;
        }
        users[userIndex].passwordHash = await hashPassword(newPassword);
        delete users[userIndex].password;
        saveUsers(users);
        profileUser = users[userIndex];
        document.getElementById("passwordForm").reset();
        showProfileMessage("Password updated successfully.", "success");
    } catch (error) {
        console.error("Password update failed:", error);
        showProfileMessage("Your password could not be updated. Check available device storage and try again.", "danger");
    }
}

function togglePasswordVisibility(event) {
    const button = event.currentTarget;
    const input = document.getElementById(button.dataset.passwordTarget);
    const showing = input.type === "password";
    input.type = showing ? "text" : "password";
    button.setAttribute("aria-label", showing ? "Hide password" : "Show password");
    button.innerHTML = '<i class="bi ' + (showing ? "bi-eye-slash" : "bi-eye") + '" aria-hidden="true"></i>';
}

function renderFinancialSummary() {
    const transactions = Array.isArray(profileData.transactions) ? profileData.transactions : [];
    const income = transactions.reduce(function (total, transaction) {
        return transaction.type === "Income" ? total + (Number(transaction.amount) || 0) : total;
    }, 0);
    const expenses = transactions.reduce(function (total, transaction) {
        return transaction.type === "Expense" ? total + (Number(transaction.amount) || 0) : total;
    }, 0);
    const rate = income > 0 ? ((income - expenses) / income) * 100 : 0;
    const savingsRate = document.getElementById("savingsRate");

    document.getElementById("transactionCount").textContent = transactions.length.toLocaleString();
    document.getElementById("memberSince").textContent = formatMemberDate(profileUser.createdAt);
    savingsRate.textContent = rate.toFixed(1) + "%";
    savingsRate.classList.toggle("profile-negative", rate < 0);
    renderBudgetStatus(profileData.dailyBudgetPlan);
}

function formatMemberDate(value) {
    if (!value) return "Unknown";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Unknown"
        : date.toLocaleDateString("en-MY", { month: "short", year: "numeric" });
}

function renderBudgetStatus(plan) {
    const label = document.getElementById("budgetStreak");
    const sub = document.getElementById("budgetStreakSub");
    if (!plan || !plan.startDate || !plan.endDate) {
        label.textContent = "No plan";
        sub.textContent = "Create a daily budget plan";
        return;
    }

    const today = localDateString(new Date());
    if (today < plan.startDate) {
        label.textContent = "Starts soon";
        sub.textContent = "Plan starts " + formatMemberDate(plan.startDate);
        return;
    }
    if (today > plan.endDate) {
        label.textContent = "Plan ended";
        sub.textContent = "Daily plan period is complete";
        return;
    }

    const entries = Array.isArray(plan.entries) ? plan.entries : [];
    const dates = Array.from(new Set(entries.map(function (entry) {
        return entry.date;
    }).filter(function (date) {
        return typeof date === "string" && date <= today && date >= plan.startDate;
    }))).sort();

    let streak = 0;
    if (dates.length) {
        const yesterday = localDateString(new Date(Date.now() - 86400000));
        if (dates[dates.length - 1] === today || dates[dates.length - 1] === yesterday) {
            let expected = new Date(dates[dates.length - 1] + "T12:00:00");
            streak = 1;
            for (let index = dates.length - 2; index >= 0; index--) {
                expected.setDate(expected.getDate() - 1);
                if (dates[index] !== localDateString(expected)) break;
                streak++;
            }
        }
    }

    label.textContent = streak ? streak + " day streak" : "Active plan";
    sub.textContent = streak ? "Consecutive daily spending logs" : "No current spending streak";
}

function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
}

function renderMilestones() {
    const transactions = Array.isArray(profileData.transactions) ? profileData.transactions : [];
    const income = transactions.reduce(function (total, item) {
        return item.type === "Income" ? total + (Number(item.amount) || 0) : total;
    }, 0);
    const expenses = transactions.reduce(function (total, item) {
        return item.type === "Expense" ? total + (Number(item.amount) || 0) : total;
    }, 0);
    const milestones = [
        { title: "First Step", detail: "Log your first transaction.", icon: "bi-flag-fill", unlocked: transactions.length >= 1 },
        { title: "Goal Setter", detail: "Create a savings goal.", icon: "bi-bullseye", unlocked: Boolean(profileData.savingsGoal) },
        { title: "Budget Master", detail: "Log 10 or more transactions.", icon: "bi-trophy-fill", unlocked: transactions.length >= 10 },
        { title: "Smart Planner", detail: "Create a daily budget plan.", icon: "bi-calendar2-check-fill", unlocked: Boolean(profileData.dailyBudgetPlan) },
        { title: "Saver Pro", detail: "Reach a positive net balance.", icon: "bi-piggy-bank-fill", unlocked: income - expenses > 0 }
    ];
    const container = document.getElementById("milestoneList");
    container.replaceChildren();

    milestones.forEach(function (milestone) {
        const column = document.createElement("div");
        column.className = "col-12 col-sm-6 col-lg";
        const badge = document.createElement("div");
        badge.className = "profile-milestone" + (milestone.unlocked ? " is-unlocked" : "");
        const icon = document.createElement("i");
        icon.className = "bi " + milestone.icon;
        icon.setAttribute("aria-hidden", "true");
        const title = document.createElement("h3");
        title.textContent = milestone.title;
        const detail = document.createElement("p");
        detail.textContent = milestone.detail;
        const state = document.createElement("span");
        state.textContent = milestone.unlocked ? "Unlocked" : "Locked";
        badge.append(icon, title, detail, state);
        column.appendChild(badge);
        container.appendChild(column);
    });
}

function exportTransactionsCsv() {
    const transactions = Array.isArray(profileData.transactions) ? profileData.transactions : [];
    const rows = [["Date", "Type", "Category", "Description", "Amount"]];
    transactions.forEach(function (transaction) {
        rows.push([
            transaction.date || "",
            transaction.type || "",
            transaction.category || "",
            transaction.description || "",
            Number(transaction.amount) || 0
        ]);
    });
    const csv = "\uFEFF" + rows.map(function (row) {
        return row.map(csvCell).join(",");
    }).join("\r\n");
    downloadFile(csv, "fintrack-transactions-" + safeFilename(profileUser.username) + ".csv", "text/csv;charset=utf-8");
}

function csvCell(value) {
    let text = String(value == null ? "" : value);
    if (/^[\t\r ]*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
}

function exportBackup() {
    const backup = {
        app: "FinTrack",
        version: 1,
        exportedAt: new Date().toISOString(),
        username: profileUser.username,
        profile: profileData.profile || {},
        transactions: profileData.transactions || [],
        budgets: profileData.budgets || [],
        savingsGoal: profileData.savingsGoal || null,
        dailyBudgetPlan: profileData.dailyBudgetPlan || null
    };
    downloadFile(JSON.stringify(backup, null, 2),
        "fintrack-backup-" + safeFilename(profileUser.username) + ".json",
        "application/json");
}

function safeFilename(value) {
    return String(value || "user").replace(/[^a-z0-9_-]/gi, "_");
}

function downloadFile(contents, filename, contentType) {
    const url = URL.createObjectURL(new Blob([contents], { type: contentType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 1000);
}

async function reviewBackup() {
    const fileInput = document.getElementById("backupFile");
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
        showDataMessage("Choose a FinTrack JSON backup file first.", "danger");
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showDataMessage("The backup file is too large. Maximum size is 5 MB.", "danger");
        return;
    }

    try {
        const contents = await readFileAsText(file);
        const parsed = JSON.parse(contents);
        pendingBackup = validateBackup(parsed);
        document.getElementById("importUsername").textContent = profileUser.username;
        document.getElementById("importSummary").textContent =
            pendingBackup.transactions.length + " transactions, " +
            pendingBackup.budgets.length + " monthly budgets, " +
            (pendingBackup.dailyBudgetPlan ? "a daily budget plan" : "no daily budget plan");
        document.getElementById("importModalError").classList.add("d-none");
        bootstrap.Modal.getOrCreateInstance(document.getElementById("importModal")).show();
        document.getElementById("dataMessage").classList.add("d-none");
    } catch (error) {
        pendingBackup = null;
        console.error("Backup validation failed:", error);
        showDataMessage(error.message || "This file is not a valid FinTrack backup.", "danger");
    }
}

function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () {
            resolve(String(reader.result || ""));
        };
        reader.onerror = function () {
            reject(new Error("The backup file could not be read."));
        };
        reader.readAsText(file);
    });
}

function validateBackup(backup) {
    if (!backup || typeof backup !== "object" || Array.isArray(backup) ||
        backup.app !== "FinTrack" || backup.version !== 1) {
        throw new Error("This is not a supported FinTrack backup file.");
    }
    if (!Array.isArray(backup.transactions) || !Array.isArray(backup.budgets) ||
        !("savingsGoal" in backup) || !("dailyBudgetPlan" in backup) ||
        !backup.profile || typeof backup.profile !== "object" || Array.isArray(backup.profile)) {
        throw new Error("The backup is missing required profile or financial data.");
    }

    const transactions = backup.transactions.map(function (item) {
        if (!item || typeof item !== "object" ||
            !["Income", "Expense"].includes(item.type) ||
            !isValidDateString(item.date) ||
            !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0 ||
            typeof item.category !== "string") {
            throw new Error("The backup contains an invalid transaction.");
        }
        return {
            id: typeof item.id === "number" && Number.isFinite(item.id)
                ? item.id
                : typeof item.id === "string"
                    ? item.id.replace(/[^a-z0-9_-]/gi, "").slice(0, 80)
                    : "",
            type: item.type,
            date: item.date,
            description: safeText(item.description, 200),
            category: safeText(item.category, 80),
            amount: Number(item.amount),
            createdAt: safeText(item.createdAt, 50)
        };
    });

    const budgets = backup.budgets.map(function (item) {
        if (!item || typeof item !== "object" || typeof item.category !== "string" ||
            !Number.isFinite(Number(item.limit || item.budget)) ||
            Number(item.limit || item.budget) < 0) {
            throw new Error("The backup contains an invalid monthly budget.");
        }
        return {
            category: safeText(item.category, 80),
            limit: Number(item.limit || item.budget),
            spent: Number.isFinite(Number(item.spent)) ? Number(item.spent) : 0
        };
    });

    const savingsGoal = backup.savingsGoal == null ? null : backup.savingsGoal;
    if (savingsGoal && (typeof savingsGoal !== "object" || Array.isArray(savingsGoal) ||
        !Number.isFinite(Number(savingsGoal.target)) ||
        Number(savingsGoal.target) <= 0 ||
        !Number.isFinite(Number(savingsGoal.saved)) ||
        Number(savingsGoal.saved) < 0)) {
        throw new Error("The backup contains an invalid savings goal.");
    }
    const cleanGoal = savingsGoal ? {
        name: safeText(savingsGoal.name, 80),
        target: Number(savingsGoal.target),
        saved: Number(savingsGoal.saved)
    } : null;

    const dailyBudgetPlan = backup.dailyBudgetPlan == null ? null : backup.dailyBudgetPlan;
    if (dailyBudgetPlan && (typeof dailyBudgetPlan !== "object" || Array.isArray(dailyBudgetPlan) ||
        !Number.isFinite(Number(dailyBudgetPlan.totalBudget)) ||
        Number(dailyBudgetPlan.totalBudget) <= 0 ||
        !isValidDateString(dailyBudgetPlan.startDate) ||
        !isValidDateString(dailyBudgetPlan.endDate) ||
        dailyBudgetPlan.endDate < dailyBudgetPlan.startDate ||
        !Array.isArray(dailyBudgetPlan.entries) ||
        (dailyBudgetPlan.topUps !== undefined && !Array.isArray(dailyBudgetPlan.topUps)))) {
        throw new Error("The backup contains an invalid daily budget plan.");
    }
    const cleanPlan = dailyBudgetPlan ? {
        totalBudget: Number(dailyBudgetPlan.totalBudget),
        startDate: dailyBudgetPlan.startDate,
        endDate: dailyBudgetPlan.endDate,
        totalDays: Number(dailyBudgetPlan.totalDays) || 0,
        entries: dailyBudgetPlan.entries.map(function (entry, index) {
            if (!entry || !isValidDateString(entry.date) ||
                !Number.isFinite(Number(entry.amount)) || Number(entry.amount) < 0) {
                throw new Error("The backup contains an invalid daily budget entry.");
            }
            return {
                id: typeof entry.id === "string"
                    ? entry.id.replace(/[^a-z0-9_-]/gi, "").slice(0, 80)
                    : "db_import_" + index,
                date: entry.date,
                amount: Number(entry.amount),
                note: safeText(entry.note, 100)
            };
        }),
        topUps: (dailyBudgetPlan.topUps || []).map(function (item, index) {
            if (!item || !isValidDateString(item.date) ||
                !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0) {
                throw new Error("The backup contains an invalid daily budget top-up.");
            }
            return {
                id: typeof item.id === "string"
                    ? item.id.replace(/[^a-z0-9_-]/gi, "").slice(0, 80)
                    : "topup_import_" + index,
                date: item.date,
                amount: Number(item.amount),
                note: safeText(item.note, 100) || "Top-Up / Allowance"
            };
        })
    } : null;

    const profile = backup.profile;
    const allowedCurrencies = ["RM", "USD", "SGD", "EUR", "GBP"];
    const avatarIsPreset = PROFILE_AVATARS.some(function (item) {
        return item.id === profile.avatar;
    });
    const avatarIsImage = typeof profile.avatar === "string" &&
        profile.avatar.indexOf("data:image/jpeg;base64,") === 0 &&
        profile.avatar.length <= 180000;
    return {
        transactions: transactions,
        budgets: budgets,
        savingsGoal: cleanGoal,
        dailyBudgetPlan: cleanPlan,
        profile: {
            fullName: safeText(profile.fullName, 80),
            email: safeText(profile.email, 120),
            bio: safeText(profile.bio, 240),
            currency: allowedCurrencies.includes(profile.currency) ? profile.currency : "RM",
            theme: profile.theme === "light" ? "light" : "dark",
            avatar: avatarIsPreset || avatarIsImage ? profile.avatar : "person"
        }
    };
}

function safeText(value, maxLength) {
    return typeof value === "string" ? value.slice(0, maxLength) : "";
}

function isValidDateString(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return !Number.isNaN(date.getTime()) && localDateString(date) === value;
}

function restoreBackup() {
    if (!pendingBackup) return;
    const restored = Object.assign({}, pendingBackup, { profile: pendingBackup.profile });
    if (!saveCurrentUserFinancialData(restored)) {
        const errorBox = document.getElementById("importModalError");
        errorBox.textContent = "The backup could not be restored. Check available device storage and try again.";
        errorBox.classList.remove("d-none");
        return;
    }

    profileData = getCurrentUserFinancialData();
    selectedAvatar = profileData.profile.avatar;
    populateProfileForm();
    renderAvatarPresets();
    renderProfileAvatar();
    renderFinancialSummary();
    renderMilestones();
    const theme = profileData.profile.theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    updateThemeToggleButtons(theme);
    bootstrap.Modal.getOrCreateInstance(document.getElementById("importModal")).hide();
    document.getElementById("backupFile").value = "";
    pendingBackup = null;
    showDataMessage("Backup restored successfully.", "success");
}

function resetFinancialData() {
    const current = getCurrentUserFinancialData();
    const empty = createEmptyFinancialData();
    empty.profile = current.profile || {};
    if (!saveCurrentUserFinancialData(empty)) {
        showModalMessage("resetModalError", "Financial data could not be reset. Check available device storage and try again.");
        return;
    }

    profileData = getCurrentUserFinancialData();
    renderFinancialSummary();
    renderMilestones();
    bootstrap.Modal.getOrCreateInstance(document.getElementById("resetModal")).hide();
    showProfileMessage("Financial records were reset. Your account and profile remain unchanged.", "success");
}

function updateDeleteButton() {
    document.getElementById("confirmDeleteBtn").disabled =
        document.getElementById("deleteConfirmation").value !== "DELETE";
}

function deleteAccount() {
    if (document.getElementById("deleteConfirmation").value !== "DELETE") return;
    const key = getUserDataKey(profileUser.username);
    const users = getUsers().filter(function (user) {
        return user.username.toLowerCase() !== profileUser.username.toLowerCase();
    });
    try {
        saveUsers(users);
        localStorage.removeItem(key);
        sessionStorage.clear();
        window.location.replace("index.html");
    } catch (error) {
        console.error("Account deletion failed:", error);
        showModalMessage("deleteModalError", "The account could not be deleted. Check available device storage and try again.");
    }
}

function showModalMessage(elementId, message) {
    const element = document.getElementById(elementId);
    element.textContent = message;
    element.classList.remove("d-none");
}

function showProfileMessage(message, type) {
    showMessage(document.getElementById("profileMessage"), message, type);
}

function showDataMessage(message, type) {
    showMessage(document.getElementById("dataMessage"), message, type);
}

function showMessage(element, message, type) {
    element.textContent = message;
    element.className = "alert alert-" + type + " mb-4";
    element.classList.remove("d-none");
    if (type === "success") {
        window.setTimeout(function () {
            element.classList.add("d-none");
        }, 4000);
    }
}
