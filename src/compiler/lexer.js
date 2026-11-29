/**
 * Financial Rule Compiler - Phase 1: Lexical Analysis
 * Tokenizes the input domain-specific language (DSL) into a stream of structured tokens.
 */

const KEYWORDS = new Set(["IF", "THEN", "AND", "OR", "NOT"]);
const OPERATORS = new Set([">=", "<=", "==", "!=", ">", "<", "="]);
const PUNCTUATION = new Set(["(", ")"]);

function tokenize(input) {
    if (typeof input !== "string") {
        throw new Error("Lexer error: Input must be a string");
    }

    const tokens = [];
    let index = 0;
    let line = 1;
    let col = 1;

    while (index < input.length) {
        const char = input[index];

        // Handle newlines
        if (char === "\n") {
            line++;
            col = 1;
            index++;
            continue;
        }

        // Handle carriage returns & whitespace
        if (/\s/.test(char)) {
            col++;
            index++;
            continue;
        }

        const startCol = col;
        const startIndex = index;

        // Two-character operators (>=, <=, ==, !=)
        if (index + 1 < input.length) {
            const twoChar = input.slice(index, index + 2);
            if (OPERATORS.has(twoChar)) {
                tokens.push({
                    type: "OPERATOR",
                    value: twoChar,
                    lexeme: twoChar,
                    line: line,
                    col: startCol,
                    start: startIndex,
                    end: startIndex + 2
                });
                index += 2;
                col += 2;
                continue;
            }
        }

        // Single-character operators (>, <, =)
        if (OPERATORS.has(char)) {
            tokens.push({
                type: "OPERATOR",
                value: char === "=" ? "==" : char, // Normalize single '=' to '==' for comparison
                lexeme: char,
                line: line,
                col: startCol,
                start: startIndex,
                end: startIndex + 1
            });
            index++;
            col++;
            continue;
        }

        // Punctuation: parentheses
        if (PUNCTUATION.has(char)) {
            tokens.push({
                type: "PUNCTUATION",
                value: char,
                lexeme: char,
                line: line,
                col: startCol,
                start: startIndex,
                end: startIndex + 1
            });
            index++;
            col++;
            continue;
        }

        // String literals: "..."
        if (char === '"' || char === "'") {
            const quote = char;
            let strVal = "";
            let strIndex = index + 1;
            let strCol = col + 1;
            let closed = false;

            while (strIndex < input.length) {
                const c = input[strIndex];
                if (c === "\n") {
                    line++;
                    strCol = 1;
                } else {
                    strCol++;
                }

                if (c === quote) {
                    closed = true;
                    strIndex++;
                    break;
                }

                if (c === "\\" && strIndex + 1 < input.length) {
                    strIndex++;
                    strVal += input[strIndex];
                } else {
                    strVal += c;
                }
                strIndex++;
            }

            if (!closed) {
                const err = new Error(`Lexical error: Unterminated string literal starting at line ${line}, col ${startCol}`);
                err.phase = "Lexical Analysis";
                err.line = line;
                err.col = startCol;
                throw err;
            }

            tokens.push({
                type: "STRING",
                value: strVal,
                lexeme: input.slice(index, strIndex),
                line: line,
                col: startCol,
                start: startIndex,
                end: strIndex
            });

            col = strCol;
            index = strIndex;
            continue;
        }

        // Numbers: digits with optional decimal point
        if (/[0-9]/.test(char)) {
            let numStr = "";
            let numIndex = index;
            let hasDot = false;

            while (numIndex < input.length) {
                const c = input[numIndex];
                if (/[0-9]/.test(c)) {
                    numStr += c;
                    numIndex++;
                } else if (c === "." && !hasDot && numIndex + 1 < input.length && /[0-9]/.test(input[numIndex + 1])) {
                    hasDot = true;
                    numStr += c;
                    numIndex++;
                } else {
                    break;
                }
            }

            tokens.push({
                type: "NUMBER",
                value: parseFloat(numStr),
                lexeme: numStr,
                line: line,
                col: startCol,
                start: startIndex,
                end: numIndex
            });

            col += (numIndex - index);
            index = numIndex;
            continue;
        }

        // Identifiers and Keywords
        if (/[A-Za-z_]/.test(char)) {
            let identStr = "";
            let identIndex = index;

            while (identIndex < input.length && /[A-Za-z0-9_]/.test(input[identIndex])) {
                identStr += input[identIndex];
                identIndex++;
            }

            const upperIdent = identStr.toUpperCase();
            if (KEYWORDS.has(upperIdent)) {
                tokens.push({
                    type: "KEYWORD",
                    value: upperIdent,
                    lexeme: identStr,
                    line: line,
                    col: startCol,
                    start: startIndex,
                    end: identIndex
                });
            } else {
                tokens.push({
                    type: "IDENTIFIER",
                    value: identStr, // keep exact case or lower
                    lexeme: identStr,
                    line: line,
                    col: startCol,
                    start: startIndex,
                    end: identIndex
                });
            }

            col += (identIndex - index);
            index = identIndex;
            continue;
        }

        // Unrecognized character
        const err = new Error(
            `Lexical error: Unexpected character '${char}' at line ${line}, column ${col}`
        );
        err.phase = "Lexical Analysis";
        err.line = line;
        err.col = col;
        throw err;
    }

    return tokens;
}

module.exports = {
    tokenize,
    KEYWORDS,
    OPERATORS
};
