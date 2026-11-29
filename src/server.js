const db = require("./database/database");
const express = require("express");
const path = require("path");

const financeRoutes = require("./routes/financeRoutes");
const compilerRoutes = require("./routes/compilerRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, "../public")));

// API Routes
app.use("/api/finance", financeRoutes);
app.use("/api/compiler", compilerRoutes);

// Health check / status route
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        status: "ONLINE",
        application: "Personal Finance Compiler",
        version: "2.1.0",
        timestamp: new Date().toISOString()
    });
});

// Single-page application entry point
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "../views/index.html"));
});

// 404 handler for API routes
app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        error: `Endpoint '${req.originalUrl}' not found.`
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error("Unhandled error:", err);
    res.status(500).json({
        success: false,
        error: "Internal server error: " + err.message
    });
});

// Start server
const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`=======================================================`);
    console.log(` Personal Finance Compiler Engine Running`);
    console.log(` Web Interface: http://localhost:${PORT}`);
    console.log(` Compiler API:   http://localhost:${PORT}/api/compiler/compile`);
    console.log(` Finance API:    http://localhost:${PORT}/api/finance/summary`);
    console.log(`=======================================================`);
});

module.exports = { app, server };
