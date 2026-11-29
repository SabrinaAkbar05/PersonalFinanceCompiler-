/**
 * Financial Rule Compiler - Phase 3: Semantic Analysis
 * Validates variables, operations, action signatures, and builds the Symbol Table.
 */

const ALLOWED_VARIABLES = {
    income: {
        description: "Total monthly or accumulated income",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    expense: {
        description: "Total monthly or accumulated expenses",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    balance: {
        description: "Net disposable balance (income - expense)",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    budget: {
        description: "Assigned budget limit for the active period/category",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    current: {
        description: "Current accumulated amount in active savings goal",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    target: {
        description: "Target savings threshold for active goal",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    recurring: {
        description: "Recurring recurring expense charge",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    },
    debt: {
        description: "Total outstanding debt principal",
        dataType: "Number (Currency)",
        unit: "PKR / Rs."
    }
};

const ALLOWED_ACTIONS = new Set(["alert", "notify", "warn", "flag", "log"]);

const ALLOWED_OPERATORS = new Set([">", "<", ">=", "<=", "==", "!=", "="]);

function semanticError(message, node) {
    const line = node && node.loc ? node.loc.line : 1;
    const col = node && node.loc ? node.loc.col : 1;
    const err = new Error(`Semantic error: ${message} (at line ${line}, col ${col})`);
    err.phase = "Semantic Analysis";
    err.line = line;
    err.col = col;
    return err;
}

function analyze(ast, financialData = null) {
    if (!ast || ast.type !== "Rule") {
        const err = new Error("Semantic error: Invalid AST structure passed to Semantic Analyzer");
        err.phase = "Semantic Analysis";
        throw err;
    }

    const symbolTable = {};
    const referencedVariables = new Set();
    const warnings = [];

    // Helper to validate a variable name
    function validateVariable(varName, node) {
        if (typeof varName !== "string") return;
        const normalized = varName.toLowerCase();

        if (!ALLOWED_VARIABLES[normalized]) {
            const allowedList = Object.keys(ALLOWED_VARIABLES).join(", ");
            throw semanticError(
                `Unknown financial variable '${varName}'. Allowed variables are: ${allowedList}`,
                node
            );
        }

        referencedVariables.add(normalized);

        const currentVal = financialData && financialData[normalized] !== undefined
            ? financialData[normalized]
            : null;

        if (!symbolTable[normalized]) {
            symbolTable[normalized] = {
                name: normalized,
                type: ALLOWED_VARIABLES[normalized].dataType,
                scope: "Global Financial State",
                description: ALLOWED_VARIABLES[normalized].description,
                currentValue: currentVal,
                usageCount: 1,
                line: node && node.loc ? node.loc.line : 1,
                col: node && node.loc ? node.loc.col : 1
            };
        } else {
            symbolTable[normalized].usageCount++;
        }
    }

    // Traverse condition tree
    function checkNode(node) {
        if (!node) return;

        if (node.type === "Condition") {
            // Check operator
            if (!ALLOWED_OPERATORS.has(node.operator)) {
                throw semanticError(`Unsupported comparison operator '${node.operator}'`, node);
            }

            // Left operand
            if (typeof node.left === "string") {
                validateVariable(node.left, node);
            } else if (typeof node.left !== "number") {
                throw semanticError("Condition left operand must be a financial variable or number", node);
            }

            // Right operand
            if (typeof node.right === "string") {
                validateVariable(node.right, node);
            } else if (typeof node.right !== "number") {
                throw semanticError("Condition right operand must be a number or financial variable", node);
            }

            // Type compatibility check: both numeric values or variables
            // Logical check: comparison between identical variables (e.g. balance > balance)
            if (typeof node.left === "string" && typeof node.right === "string" && node.left.toLowerCase() === node.right.toLowerCase()) {
                warnings.push(`Comparing variable '${node.left}' against itself is redundant`);
            }
        } else if (node.type === "LogicalExpression") {
            if (node.operator !== "AND" && node.operator !== "OR") {
                throw semanticError(`Unsupported logical operator '${node.operator}'`, node);
            }
            checkNode(node.left);
            checkNode(node.right);
        } else if (node.type === "UnaryExpression") {
            if (node.operator !== "NOT") {
                throw semanticError(`Unsupported unary operator '${node.operator}'`, node);
            }
            checkNode(node.argument);
        }
    }

    // Check main expression tree or conditions list
    if (ast.condition) {
        checkNode(ast.condition);
    } else if (ast.conditions && Array.isArray(ast.conditions)) {
        for (const cond of ast.conditions) {
            checkNode(cond.condition || cond);
        }
    } else {
        throw semanticError("Rule does not contain any condition expression", ast);
    }

    // Validate Action
    if (!ast.action) {
        throw semanticError("Rule is missing an action clause", ast);
    }

    const actionName = (ast.action.name || "").toLowerCase();
    if (!ALLOWED_ACTIONS.has(actionName)) {
        const allowedList = Array.from(ALLOWED_ACTIONS).join(", ");
        throw semanticError(
            `Unsupported action '${ast.action.name}'. Allowed actions are: ${allowedList}`,
            ast.action
        );
    }

    if (typeof ast.action.message !== "string" || ast.action.message.trim().length === 0) {
        throw semanticError("Action message must be a non-empty string literal", ast.action);
    }

    return {
        success: true,
        symbolTable: symbolTable,
        referencedVariables: Array.from(referencedVariables),
        warnings: warnings
    };
}

module.exports = {
    analyze,
    ALLOWED_VARIABLES,
    ALLOWED_ACTIONS
};
