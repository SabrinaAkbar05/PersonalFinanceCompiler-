/**
 * Personal Finance Compiler - Compiler Workspace & Pipeline Visualizer
 * Orchestrates Lexer, Parser, Semantic Analysis, TAC Generation, and Evaluation.
 */

class CompilerController {
    constructor() {
        this.ruleInput = document.getElementById("compilerInput");
        this.btnCompile = document.getElementById("btnCompile");
        this.btnClear = document.getElementById("btnClearEditor");
        this.btnSaveRule = document.getElementById("btnSaveRule");
        this.btnCopyAST = document.getElementById("btnCopyAST");
        this.statusBanner = document.getElementById("compilerStatusBanner");
        this.evalWrapper = document.getElementById("evaluationCardWrapper");
        this.astPreview = document.getElementById("astPreview");
        this.tacContainer = document.getElementById("tacContainer");
        this.learnContainer = document.getElementById("learnContainer");

        this.steps = {
            lexical: document.getElementById("step-lexical"),
            syntax: document.getElementById("step-syntax"),
            semantic: document.getElementById("step-semantic"),
            tac: document.getElementById("step-tac"),
            eval: document.getElementById("step-eval")
        };

        this.lastCompilationResult = null;
        this.initEventListeners();
        this.loadSavedRules();
    }

