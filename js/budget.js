/* ==========================================================================
   FinTrack - Budget & Savings Goal Management (budget.js)
   Deskripsi: Menguruskan paparan jadual bajet bulanan dan sasaran simpanan.
   ========================================================================== */

/**
 * Memaparkan senarai bajet bulanan pengguna ke dalam jadual (Data View)
 */
function displayBudgets() {
    // Memuatkan data kewangan terkini daripada localStorage
    if (typeof loadFinanceData === "function") {
        loadFinanceData();
    }

    // Mendapatkan senarai bajet dan elemen jadual di halaman budget.html
    const budgets = (financeData && Array.isArray(financeData.budgets)) ? financeData.budgets : [];
    const tbody = document.getElementById("budgetTableBody") || document.getElementById("budgetList");

    if (!tbody) return;
    tbody.innerHTML = "";

    // Paparan mesej jika tiada bajet ditetapkan (menggunakan warna Classic Muted #8C9AB0)
    if (budgets.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4" style="color: var(--txt-muted, #8C9AB0);">No monthly budgets set yet.</td></tr>`;
        return;
    }

    // Menjana baris jadual bagi setiap kategori bajet
    budgets.forEach(function (item) {
        const limit = Number(item.limit || item.budget) || 0;
        const spent = Number(item.spent) || 0;
        const remaining = Math.max(0, limit - spent);
        const percentage = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;

        // Menentukan status warna bar kemajuan berdasarkan peratusan perbelanjaan
        const state = percentage >= 100 ? "over" : percentage >= 80 ? "warn" : "ok";
        const remClass = percentage >= 100 ? "val-over" : percentage >= 80 ? "val-warn" : "val-ok";

        // Membina struktur HTML baris jadual beserta bar kemajuan (progress bar)
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="cat-name">${escapeHtml(item.category || "-")}</td>
            <td class="val-limit">${formatCurrency(limit)}</td>
            <td class="val-spent">${formatCurrency(spent)}</td>
            <td class="${remClass} fw-semibold">${formatCurrency(remaining)}</td>
            <td style="min-width:130px;">
                <div class="bgt-track"
                     role="progressbar"
                     aria-label="${escapeHtml(item.category || 'Budget')} used"
                     aria-valuenow="${Math.round(percentage)}"
                     aria-valuemin="0" aria-valuemax="100">
                    <div class="bgt-fill ${state}" style="width: ${percentage}%"></div>
                </div>
                <div class="bgt-pct ${remClass}">${Math.round(percentage)}%</div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

/**
 * Memaparkan kemajuan sasaran simpanan (Savings Goal) pengguna
 */
function displaySavingsGoal() {
    // Memuatkan data kewangan terkini
    if (typeof loadFinanceData === "function") {
        loadFinanceData();
    }

    // Mendapatkan objek sasaran simpanan atau nilai lalai jika belum ditetapkan
    const goal = (financeData && financeData.savingsGoal)
        ? financeData.savingsGoal
        : { name: "No active goal set", target: 0, saved: 0 };

    // Mengira jumlah sasaran, simpanan semasa, dan peratusan pencapaian
    const target = Math.max(0, Number(goal.target) || 0);
    const saved = Math.max(0, Number(goal.saved) || 0);
    const percentage = target > 0 ? Math.min((saved / target) * 100, 100) : 0;
    const isCompleted = target > 0 && saved >= target;

    // Mengambil elemen HTML berkaitan sasaran simpanan
    const goalName = document.getElementById("goalName");
    const goalAmounts = document.getElementById("goalAmounts");
    const goalFill = document.getElementById("goalFill");
    const goalProgressBar = document.getElementById("goalProgressBar");
    const goalSaved = document.getElementById("goalSaved");
    const goalTarget = document.getElementById("goalTarget");
    const goalPct = document.getElementById("goalPct");
    const goalNote = document.getElementById("goalNote");

    // Mengemas kini paparan teks dan bar kemajuan pada antaramuka
    if (goalName) goalName.textContent = goal.name || "No active goal set";
    if (goalAmounts) {
        goalAmounts.textContent = target > 0
            ? `${formatCurrency(saved)} of ${formatCurrency(target)}`
            : "No target set";
    }

    // Kemas kini lebar & warna bar kemajuan mengikut tema Classic (Royal Blue -> Gold / Emerald)
    if (goalFill) {
        goalFill.style.width = `${percentage}%`;
        if (isCompleted) {
            goalFill.style.background = "linear-gradient(90deg, #2E7D5B 0%, #34D399 100%)";
        } else {
            goalFill.style.background = "linear-gradient(90deg, #2B4270 0%, #C5A059 100%)";
        }
    }

    if (goalProgressBar) goalProgressBar.setAttribute("aria-valuenow", Math.round(percentage));
    if (goalSaved) goalSaved.textContent = formatCurrency(saved);
    if (goalTarget) goalTarget.textContent = formatCurrency(target);
    if (goalPct) goalPct.textContent = `${Math.round(percentage)}%`;

    // Memaparkan nota status pencapaian sasaran simpanan
    if (goalNote) {
        if (target <= 0) {
            goalNote.textContent = "Set a savings target to track your progress.";
            goalNote.className = "goal-note";
        } else if (isCompleted) {
            goalNote.textContent = "🎉 Congratulations! You have reached your savings goal.";
            goalNote.className = "goal-note fw-bold";
            goalNote.style.color = "#34D399";
        } else {
            goalNote.textContent = `${formatCurrency(target - saved)} remaining to reach your goal.`;
            goalNote.className = "goal-note";
            goalNote.style.color = "";
        }
    }
}

// Kemas kini paparan bajet & simpanan secara automatik jika data diubah pada tab lain
window.addEventListener("storage", function (event) {
    if (event.key && event.key.startsWith("fintrack_data_")) {
        displayBudgets();
        displaySavingsGoal();
    }
});