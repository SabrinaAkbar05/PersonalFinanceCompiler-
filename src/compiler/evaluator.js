/**
 * Financial Rule Compiler - Phase 5: Controlled Evaluator
 * Safely evaluates AST condition trees against real financial database metrics.
 * NEVER uses JavaScript eval(). Completely sandboxed and deterministic.
 */

function evaluate(ast, financialData = {}) {
    if (!ast || ast.type !== "Rule") {
        throw new Error("Evaluation error: Valid AST Rule required");
    }

    if (!financialData || typeof financialData !== "object") {
        financialData = {};
    }

    // Default safe fallback numbers if any metric is not defined
    const safeData = {
        income: Number(financialData.income) || 0,
        expense: Number(financialData.expense !== undefined ? financialData.expense : financialData.expenses) || 0,
        balance: Number(financialData.balance !== undefined ? financialData.balance : (Number(financialData.income || 0) - Number(financialData.expense || 0))) || 0,
        budget: Number(financialData.budget !== undefined ? financialData.budget : (financialData.budgetAmount || 0)),
        current: Number(financialData.current !== undefined ? financialData.current : (financialData.current_amount || 0)),
        target: Number(financialData.target !== undefined ? financialData.target : (financialData.target_amount || 0)),
        recurring: Number(financialData.recurring !== undefined ? financialData.recurring : (financialData.recurring_amount || 0)),
        debt: Number(financialData.debt !== undefined ? financialData.debt : (financialData.remaining_amount || 0))
    };

    const conditionTrace = [];

    function resolveValue(val) {
        if (typeof val === "number") {
            return val;
        }
        if (typeof val === "string") {
            const key = val.toLowerCase();
            if (safeData[key] !== undefined) {
                return safeData[key];
            }
            const parsed = parseFloat(val);
            if (!isNaN(parsed)) {
                return parsed;
            }
            throw new Error(`Evaluation error: Undefined variable or invalid numeric literal '${val}'`);
        }
        throw new Error(`Evaluation error: Unsupported value type '${typeof val}'`);
    }

    function evaluateComparison(node) {
        const leftVal = resolveValue(node.left);
        const rightVal = resolveValue(node.right);
        const op = node.operator;

        let passed = false;
        switch (op) {
            case ">":
                passed = leftVal > rightVal;
                break;
            case "<":
                passed = leftVal < rightVal;
                break;
            case ">=":
                passed = leftVal >= rightVal;
                break;
            case "<=":
                passed = leftVal <= rightVal;
                break;
            case "==":
            case "=":
                passed = leftVal === rightVal;
                break;
            case "!=":
                passed = leftVal !== rightVal;
                break;
            default:
                throw new Error(`Evaluation error: Unsupported comparison operator '${op}'`);
        }

        const traceEntry = {
            expression: `${node.left} ${op} ${node.right}`,
            leftVariable: typeof node.left === "string" ? node.left : null,
            leftValue: leftVal,
            operator: op,
            rightVariable: typeof node.right === "string" ? node.right : null,
            rightValue: rightVal,
            result: passed
        };
        conditionTrace.push(traceEntry);

        return passed;
    }

    function evaluateNode(node) {
        if (!node) return false;

        if (node.type === "Condition") {
            return evaluateComparison(node);
        }

        if (node.type === "UnaryExpression") {
            if (node.operator === "NOT") {
                const subResult = evaluateNode(node.argument);
                conditionTrace.push({
                    expression: `NOT (${subResult})`,
                    result: !subResult
                });
                return !subResult;
            }
        }

        if (node.type === "LogicalExpression") {
            const leftResult = evaluateNode(node.left);
            if (node.operator === "AND") {
                if (!leftResult) return false; // short-circuit
                const rightResult = evaluateNode(node.right);
                return leftResult && rightResult;
            } else if (node.operator === "OR") {
                if (leftResult) return true; // short-circuit
                const rightResult = evaluateNode(node.right);
                return leftResult || rightResult;
            }
        }

        // Fallback for flat condition arrays
        if (node.condition) {
            return evaluateNode(node.condition);
        }

        return false;
    }

    // Evaluate root expression
    let isTriggered = false;

    if (ast.condition) {
        isTriggered = evaluateNode(ast.condition);
    } else if (ast.conditions && ast.conditions.length > 0) {
        let currentResult = evaluateComparison(ast.conditions[0]);
        for (let i = 1; i < ast.conditions.length; i++) {
            const cond = ast.conditions[i];
            const op = cond.operator || "AND";
            const rightResult = evaluateComparison(cond.condition || cond);
            if (op === "AND") currentResult = currentResult && rightResult;
            else if (op === "OR") currentResult = currentResult || rightResult;
        }
        isTriggered = currentResult;
    }

    // IMPORTANT: Actions ONLY execute if condition evaluated to TRUE!
    const actionName = isTriggered && ast.action ? ast.action.name : null;
    const actionMessage = isTriggered && ast.action ? ast.action.message : null;

    return {
        triggered: Boolean(isTriggered),
        status: isTriggered ? "TRIGGERED" : "NOT_TRIGGERED",
        action: actionName,
        message: actionMessage,
        conditionTrace: conditionTrace,
        financialDataUsed: safeData,
        evaluatedAt: new Date().toISOString()
    };
}

module.exports = {
    evaluate
};
