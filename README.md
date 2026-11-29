# Personal Finance Compiler (DSL v2.1)

A full-stack financial technology application and academic compiler design project. The platform combines a complete **Personal Finance Management System** with a formal **Financial Domain-Specific Language (DSL) Compiler** that parses, semantically analyzes, generates Three Address Code (TAC), and safely evaluates user-authored financial rules against live financial records.

---

## 🌟 Key Highlights

- **Dual-System Architecture:**
  1. **Personal Finance Hub:** Real-time tracking of Income, Expenses, Budgets, Savings Goals, Recurring Charges, and Debt Obligations with SQLite database persistence.
  2. **Financial Rule Compiler Workspace:** An interactive IDE workspace implementing all classic compiler phases:
     - **Phase 1: Lexical Analysis** (Tokenization with exact line/column tracking).
     - **Phase 2: Syntax Analysis** (Recursive descent parser generating a genuine Abstract Syntax Tree).
     - **Phase 3: Semantic Analysis** (Type checking, variable dictionary validation, Symbol Table generation).
     - **Phase 4: Intermediate Code Generation** (Three Address Code quadruples with guarded `IF_FALSE` conditional jumps).
     - **Phase 5: Controlled Evaluator** (Deterministic execution against actual SQLite financial records; strictly zero `eval()`).
- **Interactive Learn Mode:** Real-time educational explanations for each phase explaining input, processing, output, and compiler theory.
- **Strictly In-App Alerts:** Custom in-app notifications and execution audit history (no browser permissions requested).
- **One-Click Demo Mode:** Pre-populated realistic financial scenarios ready for immediate classroom or evaluation presentations.

---

## 📐 Formal Language Specification

### Backus-Naur Form (BNF) Grammar

```bnf
<Rule>               ::= "IF" <Expression> "THEN" <Action>
<Expression>         ::= <LogicalOr>
<LogicalOr>          ::= <LogicalAnd> ( "OR" <LogicalAnd> )*
<LogicalAnd>         ::= <UnaryCondition> ( "AND" <UnaryCondition> )*
<UnaryCondition>     ::= "NOT" <UnaryCondition> | <PrimaryCondition>
<PrimaryCondition>   ::= "(" <Expression> ")" | <Comparison>
<Comparison>         ::= <Operand> <RelationalOp> <Operand>
<RelationalOp>       ::= ">" | "<" | ">=" | "<=" | "==" | "!=" | "="
<Operand>            ::= <Identifier> | <Number>
<Action>             ::= <Identifier> <StringLiteral>
```

### Supported Financial Variables

| Variable | Type | Description |
| :--- | :--- | :--- |
| `income` | Currency | Cumulative or monthly gross income |
| `expense` | Currency | Cumulative or monthly gross expenditures |
| `balance` | Currency | Net disposable reserve (`income - expense`) |
| `budget` | Currency | Category or global budget limit |
| `current` | Currency | Current accumulated savings |
| `target` | Currency | Target threshold for active savings goal |
| `recurring` | Currency | Recurring monthly subscription charge |
| `debt` | Currency | Outstanding debt principal |

### Example Valid Rules

```dsl
-- Basic comparison rule
IF balance > 50000 THEN alert "Good Savings"

-- Spending limit guard
IF expense > 100000 THEN alert "High Spending"

-- Variable-to-variable comparison
IF expense > budget THEN alert "Budget Exceeded"

-- Compound logical condition
IF income > 100000 AND balance > 50000 THEN alert "Strong Financial Health"

-- Savings goal status
IF current < target THEN alert "Savings Goal Incomplete"
```

---

## 🛠️ Project Structure

