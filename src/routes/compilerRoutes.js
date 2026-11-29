/**
 * Compiler Routes - Coordinates the 5-phase compiler pipeline
 *
 * Pipeline Order:
 *   Phase 1: Lexical Analysis (Tokens)
 *   Phase 2: Syntax Analysis (AST)
 *   Phase 3: Semantic Analysis (Symbol Table & Type Checking)
 *   Phase 4: Intermediate Code Generation (Three Address Code)
 *   Phase 5: Evaluation (Runtime Execution against live DB data)
 *
 * If any phase fails, subsequent phases are strictly aborted.
 */

const express = require("express");
const router = express.Router();
const db = require("../database/database");
const { tokenize } = require("../compiler/lexer");
const { parse } = require("../compiler/parser");
const { analyze } = require("../compiler/semanticAnalyzer");
const { generateTAC } = require("../compiler/tacGenerator");
const { evaluate } = require("../compiler/evaluator");
const alertService = require("../services/alertService");
const financeService = require("../services/financeService");

// Helper to gather complete real financial data snapshot
async function getFinancialDataSnapshot(category = null, month = null, goalName = null, recurringName = null, debtName = null) {
    const summary = await financeService.getSummary();

    let budgetVal = summary.totalBudget;
    if (category) {
        const budgetRow = await db.getAsync(
            "SELECT amount FROM budgets WHERE LOWER(category) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [category]
        );
        if (budgetRow) budgetVal = budgetRow.amount;
    }

    let currentSavings = 0;
    let targetSavings = 0;
    if (goalName) {
        const goalRow = await db.getAsync(
            "SELECT current_amount, target_amount FROM savings_goals WHERE LOWER(goal_name) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [goalName]
        );
        if (goalRow) {
            currentSavings = goalRow.current_amount;
            targetSavings = goalRow.target_amount;
        }
    } else {
        const firstGoal = await db.getAsync("SELECT current_amount, target_amount FROM savings_goals ORDER BY id DESC LIMIT 1");
        if (firstGoal) {
            currentSavings = firstGoal.current_amount;
            targetSavings = firstGoal.target_amount;
        }
    }

    let recurringVal = 0;
    if (recurringName) {
        const recRow = await db.getAsync(
            "SELECT amount FROM recurring_expenses WHERE LOWER(name) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [recurringName]
        );
        if (recRow) recurringVal = recRow.amount;
    } else {
        const firstRec = await db.getAsync("SELECT amount FROM recurring_expenses ORDER BY id DESC LIMIT 1");
        if (firstRec) recurringVal = firstRec.amount;
    }

    let debtVal = summary.totalDebt;
    if (debtName) {
        const debtRow = await db.getAsync(
            "SELECT remaining_amount FROM debts WHERE LOWER(name) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [debtName]
        );
        if (debtRow) debtVal = debtRow.remaining_amount;
    }

    return {
        income: summary.totalIncome,
        expense: summary.totalExpenses,
        balance: summary.balance,
        budget: budgetVal,
        current: currentSavings,
        target: targetSavings,
        recurring: recurringVal,
        debt: debtVal
    };
}

// ==========================================
// Main Compiler Pipeline Endpoint: /compile
// ==========================================

