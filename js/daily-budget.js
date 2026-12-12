document.addEventListener("DOMContentLoaded", function () {
    const logoutLink = document.getElementById("logoutLink");
    if (logoutLink) {
        logoutLink.addEventListener("click", function (e) {
            e.preventDefault();
            logoutCurrentUser();
        });
    }

    setupPlanModalEvents();
    setupExpenseFormEvents();
    setupTopUpFormEvents();
    renderDailyBudgetPage();
});

function formatRM(amount) {
    const num = Number(amount) || 0;
    const profile = getCurrentUserFinancialData().profile || {};
    const currency = profile.currency || "RM";
    const currencyCode = currency === "RM" ? "MYR" : currency;
    return new Intl.NumberFormat("en-MY", {
        style: "currency",
        currency: currencyCode,
        minimumFractionDigits: 2
    }).format(num);
}

function getTodayDateStr() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function parseLocalDate(dateStr) {
    const parts = dateStr.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatDisplayDate(dateStr) {
    if (!dateStr) return "-";
    const d = parseLocalDate(dateStr);
    return d.toLocaleDateString("en-MY", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function calculateInclusiveDays(startStr, endStr) {
    const start = parseLocalDate(startStr);
    const end = parseLocalDate(endStr);
    const diffMs = end - start;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

function addDaysToDateStr(dateStr, daysToAdd) {
    const d = parseLocalDate(dateStr);
    d.setDate(d.getDate() + daysToAdd);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function setupPlanModalEvents() {
    const planForm = document.getElementById("createPlanForm");
    const totalInput = document.getElementById("planTotalBudget");
    const startInput = document.getElementById("planStartDate");
    const endInput = document.getElementById("planEndDate");
    const previewText = document.getElementById("planPreviewText");
    const modalEl = document.getElementById("createPlanModal");

    if (modalEl) {
        modalEl.addEventListener("show.bs.modal", function () {
            const existingPlan = getDailyBudgetPlan();
            const alertBox = document.getElementById("planFormAlert");
            if (alertBox) alertBox.classList.add("d-none");

            if (existingPlan) {
                totalInput.value = existingPlan.totalBudget;
                startInput.value = existingPlan.startDate;
                endInput.value = existingPlan.endDate;
            } else {
                totalInput.value = "";
                startInput.value = getTodayDateStr();
                endInput.value = addDaysToDateStr(getTodayDateStr(), 13);
            }
            updatePlanPreview();
        });
    }

    function updatePlanPreview() {
        const total = parseFloat(totalInput.value);
        const start = startInput.value;
        const end = endInput.value;

        if (!isNaN(total) && total > 0 && start && end) {
            const days = calculateInclusiveDays(start, end);
            if (days >= 1) {
                const daily = total / days;
                previewText.textContent = `${days} day${days > 1 ? "s" : ""} • ${formatRM(daily)} / day`;
                return;
            }
        }
        previewText.textContent = "Enter valid budget and dates to preview";
    }

    totalInput.addEventListener("input", updatePlanPreview);
    startInput.addEventListener("change", updatePlanPreview);
    endInput.addEventListener("change", updatePlanPreview);

    planForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const alertBox = document.getElementById("planFormAlert");
        const totalBudget = parseFloat(totalInput.value);
        const startDate = startInput.value;
        const endDate = endInput.value;

        if (isNaN(totalBudget) || totalBudget <= 0) {
            showAlert(alertBox, "Please enter a valid total budget greater than RM0.00.", "danger");
            return;
        }

        if (!startDate || !endDate) {
            showAlert(alertBox, "Please select both start date and end date.", "danger");
            return;
        }

        const totalDays = calculateInclusiveDays(startDate, endDate);
        if (totalDays < 1) {
            showAlert(alertBox, "End date must be on or after the start date.", "danger");
            return;
        }

        const newPlan = {
            totalBudget: Number(totalBudget.toFixed(2)),
            startDate: startDate,
            endDate: endDate,
            totalDays: totalDays,
            entries: [],
            topUps: []
        };

        saveDailyBudgetPlan(newPlan);

        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();

        renderDailyBudgetPage();
    });
}

function setupExpenseFormEvents() {
    const expenseForm = document.getElementById("dailyExpenseForm");
    if (!expenseForm) return;

    expenseForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const plan = getDailyBudgetPlan();
        const alertBox = document.getElementById("expenseAlert");

        if (!plan) {
            showAlert(alertBox, "Please create a daily budget plan first.", "danger");
            return;
        }

        const dateVal = document.getElementById("expenseDateInput").value;
        const amountVal = parseFloat(document.getElementById("expenseAmountInput").value);
        const noteVal = document.getElementById("expenseNoteInput").value.trim();

        if (!dateVal) {
            showAlert(alertBox, "Please choose a valid date.", "danger");
            return;
        }

        if (dateVal < plan.startDate || dateVal > plan.endDate) {
            showAlert(
                alertBox,
                `Date must be between ${formatDisplayDate(plan.startDate)} and ${formatDisplayDate(plan.endDate)}.`,
                "danger"
            );
            return;
        }

        if (isNaN(amountVal) || amountVal <= 0) {
            showAlert(alertBox, "Please enter an amount greater than RM0.00.", "danger");
            return;
        }

        const newEntry = {
            id: "db_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
            date: dateVal,
            amount: Number(amountVal.toFixed(2)),
            note: noteVal || "Daily Expense"
        };

        if (!Array.isArray(plan.entries)) {
            plan.entries = [];
        }
        plan.entries.push(newEntry);
        saveDailyBudgetPlan(plan);

        document.getElementById("expenseAmountInput").value = "";
        document.getElementById("expenseNoteInput").value = "";
        showAlert(alertBox, "Daily spending recorded and rolling budget updated!", "success");

        renderDailyBudgetPage();
    });
}

function setupTopUpFormEvents() {
    const form = document.getElementById("addFundsForm");
    const modalEl = document.getElementById("addFundsModal");
    if (!form || !modalEl) return;

    modalEl.addEventListener("show.bs.modal", function () {
        form.reset();
        document.getElementById("topUpDateInput").value = getTodayDateStr();
        document.getElementById("topUpNoteInput").value = "Top-Up / Allowance";
        const profile = getCurrentUserFinancialData().profile || {};
        document.getElementById("topUpCurrencyLabel").textContent = profile.currency || "RM";
        document.getElementById("topUpFormAlert").classList.add("d-none");
    });

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        const plan = getDailyBudgetPlan();
        const alertBox = document.getElementById("topUpFormAlert");
        const amount = parseFloat(document.getElementById("topUpAmountInput").value);
        const note = document.getElementById("topUpNoteInput").value.trim();
        const date = document.getElementById("topUpDateInput").value;

        if (!plan) {
            showAlert(alertBox, "Please create a daily budget plan first.", "danger");
            return;
        }
        if (!date) {
            showAlert(alertBox, "Please choose a valid date.", "danger");
            return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            showAlert(alertBox, "Please enter an amount greater than RM0.00.", "danger");
            return;
        }

        if (!Array.isArray(plan.topUps)) {
            plan.topUps = [];
        }
        plan.topUps.push({
            id: "topup_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
            amount: Number(amount.toFixed(2)),
            note: note || "Top-Up / Allowance",
            date: date
        });
        saveDailyBudgetPlan(plan);

        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
        renderDailyBudgetPage();
    });
}

