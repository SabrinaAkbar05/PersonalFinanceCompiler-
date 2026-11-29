/**
 * Financial Rule Compiler - Phase 2: Syntax Analysis (Parser)
 * Parses a token stream into an Abstract Syntax Tree (AST) using recursive descent.
 *
 * Grammar:
 *   Rule               -> "IF" Expression "THEN" Action
 *   Expression         -> LogicalOr
 *   LogicalOr          -> LogicalAnd ( "OR" LogicalAnd )*
 *   LogicalAnd         -> UnaryCondition ( "AND" UnaryCondition )*
 *   UnaryCondition     -> "NOT" UnaryCondition | PrimaryCondition
 *   PrimaryCondition   -> "(" Expression ")" | Comparison
 *   Comparison         -> Operand RelationalOperator Operand
 *   Operand            -> IDENTIFIER | NUMBER
 *   Action             -> IDENTIFIER STRING
 */

function parse(tokens) {
    if (!tokens || !Array.isArray(tokens) || tokens.length === 0) {
        const err = new Error("Syntax error: Empty token stream. Rule cannot be empty.");
        err.phase = "Syntax Analysis";
        throw err;
    }

    let pos = 0;

    function current() {
        return tokens[pos] || null;
    }

    function peek(offset = 1) {
        return tokens[pos + offset] || null;
    }

    function isAtEnd() {
        return pos >= tokens.length;
    }

    function syntaxError(message, token) {
        const t = token || current() || tokens[tokens.length - 1];
        const line = t ? t.line : 1;
        const col = t ? t.col : 1;
        const err = new Error(`Syntax error: ${message} (at line ${line}, column ${col})`);
        err.phase = "Syntax Analysis";
        err.line = line;
        err.col = col;
        err.token = t;
        return err;
    }

    function matchKeyword(kw) {
        const t = current();
        if (t && t.type === "KEYWORD" && t.value.toUpperCase() === kw.toUpperCase()) {
            pos++;
            return t;
        }
        return null;
    }

    function consume(type, expectedValue = null, errorMessage = null) {
        const t = current();
        if (!t) {
            throw syntaxError(errorMessage || `Unexpected end of input. Expected ${type}${expectedValue ? ` '${expectedValue}'` : ""}`);
        }

        if (t.type !== type || (expectedValue !== null && t.value !== expectedValue)) {
            const expectedStr = expectedValue ? `'${expectedValue}'` : type;
            const actualStr = `'${t.lexeme || t.value}' (${t.type})`;
            throw syntaxError(errorMessage || `Expected ${expectedStr} but found ${actualStr}`, t);
        }

        pos++;
        return t;
    }

    // Rule -> IF Expression THEN Action
    function parseRule() {
        const ifToken = consume("KEYWORD", "IF", "A financial rule must start with keyword 'IF'");

        const conditionAst = parseExpression();

        const thenToken = matchKeyword("THEN");
        if (!thenToken) {
            throw syntaxError("Missing 'THEN' keyword after condition expression", current());
        }

        const actionNode = parseAction();

        if (!isAtEnd()) {
            const extra = current();
            throw syntaxError(`Unexpected extra token '${extra.lexeme || extra.value}' after action`, extra);
        }

        // Collect flat condition list for backward compatibility & multi-level TAC generation
        const flattened = flattenConditions(conditionAst);

        return {
            type: "Rule",
            condition: conditionAst,
            conditions: flattened, // For backward compatibility with simpler viewers & engines
            action: actionNode,
            loc: {
                startLine: ifToken.line,
                startCol: ifToken.col,
                endLine: actionNode.loc ? actionNode.loc.endLine : ifToken.line,
                endCol: actionNode.loc ? actionNode.loc.endCol : ifToken.col
            }
        };
    }

    function parseExpression() {
        return parseLogicalOr();
    }

    // LogicalOr -> LogicalAnd ( "OR" LogicalAnd )*
    function parseLogicalOr() {
        let left = parseLogicalAnd();

        while (true) {
            const orToken = matchKeyword("OR");
            if (!orToken) break;

            const right = parseLogicalAnd();
            left = {
                type: "LogicalExpression",
                operator: "OR",
                left: left,
                right: right,
                loc: {
                    line: orToken.line,
                    col: orToken.col
                }
            };
        }

        return left;
    }

    // LogicalAnd -> UnaryCondition ( "AND" UnaryCondition )*
    function parseLogicalAnd() {
        let left = parseUnaryCondition();

        while (true) {
            const andToken = matchKeyword("AND");
            if (!andToken) break;

            const right = parseUnaryCondition();
            left = {
                type: "LogicalExpression",
                operator: "AND",
                left: left,
                right: right,
                loc: {
                    line: andToken.line,
                    col: andToken.col
                }
            };
        }

        return left;
    }

    // UnaryCondition -> "NOT" UnaryCondition | PrimaryCondition
    function parseUnaryCondition() {
        const notToken = matchKeyword("NOT");
        if (notToken) {
            const operand = parseUnaryCondition();
            return {
                type: "UnaryExpression",
                operator: "NOT",
                argument: operand,
                loc: {
                    line: notToken.line,
                    col: notToken.col
                }
            };
        }

        return parsePrimaryCondition();
    }

    // PrimaryCondition -> "(" Expression ")" | Comparison
    function parsePrimaryCondition() {
        const t = current();
        if (t && t.type === "PUNCTUATION" && t.value === "(") {
            consume("PUNCTUATION", "(");
            const expr = parseExpression();
            consume("PUNCTUATION", ")", "Expected closing ')' after expression");
            return expr;
        }

        return parseComparison();
    }

    // Comparison -> Operand RelationalOperator Operand
    function parseComparison() {
        const leftToken = current();
        if (!leftToken || (leftToken.type !== "IDENTIFIER" && leftToken.type !== "NUMBER")) {
            throw syntaxError("Expected financial variable or number in condition", leftToken);
        }
        pos++;

        const leftNode = leftToken.type === "IDENTIFIER"
            ? { type: "Identifier", name: leftToken.value, loc: { line: leftToken.line, col: leftToken.col } }
            : { type: "NumberLiteral", value: leftToken.value, loc: { line: leftToken.line, col: leftToken.col } };

        const opToken = current();
        if (!opToken || opToken.type !== "OPERATOR") {
            throw syntaxError(`Expected comparison operator (>, <, >=, <=, ==, !=) after '${leftToken.lexeme || leftToken.value}'`, opToken);
        }
        pos++;

        const rightToken = current();
        if (!rightToken || (rightToken.type !== "IDENTIFIER" && rightToken.type !== "NUMBER")) {
            throw syntaxError(`Expected comparison threshold (number or variable) after operator '${opToken.value}'`, rightToken);
        }
        pos++;

        const rightNode = rightToken.type === "IDENTIFIER"
            ? { type: "Identifier", name: rightToken.value, loc: { line: rightToken.line, col: rightToken.col } }
            : { type: "NumberLiteral", value: rightToken.value, loc: { line: rightToken.line, col: rightToken.col } };

        return {
            type: "Condition",
            operator: opToken.value,
            left: leftNode.type === "Identifier" ? leftNode.name : leftNode.value,
            right: rightNode.type === "Identifier" ? rightNode.name : rightNode.value,
            leftNode: leftNode,
            rightNode: rightNode,
            loc: {
                line: opToken.line,
                col: opToken.col
            }
        };
    }

    // Action -> IDENTIFIER STRING
    function parseAction() {
        const actionIdent = consume("IDENTIFIER", null, "Expected action name (e.g. 'alert') after 'THEN'");
        const messageString = consume("STRING", null, "Expected string message after action name (e.g. \"Budget Exceeded\")");

        return {
            type: "Action",
            name: actionIdent.value.toLowerCase(),
            message: messageString.value,
            loc: {
                startLine: actionIdent.line,
                startCol: actionIdent.col,
                endLine: messageString.line,
                endCol: messageString.col + (messageString.lexeme ? messageString.lexeme.length : 0)
            }
        };
    }

    function flattenConditions(node) {
        if (!node) return [];
        if (node.type === "Condition") {
            return [{
                type: "Condition",
                left: node.left,
                operator: node.operator,
                right: node.right
            }];
        }
        if (node.type === "LogicalExpression") {
            const leftFlat = flattenConditions(node.left);
            const rightFlat = flattenConditions(node.right);
            // First item in right gets tagged with the operator
            if (rightFlat.length > 0) {
                rightFlat[0] = {
                    type: "LogicalExpression",
                    operator: node.operator,
                    condition: rightFlat[0].type === "Condition" ? rightFlat[0] : rightFlat[0].condition || rightFlat[0]
                };
            }
            return [...leftFlat, ...rightFlat];
        }
        if (node.type === "UnaryExpression") {
            return [{
                type: "UnaryExpression",
                operator: node.operator,
                argument: node.argument
            }];
        }
        return [node];
    }

    return parseRule();
}

module.exports = {
    parse
};
