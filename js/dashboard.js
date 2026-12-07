/* ==========================================================================
   FinTrack - Dashboard Controller & Data Visualisation (dashboard.js)
   Deskripsi: Mengemas kini ringkasan kewangan, sasaran simpanan, carta
              perbelanjaan (Chart.js), dan senarai transaksi terkini.
   ========================================================================== */

// Pemboleh ubah global untuk menyimpan objek carta perbelanjaan
let expenseDoughnutChart = null;

/**
 * Fungsi utama untuk mengemas kini semua maklumat pada halaman Dashboard
 */
function updateDashboard() {
    // 1. Muatkan data kewangan terkini daripada localStorage
    if (typeof loadFinanceData === "function") {
        loadFinanceData();
    }

    // Paparkan nama pengguna yang sedang log masuk pada bahagian hero (Champagne Gold Light)
    if (typeof getCurrentUsername === "function") {
        const username = getCurrentUsername();
        if (username) {
            const heroSubtitle = document.querySelector(".dash-hero p");
            if (heroSubtitle) {
                heroSubtitle.innerHTML = `Welcome back, <strong style="color: #F5E9CC;">${username}</strong>! Every ringgit has a purpose. Track your progress and build a stronger financial future with FinTrack.`;
            }
        }
    }

    // 2. Kemas kini kad ringkasan kewangan (Jumlah Pendapatan, Perbelanjaan & Baki)
    const totalIncomeEl = document.getElementById("totalIncome");
    const totalExpensesEl = document.getElementById("totalExpenses");
    const balanceEl = document.getElementById("balance");

    if (totalIncomeEl) totalIncomeEl.textContent = formatCurrency(getTotalIncome());
    if (totalExpensesEl) totalExpensesEl.textContent = formatCurrency(getTotalExpenses());
    if (balanceEl) balanceEl.textContent = formatCurrency(getBalance());

    // 3. Kira dan kemas kini kemajuan sasaran simpanan (Savings Goal)
    const goal = (financeData && financeData.savingsGoal)
        ? financeData.savingsGoal
        : { name: "No active goal set", target: 0, saved: 0 };

    const goalSaved = Math.max(0, Number(goal.saved) || 0);
    const goalTarget = Math.max(0, Number(goal.target) || 0);

    let rawPercent = 0;
    if (goalTarget > 0) {
        rawPercent = (goalSaved / goalTarget) * 100;
    }
    const displayPercent = (goalTarget > 0) ? Math.min(Math.round(rawPercent), 100) : 0;
    const isCompleted = goalTarget > 0 && goalSaved >= goalTarget;

    const savingsProgress = document.getElementById("savingsProgress");
    const savingsDetails = document.getElementById("savingsDetails");
    const savingsProgress2 = document.getElementById("savingsProgress2");
    const savingsGoalName = document.getElementById("savingsGoalName");
    const savingsAmounts = document.getElementById("savingsAmounts");
    const savingsProgressFill = document.getElementById("savingsProgressFill");
    const savingsProgressBar = document.getElementById("savingsProgressBar");
    const remainingSavings = document.getElementById("remainingSavings");
    const savingsStatSaved = document.getElementById("savingsStatSaved");
    const savingsStatTarget = document.getElementById("savingsStatTarget");

    if (savingsProgress) {
        savingsProgress.textContent = displayPercent + "%";
    }
    if (savingsDetails) {
        savingsDetails.textContent = goalTarget > 0
            ? (formatCurrency(goalSaved) + " saved")
            : "RM0.00 saved";
    }

    if (savingsProgress2) {
        savingsProgress2.textContent = displayPercent + "%";
    }
    if (savingsGoalName) {
        savingsGoalName.textContent = goal.name || "No active goal set";
    }
    if (savingsAmounts) {
        savingsAmounts.textContent = goalTarget > 0
            ? (formatCurrency(goalSaved) + " of " + formatCurrency(goalTarget))
            : "RM0.00 of RM0.00";
    }

    // Kemas kini warna bar kemajuan mengikut tema Classic (Royal Blue -> Champagne Gold / Emerald)
    if (savingsProgressFill) {
        savingsProgressFill.style.width = displayPercent + "%";
        if (isCompleted) {
            savingsProgressFill.style.background = "linear-gradient(90deg, #2E7D5B 0%, #34D399 100%)";
        } else {
            savingsProgressFill.style.background = "linear-gradient(90deg, #2B4270 0%, #C5A059 100%)";
        }
    }
    if (savingsProgressBar) {
        savingsProgressBar.setAttribute("aria-valuenow", displayPercent);
    }

    if (remainingSavings) {
        if (goalTarget <= 0) {
            remainingSavings.textContent = "Set a savings goal to start tracking.";
            remainingSavings.className = "goal-remaining";
        } else if (isCompleted) {
            remainingSavings.textContent = "🎉 Congratulations! You have reached your savings goal.";
            remainingSavings.className = "goal-remaining text-success fw-bold";
        } else {
            const remaining = Math.max(0, goalTarget - goalSaved);
            remainingSavings.textContent = `${formatCurrency(remaining)} remaining to reach your goal.`;
            remainingSavings.className = "goal-remaining";
        }
    }

    if (savingsStatSaved) savingsStatSaved.textContent = formatCurrency(goalSaved);
    if (savingsStatTarget) savingsStatTarget.textContent = formatCurrency(goalTarget);

    // 4. Paparkan 5 transaksi terkini dalam jadual (Recent Transactions)
    const txnBody = document.getElementById("recentTransactions");
    if (txnBody) {
        const transactions = (financeData && Array.isArray(financeData.transactions))
            ? financeData.transactions
            : [];

        if (transactions.length === 0) {
            txnBody.innerHTML = `<tr><td colspan="4" class="text-center py-4" style="color: #8C9AB0;">No transactions yet. Add your first transaction to get started.</td></tr>`;
        } else {
            txnBody.innerHTML = "";
            const latestTxns = [...transactions]
                .sort((a, b) => {
                    const dateComparison = (b.date || "").localeCompare(a.date || "");
                    if (dateComparison !== 0) return dateComparison;
                    return (b.id || 0) - (a.id || 0);
                })
                .slice(0, 5);

            latestTxns.forEach(txn => {
                const row = document.createElement("tr");
                const isIncome = txn.type === "Income";

                row.innerHTML = `
                    <td class="txn-date">${escapeHtml(txn.date || "-")}</td>
                    <td class="txn-category">${escapeHtml(txn.category || "-")}</td>
                    <td>
                        <span class="pill ${isIncome ? 'pill-income' : 'pill-expense'}">
                            <i class="bi ${isIncome ? 'bi-arrow-down-short' : 'bi-arrow-up-short'}"></i>
                            ${txn.type || 'Expense'}
                        </span>
                    </td>
                    <td class="txn-amount ${isIncome ? 'txn-income' : 'txn-expense'}" style="text-align:right;">
                        ${formatCurrency(txn.amount)}
                    </td>
                `;

                txnBody.appendChild(row);
            });
        }
    }

    // 5. Jana carta pecahan perbelanjaan (Expense Breakdown Chart)
    renderExpenseChart();
}