    initEventListeners() {
        // Compile Button
        this.btnCompile?.addEventListener("click", () => this.compile());

        // Keyboard Shortcut: Ctrl + Enter / Cmd + Enter
        this.ruleInput?.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                this.compile();
            }
        });

        // Clear Button
        this.btnClear?.addEventListener("click", () => {
            if (this.ruleInput) this.ruleInput.value = "";
            this.resetPipelineUI();
        });

        // Preset Rule Buttons
        document.querySelectorAll(".preset-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const rule = btn.dataset.rule;
                if (this.ruleInput && rule) {
                    this.ruleInput.value = rule;
                    this.compile();
                }
            });
        });

        // Clickable Variable Pills
        document.querySelectorAll(".var-pill").forEach(pill => {
            pill.addEventListener("click", () => this.insertAtCursor(pill.dataset.var));
        });

        // Clickable Operator Pills
        document.querySelectorAll(".op-pill").forEach(pill => {
            pill.addEventListener("click", () => this.insertAtCursor(" " + pill.dataset.op + " "));
        });

        // Result Panes Tab Switching
        document.querySelectorAll(".result-tab-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                document.querySelectorAll(".result-tab-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");

                const targetPane = btn.dataset.pane;
                document.querySelectorAll(".results-pane").forEach(pane => {
                    pane.classList.toggle("active", pane.id === targetPane);
                    pane.style.display = pane.id === targetPane ? "block" : "none";
                });
            });
        });

        // Copy AST JSON
        this.btnCopyAST?.addEventListener("click", () => {
            if (!this.lastCompilationResult || !this.lastCompilationResult.ast) return;
            navigator.clipboard.writeText(JSON.stringify(this.lastCompilationResult.ast, null, 2));
            showToast("Copied", "AST JSON copied to clipboard", "info");
        });

        // Save Rule
        this.btnSaveRule?.addEventListener("click", () => this.promptSaveRule());

        // How it Works Demo Explainer Modal
        document.getElementById("btnExplainDemo")?.addEventListener("click", () => {
            modal.open("Compiler Pipeline Architecture", `
                <div style="font-size: 13px; line-height: 1.6; color: var(--text-secondary);">
                    <p style="margin-bottom: 12px;">The Personal Finance Compiler implements the classic Dragon Book compiler architecture:</p>
                    <ol style="padding-left: 20px; margin-bottom: 14px;">
                        <li><strong>Lexical Analysis:</strong> Converts the source rule into categorized tokens with character coordinates.</li>
                        <li><strong>Syntax Analysis:</strong> Builds a formal Abstract Syntax Tree using recursive-descent grammar parsing.</li>
                        <li><strong>Semantic Analysis:</strong> Validates financial variables, types, and binds data into a Symbol Table.</li>
                        <li><strong>Three Address Code (TAC):</strong> Generates intermediate quadruples with conditional jumps (<code>IF_FALSE GOTO</code>).</li>
                        <li><strong>Controlled Evaluator:</strong> Executes the AST against actual SQLite database values. Strictly suppresses alerts if FALSE!</li>
                    </ol>
                    <p><strong>Safety:</strong> Evaluation uses a sandboxed AST interpreter. It never calls JavaScript <code>eval()</code>.</p>
                </div>
            `);
        });
    }

    insertAtCursor(text) {
        if (!this.ruleInput) return;
        const start = this.ruleInput.selectionStart;
        const end = this.ruleInput.selectionEnd;
        const val = this.ruleInput.value;

        this.ruleInput.value = val.substring(0, start) + text + val.substring(end);
        this.ruleInput.focus();
        this.ruleInput.selectionStart = this.ruleInput.selectionEnd = start + text.length;
    }

    resetPipelineUI() {
        Object.values(this.steps).forEach(s => {
            if (s) {
                s.className = "pipeline-step";
            }
        });
        if (this.statusBanner) {
            this.statusBanner.style.display = "none";
            this.statusBanner.innerHTML = "";
        }
    }

    async compile() {
        const ruleText = this.ruleInput ? this.ruleInput.value.trim() : "";
        if (!ruleText) {
            showToast("Input Required", "Please enter a financial rule in the editor.", "warning");
            return;
        }

        this.resetPipelineUI();

        // Highlight initial running state
        if (this.steps.lexical) this.steps.lexical.classList.add("step-running");

        try {
            const response = await fetch("/api/compiler/compile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rule: ruleText })
            });

            const result = await response.json();

            // Clear running animations
            Object.values(this.steps).forEach(s => s && s.classList.remove("step-running"));

            if (!result.success) {
                this.handleCompilationFailure(result);
                return;
            }

            // Success: mark all pipeline steps green
            this.handleCompilationSuccess(result);

        } catch (networkErr) {
            Object.values(this.steps).forEach(s => s && s.classList.remove("step-running"));
            this.showErrorBanner("Connection Failure", `Unable to reach compiler backend: ${networkErr.message}`, "Check server connection.");
            showToast("Compiler Connection Error", networkErr.message, "error");
        }
    }

    handleCompilationFailure(errorData) {
        const failedPhase = errorData.failedPhase || "Compiler";

        // Mark the specific failing step in red
        if (failedPhase === "Lexical Analysis" && this.steps.lexical) this.steps.lexical.classList.add("step-error");
        else if (failedPhase === "Syntax Analysis" && this.steps.syntax) {
            if (this.steps.lexical) this.steps.lexical.classList.add("step-success");
            this.steps.syntax.classList.add("step-error");
        } else if (failedPhase === "Semantic Analysis" && this.steps.semantic) {
            if (this.steps.lexical) this.steps.lexical.classList.add("step-success");
            if (this.steps.syntax) this.steps.syntax.classList.add("step-success");
            this.steps.semantic.classList.add("step-error");
        } else {
            if (this.steps.lexical) this.steps.lexical.classList.add("step-error");
        }

        this.showErrorBanner(
            `Compilation Error in [${failedPhase}]`,
            errorData.error,
            errorData.tip,
            errorData.line,
            errorData.col
        );

        // Render failure inside the evaluation pane
        if (this.evalWrapper) {
            this.evalWrapper.innerHTML = `
                <div class="eval-card" style="border-color: var(--danger); background: var(--danger-light);">
                    <div class="eval-hero-header">
                        <span class="badge badge-danger" style="font-size: 13px; padding: 6px 12px;">COMPILATION FAILED</span>
                        <span style="font-size: 12px; font-weight: 600; color: var(--danger-text);">Stopped at Phase: ${failedPhase}</span>
                    </div>
                    <div style="font-size: 14px; font-weight: 700; color: var(--danger-text); margin-bottom: 6px;">
                        ${escapeHTML(errorData.error)}
                    </div>
                    ${errorData.line ? `<div style="font-size: 12px; font-family: var(--font-mono); color: #7f1d1d; margin-bottom: 10px;">Position: Line ${errorData.line}, Column ${errorData.col}</div>` : ''}
                    <div style="background: white; border: 1px solid var(--danger-border); padding: 12px; border-radius: 6px; font-size: 12px; color: var(--text-primary);">
                        <strong>Remediation Tip:</strong> ${escapeHTML(errorData.tip || "Verify rule syntax")}
                    </div>
                </div>
            `;
        }

        showToast("Compilation Failed", errorData.error, "error");
    }

    handleCompilationSuccess(result) {
        this.lastCompilationResult = result;

        // Mark all steps as passed
        Object.values(this.steps).forEach(s => s && s.classList.add("step-success"));

        // Status banner
        const isTriggered = result.evaluation && result.evaluation.triggered;
        this.statusBanner.style.display = "block";
        this.statusBanner.innerHTML = `
            <div style="padding: 12px 16px; border-radius: var(--radius-md); background: ${isTriggered ? 'var(--success-light)' : 'var(--info-light)'}; border: 1px solid ${isTriggered ? 'var(--success-border)' : 'var(--info-border)'}; display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 18px;">${isTriggered ? '🚨' : '✅'}</span>
                    <div>
                        <strong style="color: ${isTriggered ? 'var(--success-text)' : 'var(--info-text)'};">
                            Compilation & Evaluation Successful!
                        </strong>
                        <div style="font-size: 12px; color: var(--text-secondary);">
                            ${isTriggered ? `Rule condition evaluated to TRUE. In-app action '${result.evaluation.action}' executed.` : 'Rule condition evaluated to FALSE. In-app action was suppressed.'}
                        </div>
                    </div>
                </div>
                <span class="badge ${isTriggered ? 'badge-success' : 'badge-info'}">
                    ${isTriggered ? 'ALERT TRIGGERED' : 'CONDITION FALSE'}
                </span>
            </div>
        `;

        // 1. Render Evaluation Hero Card
        this.renderEvaluationHero(result);

        // 2. Render Tokens Table
        this.renderTokensTable(result.tokens);

        // 3. Render AST
        this.renderAST(result.ast);

        // 4. Render Symbol Table
        this.renderSymbolTable(result.symbolTable);

        // 5. Render TAC
        this.renderTAC(result.tac);

        // 6. Render Learn Mode
        this.renderLearnMode(result.explanations);

        // Trigger in-app Toast
        if (isTriggered) {
            showToast("Financial Alert Triggered", `${result.evaluation.message || "Rule Alert Triggered"}`, "warning", 6000);
        } else {
            showToast("Rule Verified", "Condition evaluated to FALSE. Action was safely suppressed.", "info");
        }

        // Refresh global in-app alerts counter & list
        if (typeof loadAlertHistory === "function") loadAlertHistory();
        if (typeof loadRecentAlerts === "function") loadRecentAlerts();
    }

    renderEvaluationHero(result) {
        const evalData = result.evaluation;
        const finData = result.financialData;
        const isTriggered = evalData.triggered;

        let traceHTML = "";
        if (evalData.conditionTrace && evalData.conditionTrace.length > 0) {
            traceHTML = evalData.conditionTrace.map(t => `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: white; border: 1px solid var(--border); border-radius: 6px; margin-bottom: 6px; font-size: 13px;">
                    <div>
                        <code style="font-weight: 700;">${escapeHTML(t.expression)}</code>
                        <span style="color: var(--text-muted); margin-left: 8px; font-size: 11px;">
                            (Resolved: ${t.leftValue} ${t.operator} ${t.rightValue})
                        </span>
                    </div>
                    <span class="badge ${t.result ? 'badge-success' : 'badge-neutral'}">
                        ${t.result ? 'TRUE' : 'FALSE'}
                    </span>
                </div>
            `).join("");
        }

        this.evalWrapper.innerHTML = `
            <div class="eval-card ${isTriggered ? 'eval-triggered' : 'eval-suppressed'}">
                <div class="eval-hero-header">
                    <div>
                        <h3 style="font-size: 17px; font-weight: 800; color: var(--text-primary); margin-bottom: 2px;">
                            Evaluation: ${isTriggered ? 'Rule Condition Met' : 'Rule Condition Not Met'}
                        </h3>
                        <p style="font-size: 12px; color: var(--text-secondary);">
                            Evaluated against live SQLite database metrics.
                        </p>
                    </div>
                    <div class="eval-status-pill ${isTriggered ? 'pill-triggered' : 'pill-suppressed'}">
                        ${isTriggered ? '🚨 ACTION EXECUTED' : '🛡️ ACTION SUPPRESSED'}
                    </div>
                </div>

                ${isTriggered ? `
                    <div class="eval-message-box" style="border-left: 4px solid var(--success);">
                        <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--success); margin-bottom: 4px;">
                            Triggered In-App Alert: ${escapeHTML(evalData.action).toUpperCase()}
                        </div>
                        <div style="font-size: 16px; font-weight: 800; color: var(--text-primary);">
                            "${escapeHTML(evalData.message)}"
                        </div>
                    </div>
                ` : `
                    <div class="eval-message-box" style="border-left: 4px solid #94a3b8;">
                        <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); margin-bottom: 4px;">
                            Safe State Preserved
                        </div>
                        <div style="font-size: 14px; color: var(--text-secondary);">
                            Because the rule condition resolved to <strong>FALSE</strong>, the action was suppressed. No unnecessary alert was generated.
                        </div>
                    </div>
                `}

                <div style="margin-top: 16px;">
                    <h4 style="font-size: 12px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); margin-bottom: 8px;">
                        Condition Evaluation Trace:
                    </h4>
                    ${traceHTML}
                </div>

                <div style="margin-top: 16px;">
                    <h4 style="font-size: 12px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); margin-bottom: 8px;">
                        Actual Database Snapshot Used:
                    </h4>
                    <div class="eval-metrics-grid">
                        <div class="eval-metric-box">
                            <span class="metric-name">income</span>
                            <strong class="metric-val">Rs. ${Number(finData.income || 0).toLocaleString()}</strong>
                        </div>
                        <div class="eval-metric-box">
                            <span class="metric-name">expense</span>
                            <strong class="metric-val">Rs. ${Number(finData.expense || 0).toLocaleString()}</strong>
                        </div>
                        <div class="eval-metric-box">
                            <span class="metric-name">balance</span>
                            <strong class="metric-val">Rs. ${Number(finData.balance || 0).toLocaleString()}</strong>
                        </div>
                        <div class="eval-metric-box">
                            <span class="metric-name">budget</span>
                            <strong class="metric-val">Rs. ${Number(finData.budget || 0).toLocaleString()}</strong>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    renderTokensTable(tokens) {
        const tbody = document.querySelector("#tokensTable tbody");
        if (!tbody) return;

        if (!tokens || tokens.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No tokens found.</td></tr>`;
            return;
        }

        tbody.innerHTML = tokens.map((t, idx) => {
            let badgeClass = "badge-neutral";
            if (t.type === "KEYWORD") badgeClass = "badge-info";
            else if (t.type === "OPERATOR") badgeClass = "badge-warning";
            else if (t.type === "IDENTIFIER") badgeClass = "badge-primary";
            else if (t.type === "NUMBER") badgeClass = "badge-success";
            else if (t.type === "STRING") badgeClass = "badge-danger";

            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td><code style="font-weight: 700;">${escapeHTML(t.lexeme || t.value)}</code></td>
                    <td><span class="badge ${badgeClass}">${t.type}</span></td>
                    <td style="font-family: var(--font-mono);">Line ${t.line}, Col ${t.col}</td>
                    <td style="font-family: var(--font-mono); color: var(--text-muted);">${t.start} - ${t.end}</td>
                </tr>
            `;
        }).join("");
    }

    renderAST(ast) {
        if (!this.astPreview) return;
        this.astPreview.textContent = JSON.stringify(ast, null, 2);
    }

    renderSymbolTable(symbolTable) {
        const tbody = document.querySelector("#symbolTable tbody");
        if (!tbody) return;

        if (!symbolTable || Object.keys(symbolTable).length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="empty-state">Symbol table is empty.</td></tr>`;
            return;
        }

        tbody.innerHTML = Object.values(symbolTable).map(sym => `
            <tr>
                <td><code style="font-weight: 700; color: var(--primary);">${escapeHTML(sym.name)}</code></td>
                <td><span class="badge badge-info">${escapeHTML(sym.type)}</span></td>
                <td>${escapeHTML(sym.scope)}</td>
                <td style="font-family: var(--font-mono); font-weight: 700;">
                    ${sym.currentValue !== null ? 'Rs. ' + Number(sym.currentValue).toLocaleString() : '<span style="color:var(--text-muted)">Unbound</span>'}
                </td>
                <td>${sym.usageCount || 1}</td>
                <td style="font-size: 12px; color: var(--text-secondary);">${escapeHTML(sym.description || '')}</td>
            </tr>
        `).join("");
    }

    renderTAC(tac) {
        if (!this.tacContainer) return;

        if (!tac || tac.length === 0) {
            this.tacContainer.innerHTML = `<div style="color: #64748b;">No TAC instructions generated.</div>`;
            return;
        }

        this.tacContainer.innerHTML = tac.map((inst, idx) => {
            let formattedCode = escapeHTML(inst.text);

            if (inst.op === "IF_FALSE" || inst.op === "IF_TRUE" || inst.op === "GOTO") {
                formattedCode = `<span class="tac-branch">${formattedCode}</span>`;
            } else if (inst.op === "LABEL") {
                formattedCode = `<span class="tac-label">${formattedCode}</span>`;
            } else if (inst.op === "ALERT" || inst.op === "NOTIFY" || inst.op === "WARN" || inst.op === "ACTION") {
                formattedCode = `<span class="tac-action">${formattedCode}</span>`;
            }

            return `
                <div class="tac-line">
                    <span class="tac-num">${idx + 1}:</span>
                    <span class="tac-code">${formattedCode}</span>
                    ${inst.comment ? `<span class="tac-comment">// ${escapeHTML(inst.comment)}</span>` : ''}
                </div>
            `;
        }).join("");
    }

    renderLearnMode(explanations) {
        if (!this.learnContainer) return;

        if (!explanations) {
            this.learnContainer.innerHTML = `<div class="empty-state"><p>Compile a rule to view dynamic explanations.</p></div>`;
            return;
        }

        const phases = [
            explanations.phase1,
            explanations.phase2,
            explanations.phase3,
            explanations.phase4,
            explanations.phase5
        ];

        this.learnContainer.innerHTML = phases.map(p => `
            <div class="learn-phase-card">
                <div class="learn-phase-header">
                    <h4>${escapeHTML(p.title)}</h4>
                    <span class="badge ${p.status === 'PASSED' || p.status === 'TRIGGERED' ? 'badge-success' : 'badge-neutral'}">${p.status}</span>
                </div>
                <div class="learn-phase-body">
                    ${escapeHTML(p.description)}
                </div>
            </div>
        `).join("");
    }

    showErrorBanner(title, message, tip = "", line = null, col = null) {
        this.statusBanner.style.display = "block";
        this.statusBanner.innerHTML = `
            <div style="padding: 14px 18px; border-radius: var(--radius-md); background: var(--danger-light); border: 1px solid var(--danger-border); color: var(--danger-text);">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
                    <strong style="font-size: 14px;">${escapeHTML(title)}</strong>
                    ${line ? `<span class="badge badge-danger">Line ${line}, Col ${col}</span>` : ''}
                </div>
                <div style="font-size: 13px; margin-bottom: 8px;">${escapeHTML(message)}</div>
                ${tip ? `<div style="font-size: 12px; background: rgba(255,255,255,0.7); padding: 8px 12px; border-radius: 4px; color: #7f1d1d;"><strong>Tip:</strong> ${escapeHTML(tip)}</div>` : ''}
            </div>
        `;
    }

    async promptSaveRule() {
        const currentRule = this.ruleInput ? this.ruleInput.value.trim() : "";
        if (!currentRule) {
            showToast("Empty Rule", "Please write a valid rule first.", "warning");
            return;
        }

        modal.open("Save Financial Rule", `
            <div class="form-group">
                <label>Rule Name *</label>
                <input type="text" id="saveRuleName" class="form-control" placeholder="e.g. Disposable Cushion Rule" required autofocus>
            </div>
            <div class="form-group">
                <label>Rule DSL *</label>
                <textarea id="saveRuleText" class="form-control" rows="2">${escapeHTML(currentRule)}</textarea>
            </div>
            <div class="form-group">
                <label>Description / Purpose</label>
                <input type="text" id="saveRuleDesc" class="form-control" placeholder="e.g. Checks whether balance exceeds 50,000 PKR">
            </div>
        `, async () => {
            const name = document.getElementById("saveRuleName").value;
            const text = document.getElementById("saveRuleText").value;
            const desc = document.getElementById("saveRuleDesc").value;

            if (!name || !text) {
                showToast("Required Fields", "Rule name and text are required.", "warning");
                return false;
            }

            try {
                const res = await fetch("/api/finance/rules", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ rule_name: name, rule_text: text, description: desc })
                });
                const data = await res.json();
                if (!data.success) throw new Error(data.error);

                showToast("Rule Saved", `Rule '${name}' saved to database.`, "success");
                this.loadSavedRules();
                return true;
            } catch (err) {
                showToast("Save Error", err.message, "error");
                return false;
            }
        });
    }

    async loadSavedRules() {
        try {
            const res = await fetch("/api/finance/rules");
            const result = await res.json();
            const container = document.getElementById("compilerSavedRulesList");
            const countBadge = document.getElementById("savedRulesCount");

            if (!container) return;

            if (result.success && result.data && result.data.length > 0) {
                if (countBadge) countBadge.textContent = result.data.length;
                container.innerHTML = result.data.map(r => `
                    <div style="background: var(--bg-subtle); padding: 8px 10px; border-radius: var(--radius-sm); margin-bottom: 6px; font-size: 12px; display: flex; justify-content: space-between; align-items: center;">
                        <div style="cursor: pointer; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"
                             onclick="window.compilerController.loadRuleIntoEditor('${escapeHTML(r.rule_text || r.condition)}')">
                            <strong>${escapeHTML(r.rule_name)}</strong>
                            <code style="display: block; font-size: 10px; color: var(--text-secondary);">${escapeHTML(r.rule_text || r.condition)}</code>
                        </div>
                        <button class="dismiss-btn" style="color: var(--danger); font-size: 12px;" onclick="window.compilerController.deleteSavedRule(${r.id})">✕</button>
                    </div>
                `).join("");
            } else {
                if (countBadge) countBadge.textContent = "0";
                container.innerHTML = `<p style="font-size: 11px; color: var(--text-muted);">No saved custom rules yet.</p>`;
            }
        } catch (err) {
            console.error(err);
        }
    }

    loadRuleIntoEditor(ruleText) {
        if (this.ruleInput) {
            this.ruleInput.value = ruleText;
            this.compile();
            showToast("Rule Loaded", "Rule loaded into editor and compiled.", "info");
        }
    }

    async deleteSavedRule(id) {
        if (!confirm("Delete this saved financial rule?")) return;
        try {
            const res = await fetch(`/api/finance/rules/${id}`, { method: "DELETE" });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            showToast("Rule Deleted", "Rule removed from database.", "info");
            this.loadSavedRules();
        } catch (err) {
            showToast("Error", err.message, "error");
        }
    }
}

// Instantiate and attach to window
document.addEventListener("DOMContentLoaded", () => {
    window.compilerController = new CompilerController();
});
