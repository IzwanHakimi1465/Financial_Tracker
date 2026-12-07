let financeData = {
    transactions: [],
    budgets: [],
    savingsGoal: null
};

function loadFinanceData() {
    if (typeof getCurrentUserFinancialData === "function") {
        financeData = getCurrentUserFinancialData();
    }
    return financeData;
}

loadFinanceData();

function formatCurrency(amount) {
    const val = Number(amount) || 0;
    return new Intl.NumberFormat("en-MY", {
        style: "currency",
        currency: "MYR",
        minimumFractionDigits: 2
    }).format(val);
}

function getTotalIncome() {
    if (!financeData || !Array.isArray(financeData.transactions)) return 0;
    return financeData.transactions
        .filter(transaction => transaction.type === "Income")
        .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);
}

function getTotalExpenses() {
    if (!financeData || !Array.isArray(financeData.transactions)) return 0;
    return financeData.transactions
        .filter(transaction => transaction.type === "Expense")
        .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);
}

function getBalance() {
    return getTotalIncome() - getTotalExpenses();
}

function getExpensesByCategory() {
    const categoryTotals = {};

    if (financeData && Array.isArray(financeData.transactions)) {
        financeData.transactions
            .filter(transaction => transaction.type === "Expense")
            .forEach(transaction => {
                const category = transaction.category || "Other";
                categoryTotals[category] =
                    (categoryTotals[category] || 0) +
                    (Number(transaction.amount) || 0);
            });
    }

    return categoryTotals;
}