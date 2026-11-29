/**
 * Finance Routes - REST API endpoints for Personal Finance Management
 */

const express = require("express");
const router = express.Router();
const financeService = require("../services/financeService");
const alertService = require("../services/alertService");

// ==========================================
// Financial Summary & Analytics
// ==========================================

router.get("/summary", async (req, res) => {
    try {
        const summary = await financeService.getSummary();
        res.json({
            success: true,
            ...summary
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get("/health", async (req, res) => {
    try {
        const summary = await financeService.getSummary();
        res.json({
            success: true,
            income: summary.totalIncome,
            expenses: summary.totalExpenses,
            balance: summary.balance,
            health: summary.health,
            healthScore: summary.healthScore,
            healthReason: summary.healthReason
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get("/category-spending", async (req, res) => {
    try {
        const data = await financeService.getSpendingByCategory();
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// Income Endpoints
// ==========================================

router.get("/income", async (req, res) => {
    try {
        const rows = await financeService.getAllIncome();
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/income", async (req, res) => {
    try {
        const { source, amount, date, description } = req.body;
        const newRecord = await financeService.addIncome({ source, amount, date, description });
        res.status(201).json({
            success: true,
            message: "Income added successfully",
            data: newRecord
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.put("/income/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { source, amount, date, description } = req.body;
        const updated = await financeService.updateIncome(id, { source, amount, date, description });
        res.json({
            success: true,
            message: "Income updated successfully",
            data: updated
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/income/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await financeService.deleteIncome(id);
        res.json({
            success: true,
            message: "Income deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// Expense Endpoints
// ==========================================

router.get("/expense", async (req, res) => {
    try {
        const rows = await financeService.getAllExpenses();
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/expense", async (req, res) => {
    try {
        const { category, amount, date, description, payment_method } = req.body;
        const newRecord = await financeService.addExpense({ category, amount, date, description, payment_method });
        res.status(201).json({
            success: true,
            message: "Expense recorded successfully",
            data: newRecord
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.put("/expense/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { category, amount, date, description, payment_method } = req.body;
        const updated = await financeService.updateExpense(id, { category, amount, date, description, payment_method });
        res.json({
            success: true,
            message: "Expense updated successfully",
            data: updated
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/expense/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await financeService.deleteExpense(id);
        res.json({
            success: true,
            message: "Expense deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// Budget Endpoints
// ==========================================

router.get("/budget", async (req, res) => {
    try {
        const rows = await financeService.getAllBudgets();
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/budget", async (req, res) => {
    try {
        const { category, amount, month } = req.body;
        const newRecord = await financeService.addBudget({ category, amount, month });
        res.status(201).json({
            success: true,
            message: "Budget created successfully",
            data: newRecord
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.put("/budget/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { category, amount, month } = req.body;
        const updated = await financeService.updateBudget(id, { category, amount, month });
        res.json({
            success: true,
            message: "Budget updated successfully",
            data: updated
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/budget/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await financeService.deleteBudget(id);
        res.json({
            success: true,
            message: "Budget deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// Savings Goals Endpoints
// ==========================================

router.get("/savings", async (req, res) => {
    try {
        const rows = await financeService.getAllSavings();
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/savings", async (req, res) => {
    try {
        const { goal_name, target_amount, current_amount, deadline } = req.body;
        const newGoal = await financeService.addSavings({ goal_name, target_amount, current_amount, deadline });
        res.status(201).json({
            success: true,
            message: "Savings goal created successfully",
            data: newGoal
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.put("/savings/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { goal_name, target_amount, current_amount, deadline, status } = req.body;
        const updated = await financeService.updateSavings(id, { goal_name, target_amount, current_amount, deadline, status });
        res.json({
            success: true,
            message: "Savings goal updated successfully",
            data: updated
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.post("/savings/:id/contribute", async (req, res) => {
    try {
        const id = req.params.id;
        const { amount } = req.body;
        const result = await financeService.addContribution(id, amount);
        res.json({
            success: true,
            message: `Contributed Rs. ${Number(amount).toLocaleString()} to savings goal!`,
            data: result
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/savings/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await financeService.deleteSavings(id);
        res.json({
            success: true,
            message: "Savings goal deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// Recurring Expenses Endpoints
// ==========================================

router.get("/recurring", async (req, res) => {
    try {
        const rows = await financeService.getAllRecurring();
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/recurring", async (req, res) => {
    try {
        const { name, amount, frequency, next_date } = req.body;
        const newRecord = await financeService.addRecurring({ name, amount, frequency, next_date });
        res.status(201).json({
            success: true,
            message: "Recurring expense added successfully",
            data: newRecord
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.put("/recurring/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { name, amount, frequency, next_date } = req.body;
        const updated = await financeService.updateRecurring(id, { name, amount, frequency, next_date });
        res.json({
            success: true,
            message: "Recurring expense updated successfully",
            data: updated
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/recurring/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await financeService.deleteRecurring(id);
        res.json({
            success: true,
            message: "Recurring expense deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// Debt Management Endpoints
// ==========================================

router.get("/debt", async (req, res) => {
    try {
        const rows = await financeService.getAllDebts();
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/debt", async (req, res) => {
    try {
        const { name, total_amount, remaining_amount, interest_rate, monthly_payment } = req.body;
        const newDebt = await financeService.addDebt({ name, total_amount, remaining_amount, interest_rate, monthly_payment });
        res.status(201).json({
            success: true,
            message: "Debt entry recorded successfully",
            data: newDebt
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.put("/debt/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { name, total_amount, remaining_amount, interest_rate, monthly_payment } = req.body;
        const updated = await financeService.updateDebt(id, { name, total_amount, remaining_amount, interest_rate, monthly_payment });
        res.json({
            success: true,
            message: "Debt updated successfully",
            data: updated
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.post("/debt/:id/pay", async (req, res) => {
    try {
        const id = req.params.id;
        const { amount } = req.body;
        const result = await financeService.recordDebtPayment(id, amount);
        res.json({
            success: true,
            message: `Payment of Rs. ${Number(amount).toLocaleString()} applied to debt.`,
            data: result
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/debt/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await financeService.deleteDebt(id);
        res.json({
            success: true,
            message: "Debt record deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// In-App Alert History & Rules
// ==========================================

router.get("/alerts", async (req, res) => {
    try {
        const { status, search, limit } = req.query;
        const history = await alertService.getHistory({ status, search, limit });
        res.json({ success: true, data: history });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.delete("/alerts/clear", async (req, res) => {
    try {
        const result = await alertService.clearHistory();
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get("/rules", async (req, res) => {
    try {
        const rules = await alertService.getSavedRules();
        res.json({ success: true, data: rules });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/rules", async (req, res) => {
    try {
        const { rule_name, rule_text, description } = req.body;
        const saved = await alertService.saveRule({ rule_name, rule_text, description });
        res.status(201).json({
            success: true,
            message: "Rule saved successfully",
            data: saved
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

router.delete("/rules/:id", async (req, res) => {
    try {
        const id = req.params.id;
        await alertService.deleteRule(id);
        res.json({
            success: true,
            message: "Rule deleted successfully",
            deletedId: id
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// ==========================================
// Demo Mode Control
// ==========================================

router.post("/demo/seed", async (req, res) => {
    try {
        const result = await financeService.seedDemoData();
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post("/demo/reset", async (req, res) => {
    try {
        const result = await financeService.resetAllData();
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
