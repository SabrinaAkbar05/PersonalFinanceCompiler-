/**
 * Personal Finance Compiler - Frontend Application Controller
 * Handles finance CRUD operations, modals, in-app notifications, and analytics.
 * STRICTLY IN-APP: No browser Notification API calls under any circumstance.
 */

// ==========================================================================
// In-App Toast Notification Engine (No Browser Permissions Needed)
// ==========================================================================

function showToast(title, message, type = "info", duration = 4000) {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    let icon = "ℹ️";
    if (type === "success") icon = "✅";
    if (type === "error") icon = "❌";
    if (type === "warning") icon = "⚠️";

    toast.innerHTML = `
        <div class="toast-icon">${icon}</div>
        <div class="toast-content">
            <div class="toast-title">${escapeHTML(title)}</div>
            <div class="toast-message">${escapeHTML(message)}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.opacity = "0";
            toast.style.transform = "translateX(50px)";
            setTimeout(() => toast.remove(), 300);
        }
    }, duration);
}

function escapeHTML(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatCurrency(val) {
    const num = Number(val) || 0;
    return "Rs. " + num.toLocaleString();
}

// ==========================================================================
// Navigation & Tab Switching
// ==========================================================================

function switchTab(tabId) {
    document.querySelectorAll(".nav-tab-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tabId);
    });

    document.querySelectorAll(".tab-pane").forEach(pane => {
        pane.style.display = pane.id === tabId ? "block" : "none";
        pane.classList.toggle("active", pane.id === tabId);
    });

    // Refresh data when navigating into specific tabs
    if (tabId === "tab-dashboard") loadDashboard();
    if (tabId === "tab-income-expenses") { loadIncome(); loadExpenses(); }
    if (tabId === "tab-budgets") loadBudgets();
    if (tabId === "tab-savings") loadSavings();
    if (tabId === "tab-debts") { loadDebts(); loadRecurring(); }
    if (tabId === "tab-alerts") loadAlertHistory();
    if (tabId === "tab-compiler") {
        if (window.compilerController && window.compilerController.loadSavedRules) {
            window.compilerController.loadSavedRules();
        }
    }
}

// ==========================================================================
// Modal Manager
// ==========================================================================

const modal = {
    open(title, bodyHTML, onSave) {
        document.getElementById("modalTitle").textContent = title;
        document.getElementById("modalBody").innerHTML = bodyHTML;
        const saveBtn = document.getElementById("modalSave");

        // Clone button to clear old event listeners
        const newSaveBtn = saveBtn.cloneNode(true);
        saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);

        newSaveBtn.addEventListener("click", async () => {
            if (onSave) {
                const success = await onSave();
                if (success !== false) modal.close();
            }
        });

        document.getElementById("appModal").classList.add("active");
    },
    close() {
        document.getElementById("appModal").classList.remove("active");
    }
};

// ==========================================================================
// Financial Data Operations & API Client
// ==========================================================================

// Global cache
window.appState = {
    summary: {},
    income: [],
    expenses: [],
    budgets: [],
    savings: [],
    debts: [],
    recurring: []
};

// 1. Load Dashboard
async function loadDashboard() {
    try {
        const res = await fetch("/api/finance/summary");
        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        window.appState.summary = data;

        // Header
        document.getElementById("headerBalance").textContent = formatCurrency(data.balance);
        const headerHealth = document.getElementById("headerHealth");
        headerHealth.textContent = data.health;
        headerHealth.className = `health-badge health-${data.health.toLowerCase().replace(/[^a-z]/g, '')}`;

        // Dashboard Stats
        document.getElementById("dashTotalIncome").textContent = formatCurrency(data.totalIncome);
        document.getElementById("dashTotalExpenses").textContent = formatCurrency(data.totalExpenses);
        document.getElementById("dashBalance").textContent = formatCurrency(data.balance);
        document.getElementById("dashIncomeCount").textContent = data.transactionCounts ? data.transactionCounts.income : 0;
        document.getElementById("dashExpenseCount").textContent = data.transactionCounts ? data.transactionCounts.expenses : 0;

        // Health Card
        const healthBadge = document.getElementById("dashHealthBadge");
        healthBadge.textContent = data.health;
        healthBadge.className = `health-badge health-${data.health.toLowerCase().replace(/[^a-z]/g, '')}`;
        document.getElementById("dashHealthScore").textContent = `Score: ${data.healthScore}/100`;
        document.getElementById("dashHealthReason").textContent = data.healthReason;

        // Savings Rate & Budget Util
        document.getElementById("dashSavingsRate").textContent = `${data.savingsRate}%`;
        document.getElementById("dashSavingsRateBar").style.width = `${Math.min(100, data.savingsRate)}%`;

        document.getElementById("dashBudgetUtil").textContent = `${data.budgetUtilization}%`;
        const utilBar = document.getElementById("dashBudgetUtilBar");
        utilBar.style.width = `${Math.min(100, data.budgetUtilization)}%`;
        utilBar.className = `progress-bar ${data.budgetUtilization > 100 ? "progress-danger" : data.budgetUtilization > 80 ? "progress-warning" : "progress-primary"}`;

        // Load Categories Breakdown
        loadCategorySpending();

        // Load Recent Transactions & Recent Alerts
        loadRecentTransactions();
        loadRecentAlerts();

    } catch (err) {
        console.error("Dashboard error:", err);
    }
}

// 2. Spending by Category
async function loadCategorySpending() {
    try {
        const res = await fetch("/api/finance/category-spending");
        const result = await res.json();
        const list = document.getElementById("dashCategoryList");

        if (result.success && result.data && result.data.length > 0) {
            const total = result.data.reduce((acc, c) => acc + c.totalSpent, 0);
            list.innerHTML = result.data.map(c => {
                const pct = total > 0 ? Math.round((c.totalSpent / total) * 100) : 0;
                return `
                    <div style="margin-bottom: 12px;">
                        <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; margin-bottom: 4px;">
                            <span>${escapeHTML(c.category)}</span>
                            <span>${formatCurrency(c.totalSpent)} (${pct}%)</span>
                        </div>
                        <div class="progress-container">
                            <div class="progress-bar progress-primary" style="width: ${pct}%;"></div>
                        </div>
                    </div>
                `;
            }).join("");
        } else {
            list.innerHTML = `<div class="empty-state"><p>No expenses recorded yet.</p></div>`;
        }
    } catch (err) {
        console.error(err);
    }
}

// 3. Recent Transactions (Combines Income & Expense)
async function loadRecentTransactions() {
    try {
        const [incRes, expRes] = await Promise.all([
            fetch("/api/finance/income"),
            fetch("/api/finance/expense")
        ]);
        const incData = await incRes.json();
        const expData = await expRes.json();

        const incomes = (incData.data || []).map(i => ({ ...i, type: "INCOME" }));
        const expenses = (expData.data || []).map(e => ({ ...e, type: "EXPENSE", source: e.category }));

        const combined = [...incomes, ...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
        window.appState.allTransactions = combined;

        // Render Dashboard Table (first 5)
        const recentTbody = document.querySelector("#dashRecentTable tbody");
        if (combined.length === 0) {
            recentTbody.innerHTML = `<tr><td colspan="4" class="empty-state">No transactions recorded yet.</td></tr>`;
        } else {
            recentTbody.innerHTML = combined.slice(0, 5).map(t => `
                <tr>
                    <td><span class="badge ${t.type === 'INCOME' ? 'badge-success' : 'badge-danger'}">${t.type}</span></td>
                    <td><strong>${escapeHTML(t.type === 'INCOME' ? t.source : t.category)}</strong></td>
                    <td style="font-family: var(--font-mono); font-weight: 600; color: ${t.type === 'INCOME' ? '#047857' : '#b91c1c'};">
                        ${t.type === 'INCOME' ? '+' : '-'} ${formatCurrency(t.amount)}
                    </td>
                    <td>${escapeHTML(t.date)}</td>
                </tr>
            `).join("");
        }

        // Render Full Ledger
        renderFullTransactionsLedger();

    } catch (err) {
        console.error(err);
    }
}

function renderFullTransactionsLedger() {
    const tbody = document.querySelector("#transactionsFullTable tbody");
    if (!tbody) return;

    let items = window.appState.allTransactions || [];
    const typeFilter = document.getElementById("filterTransactionType")?.value || "ALL";
    const term = (document.getElementById("filterTransactionSearch")?.value || "").toLowerCase().trim();

    if (typeFilter !== "ALL") {
        items = items.filter(t => t.type === typeFilter);
    }
    if (term) {
        items = items.filter(t =>
            (t.source && t.source.toLowerCase().includes(term)) ||
            (t.category && t.category.toLowerCase().includes(term)) ||
            (t.description && t.description.toLowerCase().includes(term))
        );
    }

    if (items.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No transactions match your search.</td></tr>`;
        return;
    }

    tbody.innerHTML = items.map(t => `
        <tr>
            <td><span class="badge ${t.type === 'INCOME' ? 'badge-success' : 'badge-danger'}">${t.type}</span></td>
            <td><strong>${escapeHTML(t.type === 'INCOME' ? t.source : t.category)}</strong></td>
            <td style="font-family: var(--font-mono); font-weight: 600; color: ${t.type === 'INCOME' ? '#047857' : '#b91c1c'};">
                ${t.type === 'INCOME' ? '+' : '-'} ${formatCurrency(t.amount)}
            </td>
            <td>${escapeHTML(t.date)}</td>
            <td><span class="badge badge-neutral">${escapeHTML(t.payment_method || 'Standard')}</span></td>
            <td style="color: var(--text-secondary);">${escapeHTML(t.description || '-')}</td>
            <td style="text-align: right;">
                <button class="btn btn-outline btn-sm" onclick="editTransaction('${t.type}', ${t.id})">✏️</button>
                <button class="btn btn-outline btn-sm" style="color: var(--danger);" onclick="deleteTransaction('${t.type}', ${t.id})">🗑️</button>
            </td>
        </tr>
    `).join("");
}