/**
 * Lukis atau muat semula carta Doughnut untuk pecahan perbelanjaan mengikut kategori
 * (Menyesuaikan warna legenda dan sempadan secara dinamik untuk Light & Dark Mode)
 */
function renderExpenseChart() {
    const canvas = document.getElementById("expenseChart");
    if (!canvas || typeof Chart === "undefined") return;

    const isLightMode = document.documentElement.getAttribute("data-theme") === "light";
    const expenses = getExpensesByCategory();
    let chartLabels = Object.keys(expenses);
    let chartAmounts = Object.values(expenses);

    // Paparan sementara (placeholder) jika pengguna belum mempunyai rekod perbelanjaan
    const hasExpenses = chartLabels.length > 0;
    if (!hasExpenses) {
        chartLabels = ["No Expenses Yet"];
        chartAmounts = [1];
    }

    const isPlaceholder = !hasExpenses;

    // Palet warna Classic Aesthetic yang kontras dalam kedua-dua mod paparan
    const bgColors = isPlaceholder
        ? ["rgba(197, 160, 89, 0.25)"]
        : (isLightMode
            ? ["#C5A059", "#1B2A4A", "#15803D", "#B91C1C", "#3B82F6", "#64748B"]
            : ["#C5A059", "#5B8FB9", "#34D399", "#E57373", "#F5E9CC", "#94A3B8"]);

    // Padam carta sedia ada sebelum melukis carta baharu untuk mengelakkan pertindihan
    if (expenseDoughnutChart) {
        expenseDoughnutChart.destroy();
    }

    expenseDoughnutChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: chartLabels,
            datasets: [{
                label: "Expenses (RM)",
                data: chartAmounts,
                backgroundColor: bgColors,
                borderWidth: 3,
                borderColor: isLightMode ? "#FFFFFF" : "#111D35",
                hoverOffset: isPlaceholder ? 0 : 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",
            plugins: {
                legend: {
                    position: "bottom",
                    labels: {
                        color: isLightMode ? "#1B2A4A" : "#CBD2DC",
                        font: { family: "'Inter', sans-serif", size: 11, weight: '600' },
                        padding: 14,
                        boxWidth: 12,
                        boxHeight: 12,
                        usePointStyle: true,
                        pointStyle: "circle"
                    }
                },
                tooltip: {
                    backgroundColor: "rgba(8, 14, 28, 0.96)",
                    titleColor: "#F5E9CC",
                    bodyColor: "#F5F3EE",
                    borderColor: "rgba(197, 160, 89, 0.45)",
                    borderWidth: 1,
                    cornerRadius: 10,
                    padding: 12,
                    callbacks: {
                        label: ctx => isPlaceholder
                            ? " No expenses recorded"
                            : "  " + ctx.label + ": " + formatCurrency(ctx.raw)
                    }
                }
            }
        }
    });
}