router.post("/compile", async (req, res) => {
    const { rule, rule_name = "Rule Compilation", context = {} } = req.body;

    if (!rule || typeof rule !== "string" || rule.trim().length === 0) {
        return res.status(400).json({
            success: false,
            failedPhase: "Input Validation",
            error: "Please enter a financial rule string.",
            tip: 'Example: IF balance > 50000 THEN alert "Good Savings"'
        });
    }

    const trimmedRule = rule.trim();
    let currentPhase = "Lexical Analysis";

    try {
        // --- PHASE 1: LEXICAL ANALYSIS ---
        currentPhase = "Lexical Analysis";
        const tokens = tokenize(trimmedRule);

        // --- PHASE 2: SYNTAX ANALYSIS ---
        currentPhase = "Syntax Analysis";
        const ast = parse(tokens);

        // --- LOAD REAL FINANCIAL DATA ---
        const financialData = await getFinancialDataSnapshot(
            context.category,
            context.month,
            context.goalName,
            context.recurringName,
            context.debtName
        );

        // --- PHASE 3: SEMANTIC ANALYSIS ---
        currentPhase = "Semantic Analysis";
        const semantic = analyze(ast, financialData);

        // --- PHASE 4: INTERMEDIATE CODE GENERATION ---
        currentPhase = "Intermediate Code Generation";
        const tac = generateTAC(ast);

        // --- PHASE 5: EVALUATION ---
        currentPhase = "Evaluation";
        const evaluation = evaluate(ast, financialData);

        // Log evaluation into in-app alert history
        await alertService.logEvaluation({
            rule_name: rule_name,
            source_rule: trimmedRule,
            evaluation: evaluation,
            financialData: financialData
        });

        // Dynamic Educational Explanations (Interactive Learn Mode)
        const explanations = {
            phase1: {
                title: "Phase 1: Lexical Analysis",
                description: `The lexer scanned the raw source text character-by-character and divided it into ${tokens.length} atomic tokens. It recognized keywords (${tokens.filter(t => t.type === 'KEYWORD').map(t => t.value).join(', ') || 'none'}), operators, identifiers, and literals with character positions.`,
                status: "PASSED"
            },
            phase2: {
                title: "Phase 2: Syntax Analysis (Parsing)",
                description: `The parser verified the grammatical structure using formal DSL rules and constructed a genuine Abstract Syntax Tree (AST) representing condition logic and action bindings.`,
                status: "PASSED"
            },
            phase3: {
                title: "Phase 3: Semantic Analysis",
                description: `The semantic analyzer validated that all referenced metrics (${Object.keys(semantic.symbolTable).join(', ')}) are supported financial variables, confirmed operator compatibility, validated the '${ast.action.name}' action signature, and constructed the Symbol Table.`,
                status: "PASSED"
            },
            phase4: {
                title: "Phase 4: Intermediate Code Generation (TAC)",
                description: `The code generator translated the AST into ${tac.length} Three Address Code quadruples/triples with temporary variables (t1, t2...) and conditional branch logic (IF_FALSE GOTO) to guard action execution.`,
                status: "PASSED"
            },
            phase5: {
                title: "Phase 5: Evaluation & Execution",
                description: evaluation.triggered
                    ? `The sandboxed evaluator compared real database values (${evaluation.conditionTrace.map(t => `${t.expression} -> [${t.leftValue} ${t.operator} ${t.rightValue}] = ${t.result}`).join('; ')}). Condition evaluated to TRUE. Action '${evaluation.action}' executed with in-app notification: "${evaluation.message}".`
                    : `The sandboxed evaluator verified actual database values. Condition evaluated to FALSE (${evaluation.conditionTrace.map(t => `${t.leftValue} ${t.operator} ${t.rightValue}`).join('; ')}). The action was strictly suppressed.`,
                status: evaluation.triggered ? "TRIGGERED" : "SUPPRESSED"
            }
        };

        return res.json({
            success: true,
            source: trimmedRule,
            tokens: tokens,
            ast: ast,
            symbolTable: semantic.symbolTable,
            tac: tac,
            financialData: financialData,
            evaluation: evaluation,
            explanations: explanations,
            compiledAt: new Date().toISOString()
        });

    } catch (err) {
        return res.status(400).json({
            success: false,
            failedPhase: err.phase || currentPhase,
            error: err.message,
            line: err.line || 1,
            col: err.col || 1,
            tip: getRemediationTip(err.phase || currentPhase, err.message)
        });
    }
});

function getRemediationTip(phase, message) {
    if (phase === "Lexical Analysis") {
        return "Check for unrecognized characters, unmatched quotes (\"), or invalid symbols in your rule.";
    }
    if (phase === "Syntax Analysis") {
        return "Verify DSL structure: 'IF <condition> THEN <action> \"<message>\"'. E.g. 'IF balance > 50000 THEN alert \"Good Savings\"'. Ensure operators like >, <, >=, <=, == are between variables and numbers.";
    }
    if (phase === "Semantic Analysis") {
        return "Ensure variable names are valid: income, expense, balance, budget, current, target, recurring, debt. Ensure actions are: alert, notify, warn, or flag.";
    }
    if (phase === "Intermediate Code Generation") {
        return "Review conditional structure to ensure all branches terminate cleanly.";
    }
    return "Check that your financial database is populated with valid numbers.";
}

// ==========================================
// Category Budget Evaluation
// ==========================================