// 4. Income CRUD
async function loadIncome() {
    const res = await fetch("/api/finance/income");
    const data = await res.json();
    window.appState.income = data.data || [];
    renderFullTransactionsLedger();
}

async function loadExpenses() {
    const res = await fetch("/api/finance/expense");
    const data = await res.json();
    window.appState.expenses = data.data || [];
    renderFullTransactionsLedger();
}

// 5. Budgets
async function loadBudgets() {
    try {
        const res = await fetch("/api/finance/budget");
        const result = await res.json();
        const grid = document.getElementById("budgetsGrid");
        if (!grid) return;

        if (result.success && result.data && result.data.length > 0) {
            grid.innerHTML = result.data.map(b => {
                let badgeClass = "badge-success";
                let statusLabel = "Within Budget";
                if (b.status === "BUDGET_EXCEEDED") {
                    badgeClass = "badge-danger";
                    statusLabel = "Budget Exceeded";
                } else if (b.status === "NEAR_LIMIT") {
                    badgeClass = "badge-warning";
                    statusLabel = "Near Limit";
                }

                return `
                    <div class="stat-card" style="border-top: 4px solid ${b.status === 'BUDGET_EXCEEDED' ? 'var(--danger)' : b.status === 'NEAR_LIMIT' ? 'var(--warning)' : 'var(--primary)'};">
                        <div class="stat-header">
                            <div>
                                <h3 style="font-size: 15px; font-weight: 700; color: var(--text-primary);">${escapeHTML(b.category)}</h3>
                                <span style="font-size: 11px; color: var(--text-muted);">${escapeHTML(b.month)}</span>
                            </div>
                            <span class="badge ${badgeClass}">${statusLabel}</span>
                        </div>
                        <div style="margin: 12px 0;">
                            <div style="display: flex; justify-content: space-between; font-size: 13px;">
                                <span>Spent: <strong>${formatCurrency(b.spent)}</strong></span>
                                <span>Budget: <strong>${formatCurrency(b.amount)}</strong></span>
                            </div>
                            <div class="progress-container">
                                <div class="progress-bar ${b.status === 'BUDGET_EXCEEDED' ? 'progress-danger' : b.status === 'NEAR_LIMIT' ? 'progress-warning' : 'progress-primary'}"
                                     style="width: ${Math.min(100, b.percentage)}%;"></div>
                            </div>
                            <div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--text-secondary);">
                                <span>${b.percentage}% utilized</span>
                                <span>Remaining: <strong>${formatCurrency(b.remaining)}</strong></span>
                            </div>
                        </div>
                        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
                            <button class="btn btn-outline btn-sm" onclick="editBudget(${b.id}, '${escapeHTML(b.category)}', ${b.amount}, '${escapeHTML(b.month)}')">Edit</button>
                            <button class="btn btn-outline btn-sm" style="color: var(--danger);" onclick="deleteBudget(${b.id})">Delete</button>
                        </div>
                    </div>
                `;
            }).join("");
        } else {
            grid.innerHTML = `<div class="empty-state"><p>No monthly budgets configured. Create your first budget above!</p></div>`;
        }
    } catch (err) {
        console.error(err);
    }
}