```
├── public/
│   ├── css/
│   │   └── style.css            # Responsive fintech design system
│   └── js/
│       ├── app.js               # Finance management, CRUD, modals & in-app toasts
│       └── compiler.js          # Compiler IDE workspace, stepper & AST/TAC visualizer
├── src/
│   ├── compiler/
│   │   ├── lexer.js             # Phase 1: Lexical Analyzer
│   │   ├── parser.js            # Phase 2: Recursive Descent Parser (AST)
│   │   ├── semanticAnalyzer.js  # Phase 3: Semantic Analyzer & Symbol Table
│   │   ├── tacGenerator.js      # Phase 4: Three Address Code Generator
│   │   └── evaluator.js         # Phase 5: Sandboxed AST Runtime Evaluator
│   ├── database/
│   │   ├── database.js          # SQLite connection, migrations & query helpers
│   │   └── finance.db           # SQLite database file
│   ├── routes/
│   │   ├── compilerRoutes.js    # Compiler pipeline endpoints (/compile, /evaluate-*)
│   │   └── financeRoutes.js     # Finance REST API (Income, Expense, Budget, Savings, Debt)
│   ├── services/
│   │   ├── alertService.js      # In-app alert history and saved rules manager
│   │   └── financeService.js    # Financial calculations, health metrics & demo seeder
│   └── server.js                # Express.js application entry point
├── tests/
│   └── test_suite.js            # Automated 24-point verification test suite
├── views/
│   └── index.html               # Single-page interface with tabbed workspace
├── package.json
└── render.yaml                  # Optional 1-click cloud deployment manifest
```

---

## 🚀 Getting Started Locally

### Prerequisites

- [Node.js](https://nodejs.org/) (v18, v20, or v22 recommended)
- [npm](https://www.npmjs.com/)

### Installation & Run

1. **Clone the repository:**
   ```bash
   git clone https://github.com/SabrinaAkbar05/PersonalFinanceCompiler-.git
   cd PersonalFinanceCompiler-
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the application:**
   ```bash
   npm start
   ```

4. **Open your browser:**
   ```
   http://localhost:3000
   ```

### Running Automated Tests

Run the built-in 24-point verification test suite:

```bash
npm test
```

---

## 🌐 Deploying to the Cloud (Free Hosting)

### Option A: Deploy on Render (Recommended)

1. Sign up / log in to [Render](https://render.com/).
2. Click **New +** → **Web Service**.
3. Connect your GitHub account and select repository: `PersonalFinanceCompiler-`.
4. Configure the service:
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Click **Deploy Web Service**. Render will build and host your live website with a public `https://*.onrender.com` URL.

### Option B: Deploy on Railway

1. Go to [Railway](https://railway.app/).
2. Click **New Project** → **Deploy from GitHub repo**.
3. Select `PersonalFinanceCompiler-`.
4. Railway will automatically detect Node.js and deploy your application.

---

## 👨‍🏫 University Evaluation & Demo Guide

To demonstrate this project to your professor or evaluator:

1. **Start the App & Click "Load Demo Data":**
   - Populates realistic numbers: Income Rs. 150,000, Expenses Rs. 80,000, Disposable Balance Rs. 70,000, and standard budgets.
2. **Navigate to the Compiler Workspace:**
   - Click the **"Good Savings Check"** preset:
     `IF balance > 50000 THEN alert "Good Savings"`
   - Click **Compile & Evaluate**:
     - Walk through **Tokens Table** showing lexemes and exact line/col coordinates.
     - View the **Abstract Syntax Tree (AST)** showing node hierarchy.
     - View the **Symbol Table** showing live variable resolution (`balance: 70000`).
     - View the **Three Address Code (TAC)** showing `IF_FALSE t1 GOTO L1` guarding the alert.
     - Inspect the **Evaluation Hero Card** showing `TRIGGERED` status and in-app toast notification.
3. **Demonstrate Guarded Execution (FALSE Condition):**
   - Select **"High Spending Warning"**:
     `IF expense > 100000 THEN alert "High Spending"`
   - Show that because expenses are Rs. 80,000, the condition evaluates to `FALSE` and the action is **strictly suppressed** (no false alarm).
4. **Demonstrate Error Handling:**
   - Select **"Syntax Error Demo"** (`IF balance > THEN alert "..."`) to show parser error detection with exact line/column pointing.
   - Select **"Semantic Error Demo"** (`IF crypto > 500 THEN alert "..."`) to show semantic analyzer rejecting unknown variables.
5. **Show Interactive Learn Mode:**
   - Open the **Learn Mode** tab to review dynamic plain-English explanations for all 5 phases.