function showAlert(el, message, type) {
    if (!el) return;
    el.className = `alert alert-${type} py-2 px-3 mb-3 small fw-semibold`;
    el.textContent = message;
    el.classList.remove("d-none");
    if (type === "success") {
        setTimeout(() => {
            el.classList.add("d-none");
        }, 3000);
    }
}

function calculateRollingMetrics(plan) {
    const totalDays = calculateInclusiveDays(plan.startDate, plan.endDate);
    const initialDailyBudget = plan.totalBudget / totalDays;
    const entries = Array.isArray(plan.entries) ? [...plan.entries] : [];
    const topUps = Array.isArray(plan.topUps) ? plan.topUps : [];
    const sumOfTopUps = topUps.reduce((sum, item) => {
        return sum + Math.round((Number(item.amount) || 0) * 100);
    }, 0) / 100;
    const effectiveTotalBudget = Number(plan.totalBudget) + sumOfTopUps;

    const spentByDate = {};
    let totalSpent = 0;

    entries.forEach(item => {
        const amt = Number(item.amount) || 0;
        totalSpent += amt;
        spentByDate[item.date] = (spentByDate[item.date] || 0) + amt;
    });

    const today = getTodayDateStr();
    const isExpired = today > plan.endDate;

    let runningBalance = effectiveTotalBudget;
    const dailySnapshot = {};

    for (let i = 0; i < totalDays; i++) {
        const currentDate = addDaysToDateStr(plan.startDate, i);
        const daysLeftIncludingToday = totalDays - i;
        const limitForThisDay = runningBalance > 0 ? runningBalance / daysLeftIncludingToday : 0;
        const spentThisDay = spentByDate[currentDate] || 0;

        let status = "Within Budget";
        if (spentThisDay > limitForThisDay + 0.009) {
            status = "Over Budget";
        } else if (spentThisDay < limitForThisDay - 0.009) {
            status = "Under Budget";
        }

        dailySnapshot[currentDate] = {
            date: currentDate,
            dailyLimit: limitForThisDay,
            spent: spentThisDay,
            status: status,
            balanceBefore: runningBalance,
            balanceAfter: runningBalance - spentThisDay
        };

        runningBalance -= spentThisDay;
    }

    const remainingBalance = effectiveTotalBudget - totalSpent;

    let activeReferenceDate = today;
    if (today < plan.startDate) {
        activeReferenceDate = plan.startDate;
    } else if (today > plan.endDate) {
        activeReferenceDate = plan.endDate;
    }

    const daysElapsedBeforeRef = calculateInclusiveDays(plan.startDate, activeReferenceDate) - 1;
    let remainingDays = totalDays - daysElapsedBeforeRef;
    if (isExpired) {
        remainingDays = 0;
    }

    let currentDailyBudget = 0;
    if (!isExpired && remainingBalance > 0 && remainingDays > 0) {
        currentDailyBudget = remainingBalance / remainingDays;
    }

    const todaySpent = spentByDate[activeReferenceDate] || 0;
    const refLimit = dailySnapshot[activeReferenceDate] ? dailySnapshot[activeReferenceDate].dailyLimit : initialDailyBudget;

    let overallStatus = "Within Budget";
    if (remainingBalance < 0) {
        overallStatus = "Over Budget";
    } else if (todaySpent > refLimit + 0.009) {
        overallStatus = "Over Budget";
    } else if (todaySpent > 0 && todaySpent < refLimit - 0.009) {
        overallStatus = "Under Budget";
    }

    return {
        totalDays,
        initialDailyBudget,
        sumOfTopUps,
        effectiveTotalBudget,
        totalSpent,
        remainingBalance,
        remainingDays,
        currentDailyBudget,
        todaySpent,
        isExpired,
        overallStatus,
        dailySnapshot
    };
}