// 6. Savings Goals
async function loadSavings() {
    try {
        const res = await fetch("/api/finance/savings");
        const result = await res.json();
        const grid = document.getElementById("savingsGrid");
        if (!grid) return;

        if (result.success && result.data && result.data.length > 0) {
            grid.innerHTML = result.data.map(g => `
                <div class="stat-card" style="border-top: 4px solid ${g.isCompleted ? 'var(--success)' : 'var(--primary)'};">
                    <div class="stat-header">
                        <div>
                            <h3 style="font-size: 15px; font-weight: 700; color: var(--text-primary);">${escapeHTML(g.goal_name)}</h3>
                            <span style="font-size: 11px; color: var(--text-muted);">Deadline: ${escapeHTML(g.deadline)}</span>
                        </div>
                        <span class="badge ${g.isCompleted ? 'badge-success' : 'badge-info'}">
                            ${g.isCompleted ? 'Target Achieved' : 'In Progress'}
                        </span>
                    </div>
                    <div style="margin: 12px 0;">
                        <div style="display: flex; justify-content: space-between; font-size: 13px;">
                            <span>Saved: <strong>${formatCurrency(g.current_amount)}</strong></span>
                            <span>Target: <strong>${formatCurrency(g.target_amount)}</strong></span>
                        </div>
                        <div class="progress-container">
                            <div class="progress-bar ${g.isCompleted ? 'progress-success' : 'progress-primary'}" style="width: ${g.progress}%;"></div>
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--text-secondary);">
                            <span>${g.progress}% achieved</span>
                            <span>Remaining: <strong>${formatCurrency(g.remaining)}</strong></span>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
                        <button class="btn btn-success btn-sm" onclick="contributeToGoal(${g.id}, '${escapeHTML(g.goal_name)}')">
                            + Contribute
                        </button>
                        <div style="display: flex; gap: 6px;">
                            <button class="btn btn-outline btn-sm" onclick="editSavingsGoal(${g.id}, '${escapeHTML(g.goal_name)}', ${g.target_amount}, ${g.current_amount}, '${escapeHTML(g.deadline)}')">Edit</button>
                            <button class="btn btn-outline btn-sm" style="color: var(--danger);" onclick="deleteSavingsGoal(${g.id})">Delete</button>
                        </div>
                    </div>
                </div>
            `).join("");
        } else {
            grid.innerHTML = `<div class="empty-state"><p>No savings goals set. Create a target to track progress with rules!</p></div>`;
        }
    } catch (err) {
        console.error(err);
    }
}