/**
 * Tetapkan fungsi modal untuk mengemas kini sasaran simpanan (Savings Goal Modal)
 */
function setupSavingsGoalModal() {
    const editBtn = document.getElementById("editGoalBtn");
    const goalModalEl = document.getElementById("savingsGoalModal");
    const goalForm = document.getElementById("savingsGoalForm");
    const goalNameInput = document.getElementById("goalNameInput");
    const goalTargetInput = document.getElementById("goalTargetInput");
    const goalSavedInput = document.getElementById("goalSavedInput");
    const goalAlert = document.getElementById("savingsGoalAlert");

    // Isi ruangan borang dengan nilai sasaran simpanan semasa apabila modal dibuka
    if (goalModalEl) {
        goalModalEl.addEventListener("show.bs.modal", function () {
            if (goalAlert) {
                goalAlert.classList.add("d-none");
                goalAlert.textContent = "";
            }

            const current = (financeData && financeData.savingsGoal) ? financeData.savingsGoal : null;
            if (goalNameInput) {
                goalNameInput.value = (current && current.name && current.name !== "No active goal set") ? current.name : "";
            }
            if (goalTargetInput) {
                goalTargetInput.value = (current && current.target > 0) ? current.target : "";
            }
            if (goalSavedInput) {
                goalSavedInput.value = (current && current.saved !== undefined) ? current.saved : 0;
            }
        });
    }

    // Pengesahan dan penyimpanan data apabila borang sasaran simpanan dihantar
    if (goalForm) {
        goalForm.addEventListener("submit", function (e) {
            e.preventDefault();

            const name = goalNameInput ? goalNameInput.value.trim() : "";
            const target = parseFloat(goalTargetInput ? goalTargetInput.value : "0");
            const saved = parseFloat(goalSavedInput ? goalSavedInput.value : "0");

            // Pengesahan 1: Nama sasaran wajib diisi
            if (!name) {
                if (goalAlert) {
                    goalAlert.textContent = "Please enter a valid name for your savings goal.";
                    goalAlert.className = "alert alert-danger py-2 px-3 mb-3 fw-semibold small";
                    goalAlert.classList.remove("d-none");
                }
                if (goalNameInput) goalNameInput.focus();
                return;
            }

            // Pengesahan 2: Jumlah sasaran mestilah nombor positif
            if (isNaN(target) || target <= 0) {
                if (goalAlert) {
                    goalAlert.textContent = "Target amount must be a positive number greater than RM 0.00.";
                    goalAlert.className = "alert alert-danger py-2 px-3 mb-3 fw-semibold small";
                    goalAlert.classList.remove("d-none");
                }
                if (goalTargetInput) goalTargetInput.focus();
                return;
            }

            // Pengesahan 3: Jumlah simpanan semasa tidak boleh negatif
            if (isNaN(saved) || saved < 0) {
                if (goalAlert) {
                    goalAlert.textContent = "Current amount saved cannot be negative.";
                    goalAlert.className = "alert alert-danger py-2 px-3 mb-3 fw-semibold small";
                    goalAlert.classList.remove("d-none");
                }
                if (goalSavedInput) goalSavedInput.focus();
                return;
            }

            // Simpan rekod sasaran simpanan baharu ke dalam data pengguna
            const userFinData = getCurrentUserFinancialData();
            userFinData.savingsGoal = {
                name: name,
                target: target,
                saved: saved
            };

            const success = saveCurrentUserFinancialData(userFinData);

            if (success) {
                // Kemas kini paparan dashboard serta-merta
                updateDashboard();

                // Tutup tetingkap modal
                if (window.bootstrap && goalModalEl) {
                    const modalInstance = bootstrap.Modal.getInstance(goalModalEl) || new bootstrap.Modal(goalModalEl);
                    modalInstance.hide();
                }
            } else {
                if (goalAlert) {
                    goalAlert.textContent = "Failed to save savings goal. Please ensure you are logged in.";
                    goalAlert.className = "alert alert-danger py-2 px-3 mb-3 fw-semibold small";
                    goalAlert.classList.remove("d-none");
                }
            }
        });
    }
}

// Jalankan fungsi utama apabila halaman web selesai dimuatkan
document.addEventListener("DOMContentLoaded", function () {
    updateDashboard();
    setupSavingsGoalModal();

    // Aktifkan butang Log Keluar (Logout)
    const logoutLink = document.getElementById("logoutLink");
    if (logoutLink) {
        logoutLink.addEventListener("click", function (e) {
            e.preventDefault();
            if (typeof logoutCurrentUser === "function") {
                logoutCurrentUser();
            }
        });
    }
});

// Kemas kini paparan secara automatik jika data diubah pada tab lain
window.addEventListener("storage", function (event) {
    if (event.key && event.key.startsWith("fintrack_data_")) {
        updateDashboard();
    }
});