router.post("/evaluate-budget", async (req, res) => {
    try {
        const { rule, category, month } = req.body;
        if (!rule || !category || !month) {
            return res.status(400).json({ success: false, error: "Rule, category, and month are required." });
        }

        const budgetRow = await db.getAsync(
            "SELECT amount FROM budgets WHERE LOWER(category) = LOWER(?) AND month = ? ORDER BY id DESC LIMIT 1",
            [category, month]
        );
        const expenseRow = await db.getAsync(
            "SELECT COALESCE(SUM(amount), 0) AS totalExpenses FROM expenses WHERE LOWER(category) = LOWER(?) AND strftime('%Y-%m', date) = ?",
            [category, month]
        );

        const budget = budgetRow ? budgetRow.amount : 0;
        const expense = expenseRow ? expenseRow.totalExpenses : 0;
        const financialData = { expense, budget, balance: budget - expense };

        const tokens = tokenize(rule);
        const ast = parse(tokens);
        analyze(ast, financialData);
        const tac = generateTAC(ast);
        const evaluation = evaluate(ast, financialData);

        res.json({
            success: true,
            rule,
            category,
            month,
            financialData,
            tac,
            evaluation
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message, phase: err.phase });
    }
});

// ==========================================
// Savings Goal Evaluation
// ==========================================

router.post("/evaluate-savings", async (req, res) => {
    try {
        const { rule, goalName } = req.body;
        if (!rule || !goalName) {
            return res.status(400).json({ success: false, error: "Rule and goalName are required." });
        }

        const row = await db.getAsync(
            "SELECT target_amount, current_amount FROM savings_goals WHERE LOWER(goal_name) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [goalName]
        );
        if (!row) {
            return res.status(404).json({ success: false, error: `Savings goal '${goalName}' not found.` });
        }

        const financialData = { current: row.current_amount, target: row.target_amount };
        const tokens = tokenize(rule);
        const ast = parse(tokens);
        analyze(ast, financialData);
        const tac = generateTAC(ast);
        const evaluation = evaluate(ast, financialData);

        res.json({
            success: true,
            rule,
            goalName,
            financialData,
            tac,
            evaluation
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message, phase: err.phase });
    }
});

// ==========================================
// Recurring Expense Evaluation
// ==========================================

router.post("/evaluate-recurring", async (req, res) => {
    try {
        const { rule, recurringName } = req.body;
        if (!rule || !recurringName) {
            return res.status(400).json({ success: false, error: "Rule and recurringName are required." });
        }

        const row = await db.getAsync(
            "SELECT amount, frequency FROM recurring_expenses WHERE LOWER(name) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [recurringName]
        );
        if (!row) {
            return res.status(404).json({ success: false, error: `Recurring expense '${recurringName}' not found.` });
        }

        const financialData = { recurring: row.amount };
        const tokens = tokenize(rule);
        const ast = parse(tokens);
        analyze(ast, financialData);
        const tac = generateTAC(ast);
        const evaluation = evaluate(ast, financialData);

        res.json({
            success: true,
            rule,
            recurringName,
            frequency: row.frequency,
            financialData,
            tac,
            evaluation
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message, phase: err.phase });
    }
});

// ==========================================
// Debt Evaluation
// ==========================================

router.post("/evaluate-debt", async (req, res) => {
    try {
        const { rule, debtName } = req.body;
        if (!rule || !debtName) {
            return res.status(400).json({ success: false, error: "Rule and debtName are required." });
        }

        const row = await db.getAsync(
            "SELECT remaining_amount, total_amount, interest_rate FROM debts WHERE LOWER(name) = LOWER(?) ORDER BY id DESC LIMIT 1",
            [debtName]
        );
        if (!row) {
            return res.status(404).json({ success: false, error: `Debt '${debtName}' not found.` });
        }

        const financialData = { debt: row.remaining_amount, total: row.total_amount };
        const tokens = tokenize(rule);
        const ast = parse(tokens);
        analyze(ast, financialData);
        const tac = generateTAC(ast);
        const evaluation = evaluate(ast, financialData);

        res.json({
            success: true,
            rule,
            debtName,
            totalAmount: row.total_amount,
            remainingAmount: row.remaining_amount,
            interestRate: row.interest_rate,
            financialData,
            tac,
            evaluation
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message, phase: err.phase });
    }
});

module.exports = router;