// 7. Debts & Recurring
async function loadDebts() {
    try {
        const res = await fetch("/api/finance/debt");
        const result = await res.json();
        const tbody = document.querySelector("#debtsTable tbody");
        if (!tbody) return;

        if (result.success && result.data && result.data.length > 0) {
            tbody.innerHTML = result.data.map(d => `
                <tr>
                    <td><strong>${escapeHTML(d.name)}</strong></td>
                    <td>${formatCurrency(d.total_amount)}</td>
                    <td style="font-weight: 700; color: ${d.remaining_amount === 0 ? 'var(--success)' : 'var(--danger)'};">
                        ${formatCurrency(d.remaining_amount)}
                    </td>
                    <td>
                        <div style="width: 100px; display: inline-block;">
                            <div class="progress-container" style="margin: 0;">
                                <div class="progress-bar progress-success" style="width: ${d.payoff_progress}%;"></div>
                            </div>
                        </div>
                        <small style="margin-left: 6px;">${d.payoff_progress}%</small>
                    </td>
                    <td>${d.interest_rate}%</td>
                    <td>${formatCurrency(d.monthly_payment)}</td>
                    <td style="text-align: right;">
                        <button class="btn btn-warning btn-sm" onclick="recordDebtPay(${d.id}, '${escapeHTML(d.name)}')">Record Pay</button>
                        <button class="btn btn-outline btn-sm" style="color: var(--danger);" onclick="deleteDebt(${d.id})">Delete</button>
                    </td>
                </tr>
            `).join("");
        } else {
            tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No debt obligations tracked.</td></tr>`;
        }
    } catch (err) {
        console.error(err);
    }
}

async function loadRecurring() {
    try {
        const res = await fetch("/api/finance/recurring");
        const result = await res.json();
        const tbody = document.querySelector("#recurringTable tbody");
        if (!tbody) return;

        if (result.success && result.data && result.data.length > 0) {
            tbody.innerHTML = result.data.map(r => `
                <tr>
                    <td><strong>${escapeHTML(r.name)}</strong></td>
                    <td style="font-weight: 600;">${formatCurrency(r.amount)}</td>
                    <td><span class="badge badge-info">${escapeHTML(r.frequency)}</span></td>
                    <td>${escapeHTML(r.next_date)}</td>
                    <td style="text-align: right;">
                        <button class="btn btn-outline btn-sm" style="color: var(--danger);" onclick="deleteRecurring(${r.id})">Delete</button>
                    </td>
                </tr>
            `).join("");
        } else {
            tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No recurring subscriptions tracked.</td></tr>`;
        }
    } catch (err) {
        console.error(err);
    }
}