function renderDailyBudgetPage() {
    const plan = getDailyBudgetPlan();
    const emptySection = document.getElementById("emptyPlanSection");
    const activeContainer = document.getElementById("activePlanContainer");

    if (!plan) {
        emptySection.classList.remove("d-none");
        activeContainer.classList.add("d-none");

        document.getElementById("currentDailyBudget").textContent = "RM0.00";
        document.getElementById("initialDailySub").textContent = "Initial: RM0.00 / day";
        document.getElementById("remainingBalance").textContent = "RM0.00";
        document.getElementById("totalBudgetSub").textContent = "Out of RM0.00 total budget";
        document.getElementById("totalDailySpent").textContent = "RM0.00";
        document.getElementById("spentPercentSub").textContent = "0% of budget used";
        document.getElementById("remainingDays").textContent = "0 Days";
        document.getElementById("totalDaysSub").textContent = "Out of 0 total days";
        return;
    }

    emptySection.classList.add("d-none");
    activeContainer.classList.remove("d-none");

    const metrics = calculateRollingMetrics(plan);

    document.getElementById("currentDailyBudget").textContent = formatRM(metrics.currentDailyBudget);
    document.getElementById("initialDailySub").textContent = `Initial: ${formatRM(metrics.initialDailyBudget)} / day`;

    const remEl = document.getElementById("remainingBalance");
    remEl.textContent = formatRM(metrics.remainingBalance);
    remEl.className = metrics.remainingBalance < 0 ? "stat-value sv-expense" : "stat-value sv-balance";
    document.getElementById("totalBudgetSub").textContent =
        `Base: ${formatRM(plan.totalBudget)} + Added: ${formatRM(metrics.sumOfTopUps)}`;

    document.getElementById("totalDailySpent").textContent = formatRM(metrics.totalSpent);
    const pctUsed = metrics.effectiveTotalBudget > 0
        ? Math.min(100, (metrics.totalSpent / metrics.effectiveTotalBudget) * 100)
        : 0;
    document.getElementById("spentPercentSub").textContent = `${pctUsed.toFixed(1)}% of budget used`;

    document.getElementById("remainingDays").textContent = `${metrics.remainingDays} Day${metrics.remainingDays === 1 ? "" : "s"}`;
    document.getElementById("totalDaysSub").textContent = `Out of ${metrics.totalDays} total days`;

    document.getElementById("planPeriodTitle").textContent =
        `${formatDisplayDate(plan.startDate)} – ${formatDisplayDate(plan.endDate)} (${metrics.totalDays} Days)`;

    const statusBadge = document.getElementById("overallStatusBadge");
    statusBadge.textContent = metrics.overallStatus;
    if (metrics.overallStatus === "Over Budget") {
        statusBadge.className = "pill pill-expense";
    } else {
        statusBadge.className = "pill pill-income";
    }

    const expiredAlert = document.getElementById("expiredPlanAlert");
    const logBtn = document.getElementById("logExpenseBtn");
    const addFundsBtn = document.getElementById("addFundsBtn");
    if (metrics.isExpired) {
        expiredAlert.classList.remove("d-none");
        logBtn.disabled = true;
        addFundsBtn.disabled = true;
    } else {
        expiredAlert.classList.add("d-none");
        logBtn.disabled = false;
        addFundsBtn.disabled = false;
    }

    document.getElementById("progressBarLabel").textContent =
        `${formatRM(metrics.totalSpent)} / ${formatRM(metrics.effectiveTotalBudget)} (${pctUsed.toFixed(1)}%)`;

    const fillEl = document.getElementById("dailyProgressFill");
    fillEl.style.width = `${Math.min(100, pctUsed)}%`;
    fillEl.classList.remove("ok", "warn", "over");
    if (metrics.remainingBalance < 0 || pctUsed > 100) {
        fillEl.classList.add("over");
    } else if (pctUsed >= 80) {
        fillEl.classList.add("warn");
    } else {
        fillEl.classList.add("ok");
    }

    document.getElementById("pillStartDate").textContent = formatDisplayDate(plan.startDate);
    document.getElementById("pillEndDate").textContent = formatDisplayDate(plan.endDate);
    document.getElementById("pillInitialDaily").textContent = formatRM(metrics.initialDailyBudget);
    document.getElementById("pillTodaySpent").textContent = formatRM(metrics.todaySpent);

    const dateInput = document.getElementById("expenseDateInput");
    dateInput.min = plan.startDate;
    dateInput.max = plan.endDate;
    const today = getTodayDateStr();
    if (!dateInput.value || dateInput.value < plan.startDate || dateInput.value > plan.endDate) {
        if (today >= plan.startDate && today <= plan.endDate) {
            dateInput.value = today;
        } else {
            dateInput.value = plan.startDate;
        }
    }

    renderSpendingHistoryTable(plan, metrics.dailySnapshot);
    renderTopUpHistoryTable(plan);
}

