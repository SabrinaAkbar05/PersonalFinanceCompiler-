/**
 * Alert Service - Manages in-app financial rule alerts and execution logs.
 * Strictly operates INSIDE the application.
 * Never requests or uses browser Notification APIs.
 */

const db = require("../database/database");

class AlertService {
    // Record rule compilation and evaluation event in in-app history
    async logEvaluation({ rule_name = "Ad-hoc Rule", source_rule, evaluation, financialData }) {
        if (!source_rule || !evaluation) return null;

        const status = evaluation.triggered ? "TRIGGERED" : "NOT_TRIGGERED";
        const action = evaluation.action || null;
        const message = evaluation.message || null;
        const dataJson = JSON.stringify(financialData || {});

        // Optional duplicate prevention: check if identical triggered alert happened within last 30 seconds
        if (evaluation.triggered) {
            const recent = await db.getAsync(`
                SELECT id FROM alert_history
                WHERE source_rule = ?
                  AND status = 'TRIGGERED'
                  AND datetime(evaluated_at) >= datetime('now', '-30 seconds')
                LIMIT 1
            `, [source_rule]);

            if (recent) {
                return { id: recent.id, isDuplicateSuppressed: true, status, message };
            }
        }

        const result = await db.runAsync(`
            INSERT INTO alert_history (rule_name, source_rule, status, action, message, financial_data)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [rule_name, source_rule, status, action, message, dataJson]);

        return {
            id: result.lastID,
            rule_name,
            source_rule,
            status,
            action,
            message,
            financialData
        };
    }

    // Get all logged alerts with optional status / keyword filtering
    async getHistory({ status, search, limit = 50 } = {}) {
        let query = "SELECT * FROM alert_history";
        const params = [];
        const conditions = [];

        if (status && status !== "ALL") {
            conditions.push("status = ?");
            params.push(status);
        }

        if (search && search.trim().length > 0) {
            conditions.push("(source_rule LIKE ? OR message LIKE ? OR rule_name LIKE ?)");
            const term = `%${search.trim()}%`;
            params.push(term, term, term);
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " ORDER BY id DESC LIMIT ?";
        params.push(parseInt(limit, 10) || 50);

        const rows = await db.allAsync(query, params);
        return rows.map(r => {
            let parsedData = {};
            try {
                parsedData = JSON.parse(r.financial_data || "{}");
            } catch (_) {}

            return {
                ...r,
                financialData: parsedData
            };
        });
    }

    // Clear alert history
    async clearHistory() {
        await db.runAsync("DELETE FROM alert_history");
        return { success: true, message: "Alert history cleared successfully." };
    }

    // Get active / saved financial rules
    async getSavedRules() {
        return await db.allAsync("SELECT * FROM financial_rules ORDER BY id DESC");
    }

    // Save a new financial rule
    async saveRule({ rule_name, rule_text, condition = "", action = "", description = "" }) {
        if (!rule_name || !rule_text) {
            throw new Error("Rule name and rule text are required.");
        }

        const safeCond = condition || (rule_text.includes("IF") ? rule_text.split("THEN")[0].replace("IF", "").trim() : rule_text);
        const safeAct = action || (rule_text.includes("THEN") ? rule_text.split("THEN")[1].trim() : "alert");

        const result = await db.runAsync(
            "INSERT INTO financial_rules (rule_name, rule_text, condition, action, description) VALUES (?, ?, ?, ?, ?)",
            [rule_name.trim(), rule_text.trim(), safeCond, safeAct, (description || "").trim()]
        );
        return { id: result.lastID, rule_name, rule_text, condition: safeCond, action: safeAct, description };
    }

    // Delete a saved financial rule
    async deleteRule(id) {
        if (!id) throw new Error("Rule ID is required.");
        const result = await db.runAsync("DELETE FROM financial_rules WHERE id = ?", [id]);
        if (result.changes === 0) throw new Error("Rule not found.");
        return { deletedId: id };
    }
}

module.exports = new AlertService();
