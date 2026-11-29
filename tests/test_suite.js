/**
 * Comprehensive Automated Verification Suite for Personal Finance Compiler
 * Tests all 24 functional, compiler, database, and API requirements.
 */

const assert = require("assert");
const http = require("http");
const { app } = require("../src/server");
const financeService = require("../src/services/financeService");
const alertService = require("../src/services/alertService");
const { tokenize } = require("../src/compiler/lexer");
const { parse } = require("../src/compiler/parser");
const { analyze } = require("../src/compiler/semanticAnalyzer");
const { generateTAC } = require("../src/compiler/tacGenerator");
const { evaluate } = require("../src/compiler/evaluator");

let testServer;
const TEST_PORT = 3099;

function request(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const postData = body ? JSON.stringify(body) : "";
        const options = {
            hostname: "127.0.0.1",
            port: TEST_PORT,
            path: path,
            method: method,
            headers: {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(postData)
            }
        };

        const req = http.request(options, (res) => {
            let data = "";
            res.on("data", chunk => data += chunk);
            res.on("end", () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: data });
                }
            });
        });

        req.on("error", reject);
        if (postData) req.write(postData);
        req.end();
    });
}

async function runAllTests() {
    console.log("===============================================================");
    console.log(" PERSONAL FINANCE COMPILER: 24-POINT VERIFICATION TEST SUITE");
    console.log("===============================================================\n");

    let passed = 0;
    let failed = 0;

    function test(name, fn) {
        return async () => {
            try {
                process.stdout.write(`• Checking: ${name}... `);
                await fn();
                console.log("✓ PASSED");
                passed++;
            } catch (err) {
                console.log("✗ FAILED");
                console.error(`  Error: ${err.message}`);
                failed++;
            }
        };
    }

    // Start ephemeral test server
    testServer = app.listen(TEST_PORT);

    // 1. Server Startup
    await test("1. Server startup & health route", async () => {
        const res = await request("GET", "/api/health");
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.status, "ONLINE");
    })();

    // 2. Database Connection & Demo Seeding
    await test("2. Database connection & Seed Demo Data", async () => {
        const res = await request("POST", "/api/finance/demo/seed");
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        assert.strictEqual(res.data.metrics.income, 150000);
        assert.strictEqual(res.data.metrics.expenses, 80000);
        assert.strictEqual(res.data.metrics.balance, 70000);
    })();

    // 3. Adding Income
    let createdIncomeId;
    await test("3. Adding Income", async () => {
        const res = await request("POST", "/api/finance/income", {
            source: "Dividend Investment",
            amount: 5000,
            date: "2026-11-20",
            description: "Quarterly stock dividend"
        });
        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.data.success, true);
        createdIncomeId = res.data.data.id;
        assert(createdIncomeId > 0);
    })();

    // 4. Editing Income
    await test("4. Editing Income", async () => {
        const res = await request("PUT", `/api/finance/income/${createdIncomeId}`, {
            source: "Dividend Investment",
            amount: 6000,
            date: "2026-11-20",
            description: "Updated stock dividend with bonus"
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.amount, 6000);
    })();

    // 5. Deleting Income
    await test("5. Deleting Income", async () => {
        const res = await request("DELETE", `/api/finance/income/${createdIncomeId}`);
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
    })();

    // 6. Adding Expense
    let createdExpenseId;
    await test("6. Adding Expense", async () => {
        const res = await request("POST", "/api/finance/expense", {
            category: "Dining",
            amount: 3500,
            date: "2026-11-22",
            description: "Team lunch",
            payment_method: "Credit Card"
        });
        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.data.success, true);
        createdExpenseId = res.data.data.id;
        assert(createdExpenseId > 0);
    })();

    // 7. Editing Expense
    await test("7. Editing Expense", async () => {
        const res = await request("PUT", `/api/finance/expense/${createdExpenseId}`, {
            category: "Dining",
            amount: 4000,
            date: "2026-11-22",
            description: "Team lunch with dessert",
            payment_method: "Credit Card"
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.amount, 4000);
    })();

    // 8. Deleting Expense
    await test("8. Deleting Expense", async () => {
        const res = await request("DELETE", `/api/finance/expense/${createdExpenseId}`);
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
    })();

    // 9. Budget Calculations
    await test("9. Budget calculations (spent vs allocated & status)", async () => {
        const res = await request("GET", "/api/finance/budget");
        assert.strictEqual(res.status, 200);
        assert(Array.isArray(res.data.data));
        assert(res.data.data.length >= 3);
        const groceriesBudget = res.data.data.find(b => b.category.toLowerCase() === "groceries");
        assert(groceriesBudget, "Groceries budget must exist");
        assert(groceriesBudget.spent > 0);
        assert(groceriesBudget.remaining >= 0);
        assert(groceriesBudget.percentage > 0);
    })();

    // 10. Savings Goals & Contributions
    await test("10. Savings goals & contribution tracking", async () => {
        const listRes = await request("GET", "/api/finance/savings");
        assert.strictEqual(listRes.status, 200);
        const firstGoal = listRes.data.data[0];
        assert(firstGoal, "Savings goal must exist");

        const prevAmount = firstGoal.current_amount;
        const contribRes = await request("POST", `/api/finance/savings/${firstGoal.id}/contribute`, {
            amount: 10000
        });
        assert.strictEqual(contribRes.status, 200);
        assert.strictEqual(contribRes.data.data.newCurrent, prevAmount + 10000);
    })();

    // 11. Financial Dashboard Calculations
    await test("11. Financial summary calculations (income, expenses, balance, health)", async () => {
        const res = await request("GET", "/api/finance/summary");
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.totalIncome, 150000);
        assert.strictEqual(res.data.totalExpenses, 80000);
        assert.strictEqual(res.data.balance, 70000);
        assert.strictEqual(res.data.savingsRate, 47);
        assert.strictEqual(res.data.health, "Healthy");
    })();

    // 12. Lexer Token Generation
    await test("12. Lexer token generation & coordinate tracking", async () => {
        const tokens = tokenize('IF balance > 50000 THEN alert "Good Savings"');
        assert.strictEqual(tokens.length, 7);
        assert.strictEqual(tokens[0].type, "KEYWORD");
        assert.strictEqual(tokens[0].value, "IF");
        assert.strictEqual(tokens[1].type, "IDENTIFIER");
        assert.strictEqual(tokens[1].value, "balance");
        assert.strictEqual(tokens[2].type, "OPERATOR");
        assert.strictEqual(tokens[2].value, ">");
        assert.strictEqual(tokens[3].type, "NUMBER");
        assert.strictEqual(tokens[3].value, 50000);
        assert.strictEqual(tokens[4].type, "KEYWORD");
        assert.strictEqual(tokens[4].value, "THEN");
        assert.strictEqual(tokens[5].type, "IDENTIFIER");
        assert.strictEqual(tokens[5].value, "alert");
        assert.strictEqual(tokens[6].type, "STRING");
        assert.strictEqual(tokens[6].value, "Good Savings");
        assert(tokens[0].line >= 1 && tokens[0].col >= 1);
    })();

    // 13. Parser AST Generation
    await test("13. Parser Abstract Syntax Tree (AST) generation", async () => {
        const tokens = tokenize('IF income > 100000 AND balance > 50000 THEN alert "Strong Health"');
        const ast = parse(tokens);
        assert.strictEqual(ast.type, "Rule");
        assert.strictEqual(ast.action.name, "alert");
        assert.strictEqual(ast.action.message, "Strong Health");
        assert.strictEqual(ast.condition.type, "LogicalExpression");
        assert.strictEqual(ast.condition.operator, "AND");
    })();

    // 14. Semantic Validation & Symbol Table
    await test("14. Semantic analysis & Symbol Table binding", async () => {
        const tokens = tokenize('IF balance > 50000 THEN alert "Good Savings"');
        const ast = parse(tokens);
        const semantic = analyze(ast, { balance: 70000 });
        assert.strictEqual(semantic.success, true);
        assert(semantic.symbolTable.balance);
        assert.strictEqual(semantic.symbolTable.balance.currentValue, 70000);
    })();

    // 15. TAC Generation with Control Flow
    await test("15. TAC generation with conditional control flow (IF_FALSE GOTO)", async () => {
        const tokens = tokenize('IF balance > 50000 THEN alert "Good Savings"');
        const ast = parse(tokens);
        const tac = generateTAC(ast);
        assert(Array.isArray(tac));
        assert(tac.some(inst => inst.op === "IF_FALSE"), "TAC must contain conditional branch IF_FALSE");
        assert(tac.some(inst => inst.op === "LABEL"), "TAC must contain jump label target");
        assert(tac.some(inst => inst.op === "ALERT"), "TAC must contain guarded action");
    })();

    // 16. TRUE Condition Evaluation
    await test("16. Evaluation of TRUE condition executes action", async () => {
        const res = await request("POST", "/api/compiler/compile", {
            rule: 'IF balance > 50000 THEN alert "Good Savings"'
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.evaluation.triggered, true);
        assert.strictEqual(res.data.evaluation.action, "alert");
        assert.strictEqual(res.data.evaluation.message, "Good Savings");
    })();

    // 17. FALSE Condition Evaluation
    await test("17. Evaluation of FALSE condition strictly suppresses action", async () => {
        const res = await request("POST", "/api/compiler/compile", {
            rule: 'IF expense > 100000 THEN alert "High Spending"'
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.evaluation.triggered, false);
        assert.strictEqual(res.data.evaluation.action, null);
        assert.strictEqual(res.data.evaluation.message, null);
    })();

    // 18. Syntax Error Handling
    await test("18. Syntax error handling (missing threshold operand)", async () => {
        const res = await request("POST", "/api/compiler/compile", {
            rule: 'IF balance > THEN alert "Broken"'
        });
        assert.strictEqual(res.status, 400);
        assert.strictEqual(res.data.success, false);
        assert.strictEqual(res.data.failedPhase, "Syntax Analysis");
        assert(res.data.error.includes("Syntax error"));
    })();

    // 19. Semantic Error Handling
    await test("19. Semantic error handling (undefined variable)", async () => {
        const res = await request("POST", "/api/compiler/compile", {
            rule: 'IF cryptocurrency > 1000 THEN alert "Crypto Alert"'
        });
        assert.strictEqual(res.status, 400);
        assert.strictEqual(res.data.success, false);
        assert.strictEqual(res.data.failedPhase, "Semantic Analysis");
        assert(res.data.error.includes("Unknown financial variable"));
    })();

    // 20. In-App Alert Execution
    await test("20. Triggered alert recorded into in-app alert history", async () => {
        const historyRes = await request("GET", "/api/finance/alerts?status=TRIGGERED");
        assert.strictEqual(historyRes.status, 200);
        assert(Array.isArray(historyRes.data.data));
        const hasGoodSavings = historyRes.data.data.some(a => a.message === "Good Savings");
        assert(hasGoodSavings, "In-app alert history must contain the triggered Good Savings alert");
    })();

    // 21. Alert History Search & Clear
    await test("21. Alert history filtering & search", async () => {
        const res = await request("GET", "/api/finance/alerts?search=Savings");
        assert.strictEqual(res.status, 200);
        assert(res.data.data.length > 0);
    })();

    // 22. Saved Custom Financial Rules
    await test("22. Save custom financial rule and retrieve", async () => {
        const saveRes = await request("POST", "/api/finance/rules", {
            rule_name: "Emergency Reserve Guard",
            rule_text: 'IF balance < 25000 THEN alert "Reserve Critical"',
            description: "Flags when emergency cushion drops"
        });
        assert.strictEqual(saveRes.status, 201);
        const rulesRes = await request("GET", "/api/finance/rules");
        assert(rulesRes.data.data.some(r => r.rule_name === "Emergency Reserve Guard"));
    })();

    // 23. Zero Browser Notification API verification
    await test("23. Zero Browser Notification API calls verification", async () => {
        const fs = require("fs");
        const appJs = fs.readFileSync("./public/js/app.js", "utf8");
        const compilerJs = fs.readFileSync("./public/js/compiler.js", "utf8");
        assert(!appJs.includes("Notification.requestPermission"), "app.js must not request browser notification permissions");
        assert(!compilerJs.includes("Notification.requestPermission"), "compiler.js must not request browser notification permissions");
        assert(!appJs.includes("new Notification"), "app.js must not instantiate browser Notification objects");
    })();

    // 24. 404 & API Error Handling
    await test("24. 404 Not Found & API validation error handling", async () => {
        const res = await request("GET", "/api/unknown-route");
        assert.strictEqual(res.status, 404);
        assert.strictEqual(res.data.success, false);
    })();

    console.log("\n===============================================================");
    console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED (TOTAL 24 CHECKS)`);
    console.log("===============================================================\n");

    testServer.close();
    process.exit(failed > 0 ? 1 : 0);
}

runAllTests().catch(err => {
    console.error("Test execution failed:", err);
    if (testServer) testServer.close();
    process.exit(1);
});