function renderSpendingHistoryTable(plan, dailySnapshot) {
    const tbody = document.getElementById("dailyHistoryBody");
    const countLabel = document.getElementById("historyCountLabel");
    const entries = Array.isArray(plan.entries) ? [...plan.entries] : [];

    countLabel.textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;

    if (entries.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-msg">No daily spending recorded yet.</td></tr>`;
        return;
    }

    entries.sort((a, b) => b.date.localeCompare(a.date));

    tbody.innerHTML = entries.map(entry => {
        const snap = dailySnapshot[entry.date] || { dailyLimit: 0, status: "Within Budget" };
        const pillClass = snap.status === "Over Budget" ? "pill-expense" : "pill-income";

        return `
            <tr>
                <td class="txn-date">${formatDisplayDate(entry.date)}</td>
                <td class="txn-category">${escapeHtml(entry.note)}</td>
                <td class="val-limit">${formatRM(snap.dailyLimit)}</td>
                <td class="txn-amount amt-expense">${formatRM(entry.amount)}</td>
                <td><span class="pill ${pillClass}">${snap.status}</span></td>
                <td class="text-end">
                    <button type="button" class="btn-delete-txn" onclick="deleteDailyEntry('${entry.id}')" title="Delete entry" aria-label="Delete entry">
                        <i class="bi bi-trash3" aria-hidden="true"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

function renderTopUpHistoryTable(plan) {
    const tbody = document.getElementById("dailyTopUpBody");
    const countLabel = document.getElementById("topUpCountLabel");
    const topUps = Array.isArray(plan.topUps) ? [...plan.topUps] : [];

    countLabel.textContent = `${topUps.length} ${topUps.length === 1 ? "addition" : "additions"}`;
    if (topUps.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="empty-msg">No added funds recorded yet.</td></tr>`;
        return;
    }

    topUps.sort((a, b) => b.date.localeCompare(a.date));
    tbody.innerHTML = topUps.map(item => `
        <tr>
            <td class="txn-date">${formatDisplayDate(item.date)}</td>
            <td class="txn-category">${escapeHtml(item.note || "Top-Up / Allowance")}</td>
            <td class="txn-amount amt-income"><span class="pill pill-income me-1">+</span>${formatRM(item.amount)}</td>
            <td class="text-end">
                <button type="button" class="btn-delete-txn" onclick="deleteDailyTopUp('${item.id}')"
                    title="Delete added funds" aria-label="Delete added funds">
                    <i class="bi bi-trash3" aria-hidden="true"></i>
                </button>
            </td>
        </tr>
    `).join("");
}

function deleteDailyTopUp(topUpId) {
    const plan = getDailyBudgetPlan();
    if (!plan || !Array.isArray(plan.topUps)) return;

    plan.topUps = plan.topUps.filter(item => item.id !== topUpId);
    saveDailyBudgetPlan(plan);
    renderDailyBudgetPage();
}

function deleteDailyEntry(entryId) {
    const plan = getDailyBudgetPlan();
    if (!plan || !Array.isArray(plan.entries)) return;

    plan.entries = plan.entries.filter(item => item.id !== entryId);
    saveDailyBudgetPlan(plan);
    renderDailyBudgetPage();
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
