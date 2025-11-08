// src/index.ts
import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import { CORS_ORIGINS, PORT } from "./server/env.js";
import authRoutes from "./server/routes/auth.js";
import profileRoutes from "./server/routes/profile.js";
import challengesRoutes from "./server/routes/challenges.js";
import activitiesRoutes from "./server/routes/activities.js";
import metricsRoutes from "./server/routes/metrics.js";
const app = express();
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use(compression());
app.use(express.json({ limit: "512kb" }));
// CORS (antes das rotas)
app.use(cors({
    origin: CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
}));
// Log simples
app.use((req, _res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});
app.get("/health", (_req, res) => {
    res.json({ ok: true, ts: Date.now() });
});
// Rotas
app.use("/auth", authRoutes);
app.use("/profile", profileRoutes);
app.use("/challenges", challengesRoutes);
app.use("/activities", activitiesRoutes);
app.use("/metrics", metricsRoutes);
app.listen(PORT, () => {
    console.log(`✅ API rodando em http://localhost:${PORT}`);
});
