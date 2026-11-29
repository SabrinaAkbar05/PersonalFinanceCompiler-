/**
 * Financial Service - Business logic & Database access for all personal finance operations.
 * Implements complete CRUD, budget tracking, transaction aggregation, and demo seeding.
 */

const db = require("../database/database");

class FinanceService {
    // ==========================================
    // Financial Summary & Health
    // ==========================================
    async getSummary() {
        const incomeRow = await db.getAsync(`
            SELECT COALESCE(SUM(amount), 0) AS totalIncome, COUNT(id) AS count
            FROM income
        `);

        const expenseRow = await db.getAsync(`
            SELECT COALESCE(SUM(amount), 0) AS totalExpenses, COUNT(id) AS count
            FROM expenses
        `);

        const budgetRow = await db.getAsync(`
            SELECT COALESCE(SUM(amount), 0) AS totalBudget
            FROM budgets
        `);

        const savingsRow = await db.getAsync(`
            SELECT COALESCE(SUM(current_amount), 0) AS totalSavings,
                   COALESCE(SUM(target_amount), 0) AS totalTarget
            FROM savings_goals
        `);

        const debtRow = await db.getAsync(`
            SELECT COALESCE(SUM(remaining_amount), 0) AS totalDebt
            FROM debts
        `);

        const totalIncome = Number(incomeRow.totalIncome) || 0;
        const totalExpenses = Number(expenseRow.totalExpenses) || 0;
        const balance = totalIncome - totalExpenses;
        const totalBudget = Number(budgetRow.totalBudget) || 0;
        const totalSavings = Number(savingsRow.totalSavings) || 0;
        const totalDebt = Number(debtRow.totalDebt) || 0;

        // Savings rate
        const savingsRate = totalIncome > 0
            ? Math.max(0, Math.round((balance / totalIncome) * 100))
            : 0;

        // Budget utilization
        const budgetUtilization = totalBudget > 0
            ? Math.round((totalExpenses / totalBudget) * 100)
            : 0;

        // Health Status
        let health = "Healthy";
        let healthScore = 85;
        let healthReason = "Strong balance surplus and healthy savings rate.";

        if (totalIncome === 0 && totalExpenses === 0) {
            health = "New / Unset";
            healthScore = 50;
            healthReason = "No transactions recorded yet. Add your income and expenses to evaluate financial health.";
        } else if (balance < 0) {
            health = "Critical";
            healthScore = 20;
            healthReason = `Deficit of Rs. ${Math.abs(balance).toLocaleString()} detected. Expenses exceed total income.`;
        } else if (balance < totalIncome * 0.15) {
            health = "Warning";
            healthScore = 55;
            healthReason = "Low liquidity reserve (net balance is below 15% of total income).";
        } else if (totalDebt > totalIncome * 3) {
            health = "Warning";
            healthScore = 60;
            healthReason = "Outstanding debt level is high relative to income.";
        }

        return {
            totalIncome,
            totalExpenses,
            balance,
            savingsRate,
            totalBudget,
            budgetUtilization,
            totalSavings,
            totalDebt,
            health,
            healthScore,
            healthReason,
            transactionCounts: {
                income: incomeRow.count,
                expenses: expenseRow.count
            }
        };
    }

    // ==========================================
    // Income CRUD
    // ==========================================
    async getAllIncome() {
        return await db.allAsync("SELECT * FROM income ORDER BY date DESC, id DESC");
    }

    async addIncome({ source, amount, date, description }) {
        if (!source || !amount || !date) {
            throw new Error("Income source, amount, and date are required.");
        }
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Income amount must be a positive number.");
        }

