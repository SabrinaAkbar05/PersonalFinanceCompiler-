const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const dbPath = path.join(__dirname, "finance.db");

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Database connection failed:", err.message);
    } else {
        console.log("Connected to Personal Finance database at " + dbPath);
    }
});

db.serialize(() => {
    db.run("PRAGMA foreign_keys = ON;");
    db.run("PRAGMA journal_mode = MEMORY;");
    db.run("PRAGMA temp_store = MEMORY;");

    // Income table
    db.run(`
        CREATE TABLE IF NOT EXISTS income (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source TEXT NOT NULL,
            amount REAL NOT NULL,
            date TEXT NOT NULL,
            description TEXT
        )
    `);

    // Expenses table
    db.run(`
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            amount REAL NOT NULL,
            date TEXT NOT NULL,
            description TEXT,
            payment_method TEXT DEFAULT 'Cash'
        )
    `);

    // Budgets table
    db.run(`
        CREATE TABLE IF NOT EXISTS budgets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            amount REAL NOT NULL,
            month TEXT NOT NULL
        )
    `);

    // Savings goals table
    db.run(`
        CREATE TABLE IF NOT EXISTS savings_goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            goal_name TEXT NOT NULL,
            target_amount REAL NOT NULL,
            current_amount REAL DEFAULT 0,
            deadline TEXT,
            status TEXT DEFAULT 'IN_PROGRESS'
        )
    `);

    // Recurring expenses table
    db.run(`
        CREATE TABLE IF NOT EXISTS recurring_expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            amount REAL NOT NULL,
            frequency TEXT NOT NULL,
            next_date TEXT NOT NULL
        )
    `);

    // Debt table
    db.run(`
        CREATE TABLE IF NOT EXISTS debts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            total_amount REAL NOT NULL,
            remaining_amount REAL NOT NULL,
            interest_rate REAL DEFAULT 0,
            monthly_payment REAL DEFAULT 0
        )
    `);

    // Investment rules table
    db.run(`
        CREATE TABLE IF NOT EXISTS investment_rules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rule_name TEXT NOT NULL,
            condition TEXT NOT NULL,
            action TEXT NOT NULL
        )
    `);

    // Financial rules table
    db.run(`
        CREATE TABLE IF NOT EXISTS financial_rules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rule_name TEXT NOT NULL,
            rule_text TEXT NOT NULL,
            condition TEXT,
            action TEXT,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Alert history table
    db.run(`
        CREATE TABLE IF NOT EXISTS alert_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rule_name TEXT,
            source_rule TEXT NOT NULL,
            status TEXT NOT NULL,
            action TEXT,
            message TEXT,
            financial_data TEXT,
            evaluated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Migration helper: dynamically add missing columns to existing database tables if they were created with old schema
    db.all("PRAGMA table_info(expenses)", (err, cols) => {
        if (!err && cols && !cols.some(c => c.name === "payment_method")) {
            db.run("ALTER TABLE expenses ADD COLUMN payment_method TEXT DEFAULT 'Cash'");
        }
    });

    db.all("PRAGMA table_info(savings_goals)", (err, cols) => {
        if (!err && cols && !cols.some(c => c.name === "status")) {
            db.run("ALTER TABLE savings_goals ADD COLUMN status TEXT DEFAULT 'IN_PROGRESS'");
        }
    });

    db.all("PRAGMA table_info(financial_rules)", (err, cols) => {
        if (!err && cols) {
            if (!cols.some(c => c.name === "rule_text")) {
                db.run("ALTER TABLE financial_rules ADD COLUMN rule_text TEXT DEFAULT ''");
            }
            if (!cols.some(c => c.name === "description")) {
                db.run("ALTER TABLE financial_rules ADD COLUMN description TEXT DEFAULT ''");
            }
            if (!cols.some(c => c.name === "created_at")) {
                db.run("ALTER TABLE financial_rules ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP");
            }
        }
    });
});

// Promisified helpers
db.runAsync = function (sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve({ lastID: this.lastID, changes: this.changes });
        });
    });
};

db.getAsync = function (sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) return reject(err);
            resolve(row);
        });
    });
};

db.allAsync = function (sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    });
};

module.exports = db;
