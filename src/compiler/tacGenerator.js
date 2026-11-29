/**
 * Financial Rule Compiler - Phase 4: Intermediate Code Generation
 * Generates Three Address Code (TAC) with proper conditional control flow (quadruples/triples).
 *
 * Example TAC:
 *   1: t1 = balance > 50000
 *   2: IF_FALSE t1 GOTO L1
 *   3: ALERT "Good Savings"
 *   4: L1:
 */

function generateTAC(ast) {
    if (!ast || ast.type !== "Rule") {
        throw new Error("TAC Generator error: Valid Rule AST required");
    }

    const instructions = [];
    let tempCounter = 1;
    let labelCounter = 1;

    function newTemp() {
        return "t" + (tempCounter++);
    }

    function newLabel() {
        return "L" + (labelCounter++);
    }

    function addInstruction(op, arg1 = "", arg2 = "", result = "", comment = "") {
        let text = "";

        if (op === "LABEL") {
            text = `${result}:`;
        } else if (op === "IF_FALSE") {
            text = `IF_FALSE ${arg1} GOTO ${result}`;
        } else if (op === "IF_TRUE") {
            text = `IF_TRUE ${arg1} GOTO ${result}`;
        } else if (op === "GOTO") {
            text = `GOTO ${result}`;
        } else if (op === "ALERT" || op === "NOTIFY" || op === "WARN" || op === "FLAG" || op === "ACTION") {
            text = `${op} "${arg1}"`;
        } else if (op === "NOT") {
            text = `${result} = NOT ${arg1}`;
        } else if (arg2 !== "" && arg2 !== null && arg2 !== undefined) {
            text = `${result} = ${arg1} ${op} ${arg2}`;
        } else {
            text = `${result} = ${arg1}`;
        }

        const inst = {
            index: instructions.length + 1,
            op: op,
            arg1: String(arg1),
            arg2: String(arg2 || ""),
            result: String(result || ""),
            text: text,
            comment: comment
        };
        instructions.push(inst);
        return inst;
    }

    // Recursively emit TAC for expressions, returning the name of the temporary variable holding the result
    function emitExpression(node) {
        if (!node) return null;

        if (node.type === "Condition") {
            const temp = newTemp();
            addInstruction(
                node.operator,
                node.left,
                node.right,
                temp,
                `Evaluate condition: ${node.left} ${node.operator} ${node.right}`
            );
            return temp;
        }

        if (node.type === "UnaryExpression") {
            if (node.operator === "NOT") {
                const subTemp = emitExpression(node.argument);
                const temp = newTemp();
                addInstruction("NOT", subTemp, "", temp, `Negate ${subTemp}`);
                return temp;
            }
        }

        if (node.type === "LogicalExpression") {
            const leftTemp = emitExpression(node.left);
            const rightTemp = emitExpression(node.right);
            const temp = newTemp();
            addInstruction(
                node.operator,
                leftTemp,
                rightTemp,
                temp,
                `Logical ${node.operator} between ${leftTemp} and ${rightTemp}`
            );
            return temp;
        }

        // Fallback for flattened legacy structures
        if (node.condition) {
            return emitExpression(node.condition);
        }

        return null;
    }

    // Emit condition evaluation
    let finalConditionTemp = null;

    if (ast.condition) {
        finalConditionTemp = emitExpression(ast.condition);
    } else if (ast.conditions && ast.conditions.length > 0) {
        // Fallback for flat conditions
        let prevTemp = null;
        for (const cond of ast.conditions) {
            if (cond.type === "Condition") {
                const t = newTemp();
                addInstruction(cond.operator, cond.left, cond.right, t);
                prevTemp = t;
            } else if (cond.type === "LogicalExpression") {
                const rightCond = cond.condition || cond;
                const t = newTemp();
                addInstruction(rightCond.operator, rightCond.left, rightCond.right, t);
                const logicT = newTemp();
                addInstruction(cond.operator, prevTemp, t, logicT);
                prevTemp = logicT;
            }
        }
        finalConditionTemp = prevTemp;
    }

    if (!finalConditionTemp) {
        finalConditionTemp = "t1";
    }

    // CONTROL FLOW:
    // If condition evaluates to FALSE, jump past the alert action!
    const exitLabel = newLabel();

    addInstruction(
        "IF_FALSE",
        finalConditionTemp,
        "",
        exitLabel,
        `Branch to ${exitLabel} if condition is FALSE`
    );

    // Conditional Action Body
    const actionName = (ast.action && ast.action.name ? ast.action.name : "ALERT").toUpperCase();
    const actionMessage = ast.action && ast.action.message ? ast.action.message : "";

    addInstruction(
        actionName,
        actionMessage,
        "",
        "",
        "Execute triggered action only on TRUE"
    );

    // End Label
    addInstruction(
        "LABEL",
        "",
        "",
        exitLabel,
        "Target label for FALSE condition branch"
    );

    return instructions;
}

module.exports = {
    generateTAC
};