        const result = await db.runAsync(
            "INSERT INTO income (source, amount, date, description) VALUES (?, ?, ?, ?)",
            [source.trim(), numAmount, date, (description || "").trim()]
        );
        return { id: result.lastID, source, amount: numAmount, date, description };
    }

    async updateIncome(id, { source, amount, date, description }) {
        if (!id) throw new Error("Income ID is required for update.");
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Income amount must be a positive number.");
        }

        const result = await db.runAsync(
            "UPDATE income SET source = ?, amount = ?, date = ?, description = ? WHERE id = ?",
            [source.trim(), numAmount, date, (description || "").trim(), id]
        );
        if (result.changes === 0) throw new Error("Income record not found.");
        return { id, source, amount: numAmount, date, description };
    }

    async deleteIncome(id) {
        if (!id) throw new Error("Income ID is required.");
        const result = await db.runAsync("DELETE FROM income WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Income record not found.");
        return { deletedId: id };
    }

    // ==========================================
    // Expenses CRUD
    // ==========================================
    async getAllExpenses() {
        return await db.allAsync("SELECT * FROM expenses ORDER BY date DESC, id DESC");
    }

    async addExpense({ category, amount, date, description, payment_method }) {
        if (!category || !amount || !date) {
            throw new Error("Expense category, amount, and date are required.");
        }
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Expense amount must be a positive number.");
        }

        const result = await db.runAsync(
            "INSERT INTO expenses (category, amount, date, description, payment_method) VALUES (?, ?, ?, ?, ?)",
            [category.trim(), numAmount, date, (description || "").trim(), payment_method || "Cash"]
        );
        return { id: result.lastID, category, amount: numAmount, date, description, payment_method: payment_method || "Cash" };
    }

    async updateExpense(id, { category, amount, date, description, payment_method }) {
        if (!id) throw new Error("Expense ID is required for update.");
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Expense amount must be a positive number.");
        }

        const result = await db.runAsync(
            "UPDATE expenses SET category = ?, amount = ?, date = ?, description = ?, payment_method = ? WHERE id = ?",
            [category.trim(), numAmount, date, (description || "").trim(), payment_method || "Cash", id]
        );
        if (result.changes === 0) throw new Error("Expense record not found.");
        return { id, category, amount: numAmount, date, description, payment_method: payment_method || "Cash" };
    }

    async deleteExpense(id) {
        if (!id) throw new Error("Expense ID is required.");
        const result = await db.runAsync("DELETE FROM expenses WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Expense record not found.");
        return { deletedId: id };
    }

    // Category breakdown
    async getSpendingByCategory() {
        return await db.allAsync(`
            SELECT category,
                   COALESCE(SUM(amount), 0) AS totalSpent,
                   COUNT(id) AS transactionCount
            FROM expenses
            GROUP BY LOWER(category)
            ORDER BY totalSpent DESC
        `);
    }

    // ==========================================
    // Budgets CRUD & Analysis
    // ==========================================
    async getAllBudgets() {
        const budgets = await db.allAsync("SELECT * FROM budgets ORDER BY month DESC, category ASC");

        // Calculate actual spending for each budget's category and month
        const enriched = await Promise.all(budgets.map(async (b) => {
            const expenseRow = await db.getAsync(`
                SELECT COALESCE(SUM(amount), 0) AS spent
                FROM expenses
                WHERE LOWER(category) = LOWER(?)
                  AND strftime('%Y-%m', date) = ?
            `, [b.category, b.month]);

            const spent = expenseRow ? Number(expenseRow.spent) : 0;
            const remaining = b.amount - spent;
            const percentage = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;

            let status = "WITHIN_BUDGET";
            if (spent > b.amount) {
                status = "BUDGET_EXCEEDED";
            } else if (percentage >= 80) {
                status = "NEAR_LIMIT";
            }

            return {
                ...b,
                spent,
                remaining,
                percentage,
                status
            };
        }));

        return enriched;
    }

    async addBudget({ category, amount, month }) {
        if (!category || !amount || !month) {
            throw new Error("Category, amount, and month (YYYY-MM) are required.");
        }
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Budget amount must be a positive number.");
        }

        const existing = await db.getAsync(
            "SELECT id FROM budgets WHERE LOWER(category) = LOWER(?) AND month = ?",
            [category.trim(), month]
        );
        if (existing) {
            throw new Error(`A budget for '${category}' in ${month} already exists. Please edit it instead.`);
        }

        const result = await db.runAsync(
            "INSERT INTO budgets (category, amount, month) VALUES (?, ?, ?)",
            [category.trim(), numAmount, month]
        );
        return { id: result.lastID, category, amount: numAmount, month };
    }

    async updateBudget(id, { category, amount, month }) {
        if (!id) throw new Error("Budget ID is required.");
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Budget amount must be a positive number.");
        }

        const result = await db.runAsync(
            "UPDATE budgets SET category = ?, amount = ?, month = ? WHERE id = ?",
            [category.trim(), numAmount, month, id]
        );
        if (result.changes === 0) throw new Error("Budget record not found.");
        return { id, category, amount: numAmount, month };
    }

    async deleteBudget(id) {
        if (!id) throw new Error("Budget ID is required.");
        const result = await db.runAsync("DELETE FROM budgets WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Budget not found.");
        return { deletedId: id };
    }

    // ==========================================
    // Savings Goals CRUD
    // ==========================================
    async getAllSavings() {
        const rows = await db.allAsync("SELECT * FROM savings_goals ORDER BY id DESC");
        return rows.map(g => {
            const current = Number(g.current_amount) || 0;
            const target = Number(g.target_amount) || 0;
            const remaining = Math.max(0, target - current);
            const progress = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
            const isCompleted = current >= target;

            return {
                ...g,
                current_amount: current,
                target_amount: target,
                remaining,
                progress,
                isCompleted,
                status: isCompleted ? "COMPLETED" : (g.status || "IN_PROGRESS")
            };
        });
    }

    async addSavings({ goal_name, target_amount, current_amount, deadline }) {
        if (!goal_name || !target_amount || !deadline) {
            throw new Error("Goal name, target amount, and deadline date are required.");
        }
        const target = parseFloat(target_amount);
        const current = parseFloat(current_amount || 0);

        if (isNaN(target) || target <= 0) {
            throw new Error("Target amount must be a positive number.");
        }

        const result = await db.runAsync(
            "INSERT INTO savings_goals (goal_name, target_amount, current_amount, deadline, status) VALUES (?, ?, ?, ?, ?)",
            [goal_name.trim(), target, current, deadline, current >= target ? "COMPLETED" : "IN_PROGRESS"]
        );
        return { id: result.lastID, goal_name, target_amount: target, current_amount: current, deadline };
    }

    async updateSavings(id, { goal_name, target_amount, current_amount, deadline, status }) {
        if (!id) throw new Error("Savings goal ID is required.");
        const target = parseFloat(target_amount);
        const current = parseFloat(current_amount || 0);

        const currentStatus = status || (current >= target ? "COMPLETED" : "IN_PROGRESS");
        const result = await db.runAsync(
            "UPDATE savings_goals SET goal_name = ?, target_amount = ?, current_amount = ?, deadline = ?, status = ? WHERE id = ?",
            [goal_name.trim(), target, current, deadline, currentStatus, id]
        );
        if (result.changes === 0) throw new Error("Savings goal not found.");
        return { id, goal_name, target_amount: target, current_amount: current, deadline, status: currentStatus };
    }

    async addContribution(id, amount) {
        if (!id) throw new Error("Savings goal ID is required.");
        const contrib = parseFloat(amount);
        if (isNaN(contrib) || contrib <= 0) {
            throw new Error("Contribution must be a positive amount.");
        }

        const goal = await db.getAsync("SELECT * FROM savings_goals WHERE id = ?", [id]);
        if (!goal) throw new Error("Savings goal not found.");

        const newCurrent = (Number(goal.current_amount) || 0) + contrib;
        const status = newCurrent >= goal.target_amount ? "COMPLETED" : "IN_PROGRESS";

        await db.runAsync(
            "UPDATE savings_goals SET current_amount = ?, status = ? WHERE id = ?",
            [newCurrent, status, id]
        );
        return { id, previousAmount: goal.current_amount, newCurrent, added: contrib, status };
    }

    async deleteSavings(id) {
        if (!id) throw new Error("Savings goal ID is required.");
        const result = await db.runAsync("DELETE FROM savings_goals WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Savings goal not found.");
        return { deletedId: id };
    }

    // ==========================================
    // Recurring Expenses CRUD
    // ==========================================
    async getAllRecurring() {
        return await db.allAsync("SELECT * FROM recurring_expenses ORDER BY next_date ASC, id DESC");
    }

    async addRecurring({ name, amount, frequency, next_date }) {
        if (!name || !amount || !frequency || !next_date) {
            throw new Error("Name, amount, frequency, and next payment date are required.");
        }
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Recurring amount must be a positive number.");
        }

        const result = await db.runAsync(
            "INSERT INTO recurring_expenses (name, amount, frequency, next_date) VALUES (?, ?, ?, ?)",
            [name.trim(), numAmount, frequency, next_date]
        );
        return { id: result.lastID, name, amount: numAmount, frequency, next_date };
    }

    async updateRecurring(id, { name, amount, frequency, next_date }) {
        if (!id) throw new Error("Recurring expense ID is required.");
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error("Recurring amount must be a positive number.");
        }

        const result = await db.runAsync(
            "UPDATE recurring_expenses SET name = ?, amount = ?, frequency = ?, next_date = ? WHERE id = ?",
            [name.trim(), numAmount, frequency, next_date, id]
        );
        if (result.changes === 0) throw new Error("Recurring expense not found.");
        return { id, name, amount: numAmount, frequency, next_date };
    }

    async deleteRecurring(id) {
        if (!id) throw new Error("Recurring expense ID is required.");
        const result = await db.runAsync("DELETE FROM recurring_expenses WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Recurring expense not found.");
        return { deletedId: id };
    }

    // ==========================================
    // Debt Management CRUD
    // ==========================================
    async getAllDebts() {
        const rows = await db.allAsync("SELECT * FROM debts ORDER BY id DESC");
        return rows.map(d => {
            const total = Number(d.total_amount) || 0;
            const remaining = Number(d.remaining_amount) || 0;
            const paid = Math.max(0, total - remaining);
            const progress = total > 0 ? Math.round((paid / total) * 100) : 0;

            return {
                ...d,
                total_amount: total,
                remaining_amount: remaining,
                paid_amount: paid,
                payoff_progress: progress
            };
        });
    }

    async addDebt({ name, total_amount, remaining_amount, interest_rate, monthly_payment }) {
        if (!name || !total_amount || remaining_amount === undefined) {
            throw new Error("Debt name, total amount, and remaining balance are required.");
        }
        const total = parseFloat(total_amount);
        const remaining = parseFloat(remaining_amount);
        const rate = parseFloat(interest_rate || 0);
        const payment = parseFloat(monthly_payment || 0);

        if (isNaN(total) || total <= 0) throw new Error("Total debt must be positive.");
        if (isNaN(remaining) || remaining < 0) throw new Error("Remaining balance cannot be negative.");

        const result = await db.runAsync(
            "INSERT INTO debts (name, total_amount, remaining_amount, interest_rate, monthly_payment) VALUES (?, ?, ?, ?, ?)",
            [name.trim(), total, remaining, rate, payment]
        );
        return { id: result.lastID, name, total_amount: total, remaining_amount: remaining, interest_rate: rate, monthly_payment: payment };
    }

    async updateDebt(id, { name, total_amount, remaining_amount, interest_rate, monthly_payment }) {
        if (!id) throw new Error("Debt ID is required.");
        const total = parseFloat(total_amount);
        const remaining = parseFloat(remaining_amount);
        const rate = parseFloat(interest_rate || 0);
        const payment = parseFloat(monthly_payment || 0);

        const result = await db.runAsync(
            "UPDATE debts SET name = ?, total_amount = ?, remaining_amount = ?, interest_rate = ?, monthly_payment = ? WHERE id = ?",
            [name.trim(), total, remaining, rate, payment, id]
        );
        if (result.changes === 0) throw new Error("Debt record not found.");
        return { id, name, total_amount: total, remaining_amount: remaining, interest_rate: rate, monthly_payment: payment };
    }

    async recordDebtPayment(id, paymentAmount) {
        if (!id) throw new Error("Debt ID is required.");
        const payment = parseFloat(paymentAmount);
        if (isNaN(payment) || payment <= 0) {
            throw new Error("Payment amount must be greater than zero.");
        }

        const debt = await db.getAsync("SELECT * FROM debts WHERE id = ?", [id]);
        if (!debt) throw new Error("Debt record not found.");

        const newRemaining = Math.max(0, (Number(debt.remaining_amount) || 0) - payment);
        await db.runAsync("UPDATE debts SET remaining_amount = ? WHERE id = ?", [newRemaining, id]);

        return {
            id,
            debtName: debt.name,
            payment,
            previousRemaining: debt.remaining_amount,
            newRemaining,
            isFullyPaid: newRemaining === 0
        };
    }

    async deleteDebt(id) {
        if (!id) throw new Error("Debt ID is required.");
        const result = await db.runAsync("DELETE FROM debts WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Debt not found.");
        return { deletedId: id };
    }

    // ==========================================
    // Seed Demo Data
    // ==========================================
    async seedDemoData() {
        // Clear existing data cleanly
        await db.runAsync("DELETE FROM income");
        await db.runAsync("DELETE FROM expenses");
        await db.runAsync("DELETE FROM budgets");
        await db.runAsync("DELETE FROM savings_goals");
        await db.runAsync("DELETE FROM recurring_expenses");
        await db.runAsync("DELETE FROM debts");
        await db.runAsync("DELETE FROM financial_rules");

        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const currentMonth = `${yyyy}-${mm}`;
        const dateStr = `${currentMonth}-05`;

        // 1. Income: Total Rs. 150,000
        await db.runAsync(
            "INSERT INTO income (source, amount, date, description) VALUES (?, ?, ?, ?)",
            ["Primary Software Engineering Salary", 120000, dateStr, "Monthly fixed corporate salary"]
        );
        await db.runAsync(
            "INSERT INTO income (source, amount, date, description) VALUES (?, ?, ?, ?)",
            ["Freelance Web Consulting", 30000, `${currentMonth}-15`, "Client portal development milestone"]
        );

        // 2. Expenses: Total Rs. 80,000
        await db.runAsync(
            "INSERT INTO expenses (category, amount, date, description, payment_method) VALUES (?, ?, ?, ?, ?)",
            ["Housing", 35000, `${currentMonth}-02`, "Apartment rent & maintenance", "Bank Transfer"]
        );
        await db.runAsync(
            "INSERT INTO expenses (category, amount, date, description, payment_method) VALUES (?, ?, ?, ?, ?)",
            ["Groceries", 20000, `${currentMonth}-07`, "Monthly supermarket groceries & pantry", "Credit Card"]
        );
        await db.runAsync(
            "INSERT INTO expenses (category, amount, date, description, payment_method) VALUES (?, ?, ?, ?, ?)",
            ["Shopping", 15000, `${currentMonth}-12`, "Seasonal wardrobe & tech accessories", "Debit Card"]
        );
        await db.runAsync(
            "INSERT INTO expenses (category, amount, date, description, payment_method) VALUES (?, ?, ?, ?, ?)",
            ["Utilities", 10000, `${currentMonth}-18`, "Electricity, water, gas bills", "Online Banking"]
        );

        // 3. Budgets
        await db.runAsync(
            "INSERT INTO budgets (category, amount, month) VALUES (?, ?, ?)",
            ["Shopping", 20000, currentMonth]
        );
        await db.runAsync(
            "INSERT INTO budgets (category, amount, month) VALUES (?, ?, ?)",
            ["Groceries", 25000, currentMonth]
        );
        await db.runAsync(
            "INSERT INTO budgets (category, amount, month) VALUES (?, ?, ?)",
            ["Housing", 40000, currentMonth]
        );

        // 4. Savings Goals
        await db.runAsync(
            "INSERT INTO savings_goals (goal_name, target_amount, current_amount, deadline, status) VALUES (?, ?, ?, ?, ?)",
            ["Emergency Fund Reserve", 200000, 120000, `${yyyy}-12-31`, "IN_PROGRESS"]
        );
        await db.runAsync(
            "INSERT INTO savings_goals (goal_name, target_amount, current_amount, deadline, status) VALUES (?, ?, ?, ?, ?)",
            ["New Laptop & Desk Setup", 80000, 80000, `${yyyy}-10-31`, "COMPLETED"]
        );

        // 5. Recurring Expenses
        await db.runAsync(
            "INSERT INTO recurring_expenses (name, amount, frequency, next_date) VALUES (?, ?, ?, ?)",
            ["High-Speed Fiber Internet", 3500, "Monthly", `${currentMonth}-25`]
        );
        await db.runAsync(
            "INSERT INTO recurring_expenses (name, amount, frequency, next_date) VALUES (?, ?, ?, ?)",
            ["Cloud Server & Storage", 1200, "Monthly", `${currentMonth}-28`]
        );

        // 6. Debts
        await db.runAsync(
            "INSERT INTO debts (name, total_amount, remaining_amount, interest_rate, monthly_payment) VALUES (?, ?, ?, ?, ?)",
            ["Student Education Loan", 250000, 110000, 6.5, 12000]
        );

        // 7. Standard Financial Rules
        const defaultRules = [
            {
                name: "High Savings Cushion",
                text: 'IF balance > 50000 THEN alert "Good Savings"',
                condition: 'balance > 50000',
                action: 'alert "Good Savings"',
                desc: "Alerts when disposable monthly balance exceeds 50,000 PKR"
            },
            {
                name: "Spending Cap Monitor",
                text: 'IF expense > 100000 THEN alert "High Spending"',
                condition: 'expense > 100000',
                action: 'alert "High Spending"',
                desc: "Warns if monthly expenditures cross 100,000 threshold"
            },
            {
                name: "Low Liquidity Warning",
                text: 'IF balance < 10000 THEN alert "Low Balance"',
                condition: 'balance < 10000',
                action: 'alert "Low Balance"',
                desc: "Triggers critical alert when reserve balance drops below 10,000"
            },
            {
                name: "Budget Overrun Check",
                text: 'IF expense > budget THEN alert "Budget Exceeded"',
                condition: 'expense > budget',
                action: 'alert "Budget Exceeded"',
                desc: "Detects when actual expenses outpace allocated budget limit"
            },
            {
                name: "High Income & Strong Surplus",
                text: 'IF income > 100000 AND balance > 50000 THEN alert "High Income"',
                condition: 'income > 100000 AND balance > 50000',
                action: 'alert "High Income"',
                desc: "Evaluates compound condition confirming high revenue and high retention"
            }
        ];

        for (const r of defaultRules) {
            await db.runAsync(
                "INSERT INTO financial_rules (rule_name, rule_text, condition, action, description) VALUES (?, ?, ?, ?, ?)",
                [r.name, r.text, r.condition, r.action, r.desc]
            );
        }

        return {
            success: true,
            message: "Realistic demo data seeded successfully!",
            metrics: {
                income: 150000,
                expenses: 80000,
                balance: 70000,
                shoppingBudget: 20000
            }
        };
    }

    // ==========================================
    // Reset Data
    // ==========================================
    async resetAllData() {
        await db.runAsync("DELETE FROM income");
        await db.runAsync("DELETE FROM expenses");
        await db.runAsync("DELETE FROM budgets");
        await db.runAsync("DELETE FROM savings_goals");
        await db.runAsync("DELETE FROM recurring_expenses");
        await db.runAsync("DELETE FROM debts");
        await db.runAsync("DELETE FROM financial_rules");
        await db.runAsync("DELETE FROM alert_history");

        return { success: true, message: "All financial data has been reset to empty." };
    }
}

module.exports = new FinanceService();