// 8. In-App Alert History
async function loadAlertHistory() {
    try {
        const status = document.getElementById("filterAlertStatus")?.value || "ALL";
        const search = document.getElementById("filterAlertSearch")?.value || "";

        const url = `/api/finance/alerts?status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`;
        const res = await fetch(url);
        const result = await res.json();

        const tbody = document.querySelector("#alertsHistoryTable tbody");
        if (!tbody) return;

        if (result.success && result.data && result.data.length > 0) {
            // Update counter in nav tab
            const countBadge = document.getElementById("navAlertCount");
            if (countBadge) countBadge.textContent = result.data.length;

            tbody.innerHTML = result.data.map(a => {
                const isTriggered = a.status === "TRIGGERED";
                const snap = a.financialData || {};
                const snapStr = Object.keys(snap).map(k => `${k}: ${snap[k]}`).join(", ");

                return `
                    <tr>
                        <td style="font-size: 11px; color: var(--text-muted);">${new Date(a.evaluated_at).toLocaleString()}</td>
                        <td>
                            <strong>${escapeHTML(a.rule_name || 'Rule')}</strong>
                            <code style="display: block; font-size: 11px; color: var(--text-secondary); margin-top: 2px;">
                                ${escapeHTML(a.source_rule)}
                            </code>
                        </td>
                        <td>
                            <span class="badge ${isTriggered ? 'badge-success' : 'badge-neutral'}">
                                ${isTriggered ? 'TRIGGERED' : 'SUPPRESSED'}
                            </span>
                        </td>
                        <td><code>${escapeHTML(a.action || '-')}</code></td>
                        <td><strong>${escapeHTML(a.message || 'Condition was FALSE')}</strong></td>
                        <td style="font-size: 11px; font-family: var(--font-mono); color: var(--text-secondary);">${escapeHTML(snapStr)}</td>
                    </tr>
                `;
            }).join("");
        } else {
            tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No rule evaluation audit entries found.</td></tr>`;
        }
    } catch (err) {
        console.error(err);
    }
}

// Recent alerts for dashboard card
async function loadRecentAlerts() {
    try {
        const res = await fetch("/api/finance/alerts?limit=4");
        const result = await res.json();
        const container = document.getElementById("dashRecentAlerts");
        if (!container) return;

        if (result.success && result.data && result.data.length > 0) {
            container.innerHTML = result.data.map(a => {
                const isTriggered = a.status === "TRIGGERED";
                return `
                    <div style="padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); margin-bottom: 8px; background: ${isTriggered ? 'var(--success-light)' : 'var(--bg-subtle)'};">
                        <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 2px;">
                            <strong>${escapeHTML(a.rule_name || a.source_rule)}</strong>
                            <span class="badge ${isTriggered ? 'badge-success' : 'badge-neutral'}">${a.status}</span>
                        </div>
                        <p style="font-size: 12px; color: ${isTriggered ? 'var(--success-text)' : 'var(--text-secondary)'};">
                            ${isTriggered ? '🚨 ' + escapeHTML(a.message) : 'Condition evaluated to FALSE'}
                        </p>
                    </div>
                `;
            }).join("");
        } else {
            container.innerHTML = `<div class="empty-state"><p>No alerts triggered yet. Write a rule in the Compiler Workspace!</p></div>`;
        }
    } catch (err) {
        console.error(err);
    }
}

// ==========================================================================
// Form Submission Listeners
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
    // Nav tabs
    document.querySelectorAll(".nav-tab-btn").forEach(btn => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Onboarding dismiss
    const dismissBtn = document.getElementById("dismissOnboarding");
    if (dismissBtn) {
        if (localStorage.getItem("pfc_onboarding_dismissed") === "true") {
            const banner = document.getElementById("onboardingBanner");
            if (banner) banner.style.display = "none";
        }
        dismissBtn.addEventListener("click", () => {
            const banner = document.getElementById("onboardingBanner");
            if (banner) banner.style.display = "none";
            localStorage.setItem("pfc_onboarding_dismissed", "true");
        });
    }

    // Modal Close
    document.getElementById("modalClose")?.addEventListener("click", modal.close);
    document.getElementById("modalCancel")?.addEventListener("click", modal.close);

    // Default dates on inputs
    const todayStr = new Date().toISOString().split("T")[0];
    const monthStr = todayStr.slice(0, 7);
    if (document.getElementById("incDate")) document.getElementById("incDate").value = todayStr;
    if (document.getElementById("expDate")) document.getElementById("expDate").value = todayStr;
    if (document.getElementById("budMonth")) document.getElementById("budMonth").value = monthStr;
    if (document.getElementById("recDate")) document.getElementById("recDate").value = todayStr;
    if (document.getElementById("savDeadline")) document.getElementById("savDeadline").value = todayStr;

    // Income Form Submit
    document.getElementById("formAddIncome")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            source: document.getElementById("incSource").value,
            amount: document.getElementById("incAmount").value,
            date: document.getElementById("incDate").value,
            description: document.getElementById("incDesc").value
        };

        try {
            const res = await fetch("/api/finance/income", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            showToast("Income Added", `Recorded ${formatCurrency(payload.amount)} from ${payload.source}`, "success");
            e.target.reset();
            document.getElementById("incDate").value = todayStr;
            loadDashboard();
            loadIncome();
        } catch (err) {
            showToast("Failed to Add Income", err.message, "error");
        }
    });

    // Expense Form Submit
    document.getElementById("formAddExpense")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            category: document.getElementById("expCategory").value,
            payment_method: document.getElementById("expPaymentMethod").value,
            amount: document.getElementById("expAmount").value,
            date: document.getElementById("expDate").value,
            description: document.getElementById("expDesc").value
        };

        try {
            const res = await fetch("/api/finance/expense", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            showToast("Expense Recorded", `Logged ${formatCurrency(payload.amount)} under ${payload.category}`, "success");
            e.target.reset();
            document.getElementById("expDate").value = todayStr;
            loadDashboard();
            loadExpenses();
            loadBudgets();
        } catch (err) {
            showToast("Failed to Record Expense", err.message, "error");
        }
    });

    // Budget Form Submit
    document.getElementById("formAddBudget")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            category: document.getElementById("budCategory").value,
            amount: document.getElementById("budAmount").value,
            month: document.getElementById("budMonth").value
        };

        try {
            const res = await fetch("/api/finance/budget", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            showToast("Budget Created", `Allocated ${formatCurrency(payload.amount)} for ${payload.category}`, "success");
            e.target.reset();
            document.getElementById("budMonth").value = monthStr;
            loadBudgets();
            loadDashboard();
        } catch (err) {
            showToast("Budget Error", err.message, "error");
        }
    });

    // Savings Form Submit
    document.getElementById("formAddSavings")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            goal_name: document.getElementById("savName").value,
            target_amount: document.getElementById("savTarget").value,
            current_amount: document.getElementById("savCurrent").value,
            deadline: document.getElementById("savDeadline").value
        };

        try {
            const res = await fetch("/api/finance/savings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            showToast("Savings Goal Set", `Created target of ${formatCurrency(payload.target_amount)} for ${payload.goal_name}`, "success");
            e.target.reset();
            loadSavings();
        } catch (err) {
            showToast("Savings Error", err.message, "error");
        }
    });

    // Debt Form Submit
    document.getElementById("formAddDebt")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            name: document.getElementById("debtName").value,
            total_amount: document.getElementById("debtTotal").value,
            remaining_amount: document.getElementById("debtRemaining").value,
            interest_rate: document.getElementById("debtRate").value,
            monthly_payment: document.getElementById("debtPayment").value
        };

        try {
            const res = await fetch("/api/finance/debt", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            showToast("Debt Registered", `Recorded loan obligation: ${payload.name}`, "success");
            e.target.reset();
            loadDebts();
            loadDashboard();
        } catch (err) {
            showToast("Debt Error", err.message, "error");
        }
    });

    // Recurring Form Submit
    document.getElementById("formAddRecurring")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            name: document.getElementById("recName").value,
            amount: document.getElementById("recAmount").value,
            frequency: document.getElementById("recFrequency").value,
            next_date: document.getElementById("recDate").value
        };

        try {
            const res = await fetch("/api/finance/recurring", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            showToast("Recurring Expense Tracked", `Scheduled ${payload.name} (${payload.frequency})`, "success");
            e.target.reset();
            document.getElementById("recDate").value = todayStr;
            loadRecurring();
        } catch (err) {
            showToast("Recurring Error", err.message, "error");
        }
    });

    // Demo Data Seeder Button
    document.getElementById("btnLoadDemo")?.addEventListener("click", async () => {
        if (!confirm("Load university demo data? This will populate realistic income (Rs. 150,000), expenses (Rs. 80,000), budgets, and preconfigured compiler rules.")) {
            return;
        }

        try {
            const res = await fetch("/api/finance/demo/seed", { method: "POST" });
            const result = await res.json();
            if (!result.success) throw new Error(result.error);

            showToast("Demo Data Loaded", "Sample financial database & standard rules populated!", "success");
            loadDashboard();
            loadIncome();
            loadExpenses();
            loadBudgets();
            loadSavings();
            loadDebts();
            loadRecurring();
            loadAlertHistory();
            if (window.compilerController) window.compilerController.loadSavedRules();
        } catch (err) {
            showToast("Demo Seed Error", err.message, "error");
        }
    });

    // Reset Data Button
    document.getElementById("btnResetData")?.addEventListener("click", async () => {
        if (!confirm("Are you sure you want to reset all data to empty? This cannot be undone.")) {
            return;
        }

        try {
            const res = await fetch("/api/finance/demo/reset", { method: "POST" });
            const result = await res.json();
            if (!result.success) throw new Error(result.error);

            showToast("Data Reset", "All financial records and history have been cleared.", "info");
            loadDashboard();
            loadIncome();
            loadExpenses();
            loadBudgets();
            loadSavings();
            loadDebts();
            loadRecurring();
            loadAlertHistory();
            if (window.compilerController) window.compilerController.loadSavedRules();
        } catch (err) {
            showToast("Reset Error", err.message, "error");
        }
    });

    // Filter Listeners
    document.getElementById("filterTransactionType")?.addEventListener("change", renderFullTransactionsLedger);
    document.getElementById("filterTransactionSearch")?.addEventListener("input", renderFullTransactionsLedger);
    document.getElementById("filterAlertStatus")?.addEventListener("change", loadAlertHistory);
    document.getElementById("filterAlertSearch")?.addEventListener("input", loadAlertHistory);

    // Clear Alert History Button
    document.getElementById("btnClearAlertHistory")?.addEventListener("click", async () => {
        if (!confirm("Clear in-app alert history?")) return;
        try {
            await fetch("/api/finance/alerts/clear", { method: "DELETE" });
            showToast("History Cleared", "In-app execution audit log reset.", "info");
            loadAlertHistory();
        } catch (err) {
            showToast("Error", err.message, "error");
        }
    });

    // Initial Load
    loadDashboard();
});

// ==========================================================================
// Edit & Delete Action Handlers
// ==========================================================================

async function deleteTransaction(type, id) {
    if (!confirm(`Are you sure you want to delete this ${type.toLowerCase()} record?`)) return;
    try {
        const endpoint = type === "INCOME" ? `/api/finance/income/${id}` : `/api/finance/expense/${id}`;
        const res = await fetch(endpoint, { method: "DELETE" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        showToast("Deleted", `${type} record removed`, "info");
        loadDashboard();
        if (type === "INCOME") loadIncome();
        else { loadExpenses(); loadBudgets(); }
    } catch (err) {
        showToast("Delete Error", err.message, "error");
    }
}

function editTransaction(type, id) {
    const list = type === "INCOME" ? window.appState.income : window.appState.expenses;
    const item = list.find(x => x.id === id);
    if (!item) return;

    if (type === "INCOME") {
        modal.open("Edit Income Record", `
            <div class="form-group">
                <label>Source</label>
                <input type="text" id="editIncSource" class="form-control" value="${escapeHTML(item.source)}">
            </div>
            <div class="form-group">
                <label>Amount (Rs.)</label>
                <input type="number" id="editIncAmount" class="form-control" value="${item.amount}">
            </div>
            <div class="form-group">
                <label>Date</label>
                <input type="date" id="editIncDate" class="form-control" value="${item.date}">
            </div>
            <div class="form-group">
                <label>Description</label>
                <input type="text" id="editIncDesc" class="form-control" value="${escapeHTML(item.description || '')}">
            </div>
        `, async () => {
            const payload = {
                source: document.getElementById("editIncSource").value,
                amount: document.getElementById("editIncAmount").value,
                date: document.getElementById("editIncDate").value,
                description: document.getElementById("editIncDesc").value
            };
            const res = await fetch(`/api/finance/income/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) { showToast("Error", data.error, "error"); return false; }
            showToast("Updated", "Income updated successfully", "success");
            loadDashboard();
            loadIncome();
            return true;
        });
    } else {
        modal.open("Edit Expense Record", `
            <div class="form-group">
                <label>Category</label>
                <input type="text" id="editExpCategory" class="form-control" value="${escapeHTML(item.category)}">
            </div>
            <div class="form-group">
                <label>Amount (Rs.)</label>
                <input type="number" id="editExpAmount" class="form-control" value="${item.amount}">
            </div>
            <div class="form-group">
                <label>Date</label>
                <input type="date" id="editExpDate" class="form-control" value="${item.date}">
            </div>
            <div class="form-group">
                <label>Payment Method</label>
                <input type="text" id="editExpPayment" class="form-control" value="${escapeHTML(item.payment_method || 'Cash')}">
            </div>
            <div class="form-group">
                <label>Description</label>
                <input type="text" id="editExpDesc" class="form-control" value="${escapeHTML(item.description || '')}">
            </div>
        `, async () => {
            const payload = {
                category: document.getElementById("editExpCategory").value,
                amount: document.getElementById("editExpAmount").value,
                date: document.getElementById("editExpDate").value,
                payment_method: document.getElementById("editExpPayment").value,
                description: document.getElementById("editExpDesc").value
            };
            const res = await fetch(`/api/finance/expense/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) { showToast("Error", data.error, "error"); return false; }
            showToast("Updated", "Expense updated successfully", "success");
            loadDashboard();
            loadExpenses();
            loadBudgets();
            return true;
        });
    }
}

async function deleteBudget(id) {
    if (!confirm("Are you sure you want to delete this budget limit?")) return;
    try {
        const res = await fetch(`/api/finance/budget/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);
        showToast("Budget Deleted", "Budget limit removed.", "info");
        loadBudgets();
        loadDashboard();
    } catch (err) {
        showToast("Error", err.message, "error");
    }
}

function editBudget(id, category, amount, month) {
    modal.open("Edit Budget Limit", `
        <div class="form-group">
            <label>Category</label>
            <input type="text" id="editBudCat" class="form-control" value="${escapeHTML(category)}">
        </div>
        <div class="form-group">
            <label>Amount (Rs.)</label>
            <input type="number" id="editBudAmt" class="form-control" value="${amount}">
        </div>
        <div class="form-group">
            <label>Month (YYYY-MM)</label>
            <input type="month" id="editBudMonth" class="form-control" value="${escapeHTML(month)}">
        </div>
    `, async () => {
        const payload = {
            category: document.getElementById("editBudCat").value,
            amount: document.getElementById("editBudAmt").value,
            month: document.getElementById("editBudMonth").value
        };
        const res = await fetch(`/api/finance/budget/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!data.success) { showToast("Error", data.error, "error"); return false; }
        showToast("Updated", "Budget updated successfully", "success");
        loadBudgets();
        loadDashboard();
        return true;
    });
}

function contributeToGoal(id, goalName) {
    modal.open(`Contribute to ${goalName}`, `
        <div class="form-group">
            <label>Contribution Amount (PKR / Rs.)</label>
            <input type="number" id="contribAmount" class="form-control" placeholder="e.g. 10000" min="1" step="any" autofocus>
        </div>
    `, async () => {
        const amount = document.getElementById("contribAmount").value;
        if (!amount || amount <= 0) {
            showToast("Invalid Input", "Please enter a positive contribution amount.", "warning");
            return false;
        }

        const res = await fetch(`/api/finance/savings/${id}/contribute`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount })
        });
        const data = await res.json();
        if (!data.success) { showToast("Error", data.error, "error"); return false; }
        showToast("Contribution Added!", `Added ${formatCurrency(amount)} to ${goalName}`, "success");
        loadSavings();
        loadDashboard();
        return true;
    });
}

async function deleteSavingsGoal(id) {
    if (!confirm("Are you sure you want to delete this savings goal?")) return;
    try {
        const res = await fetch(`/api/finance/savings/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);
        showToast("Deleted", "Savings goal removed", "info");
        loadSavings();
    } catch (err) {
        showToast("Error", err.message, "error");
    }
}

function editSavingsGoal(id, name, target, current, deadline) {
    modal.open("Edit Savings Goal", `
        <div class="form-group">
            <label>Goal Name</label>
            <input type="text" id="editSavName" class="form-control" value="${escapeHTML(name)}">
        </div>
        <div class="form-group">
            <label>Target Amount (Rs.)</label>
            <input type="number" id="editSavTarget" class="form-control" value="${target}">
        </div>
        <div class="form-group">
            <label>Current Amount (Rs.)</label>
            <input type="number" id="editSavCurrent" class="form-control" value="${current}">
        </div>
        <div class="form-group">
            <label>Target Deadline</label>
            <input type="date" id="editSavDeadline" class="form-control" value="${deadline}">
        </div>
    `, async () => {
        const payload = {
            goal_name: document.getElementById("editSavName").value,
            target_amount: document.getElementById("editSavTarget").value,
            current_amount: document.getElementById("editSavCurrent").value,
            deadline: document.getElementById("editSavDeadline").value
        };
        const res = await fetch(`/api/finance/savings/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!data.success) { showToast("Error", data.error, "error"); return false; }
        showToast("Updated", "Savings goal updated", "success");
        loadSavings();
        return true;
    });
}

function recordDebtPay(id, name) {
    modal.open(`Record Payment for ${name}`, `
        <div class="form-group">
            <label>Payment Amount (Rs.)</label>
            <input type="number" id="payAmount" class="form-control" placeholder="e.g. 15000" min="1" step="any" autofocus>
        </div>
    `, async () => {
        const amount = document.getElementById("payAmount").value;
        if (!amount || amount <= 0) {
            showToast("Invalid Input", "Please enter a valid payment amount.", "warning");
            return false;
        }

        const res = await fetch(`/api/finance/debt/${id}/pay`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount })
        });
        const data = await res.json();
        if (!data.success) { showToast("Error", data.error, "error"); return false; }
        showToast("Payment Recorded", `Applied ${formatCurrency(amount)} against debt principal`, "success");
        loadDebts();
        loadDashboard();
        return true;
    });
}

async function deleteDebt(id) {
    if (!confirm("Are you sure you want to remove this debt obligation?")) return;
    try {
        const res = await fetch(`/api/finance/debt/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);
        showToast("Deleted", "Debt record removed", "info");
        loadDebts();
        loadDashboard();
    } catch (err) {
        showToast("Error", err.message, "error");
    }
}

async function deleteRecurring(id) {
    if (!confirm("Are you sure you want to remove this recurring subscription?")) return;
    try {
        const res = await fetch(`/api/finance/recurring/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);
        showToast("Deleted", "Recurring expense removed", "info");
        loadRecurring();
    } catch (err) {
        showToast("Error", err.message, "error");
    }
}
