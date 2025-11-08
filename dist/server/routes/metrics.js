// src/server/routes/metrics.ts
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../prisma.js";
const router = Router();
function startOfWeek(d = new Date()) {
    const date = new Date(d);
    const day = date.getDay() || 7;
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (day - 1));
    return date;
}
router.get("/weekly", requireAuth, async (req, res) => {
    const qs = z.object({ weekStart: z.string().optional() }).safeParse(req.query);
    const weekStart = qs.success && qs.data.weekStart ? new Date(qs.data.weekStart) : startOfWeek(new Date());
    if (Number.isNaN(+weekStart))
        return res.status(400).json({ error: "Parâmetro 'weekStart' inválido" });
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const uid = req.userId;
    const rows = await prisma.activity.findMany({
        where: { userId: uid, dateIso: { gte: weekStart, lt: weekEnd } },
        select: { dateIso: true, durationMin: true, distanceKm: true, calories: true },
    });
    const activeDays = new Set(rows.map(r => r.dateIso.toDateString())).size;
    const activeMinutes = rows.reduce((s, r) => s + (r.durationMin ?? 0), 0);
    const distanceKm = rows.reduce((s, r) => s + (r.distanceKm ? Number(r.distanceKm) : 0), 0);
    const calories = rows.reduce((s, r) => s + (r.calories ?? 0), 0);
    res.json({ activeDays, activeMinutes, distanceKm, calories });
});
export default router;
