// src/server/routes/challenges.ts
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../prisma.js";
function estimateDistanceKm(type, durationMin) {
    if (!type || !durationMin)
        return undefined;
    switch (type) {
        case "caminhada": return +(durationMin / 12).toFixed(1);
        case "corrida": return +(durationMin / 7).toFixed(1);
        case "pedalada": return +(durationMin / 3).toFixed(1);
        default: return undefined;
    }
}
function defaultIntensityFor(type) {
    switch (type) {
        case "alongamento": return "low";
        case "corrida": return "high";
        case "yoga": return "medium";
        case "caminhada":
        case "pedalada":
        case "outro": return "medium";
        default: return undefined;
    }
}
function estimateCalories(type, durationMin, intensity, kg = 70) {
    const METS = { alongamento: 2.3, caminhada: 3.5, corrida: 9, pedalada: 7, yoga: 3, outro: 3.5 };
    const MULT = { low: 0.85, medium: 1, high: 1.15 };
    const met = (METS[type] ?? 3.5) * (MULT[intensity] ?? 1);
    return Math.round(((met * 3.5 * kg) / 200) * durationMin);
}
const baseSchema = z.object({
    id: z.string(),
    title: z.string(),
    description: z.string().optional(),
    rewardXP: z.number().int().nonnegative(),
    durationDays: z.number().int().positive().optional(),
    expiresInDays: z.number().int().positive().optional(),
    metricType: z.enum(["alongamento", "caminhada", "corrida", "pedalada", "yoga", "outro"]).optional(),
    metricDurationMin: z.number().int().positive().optional(),
    metricDistanceKm: z.number().positive().optional(),
    metricIntensity: z.enum(["low", "medium", "high"]).optional(),
    metricCalories: z.number().positive().optional(),
});
const eventExtra = z.object({
    date: z.string().optional(),
    location: z.string().optional(),
});
const router = Router();
router.get("/", requireAuth, async (req, res) => {
    const uid = req.userId;
    const status = String(req.query.status || "active");
    const rows = await prisma.userChallenge.findMany({
        where: { userId: uid, status },
        orderBy: { createdAt: "desc" },
    });
    res.json(rows);
});
router.get("/available", requireAuth, async (_req, res) => {
    const AVAILABLE = [
        {
            id: "d01",
            title: "Caminhar 20 min por dia",
            description: "Caminhe diariamente por 20 minutos.",
            rewardXP: 10,
            durationDays: 7,
            metricType: "caminhada",
            metricDurationMin: 20,
            metricDistanceKm: +(20 / 12).toFixed(1),
            metricIntensity: "medium",
        },
        {
            id: "d02",
            title: "Alongar 10 min",
            description: "Faça uma sessão de alongamento curta.",
            rewardXP: 8,
            expiresInDays: 3,
            metricType: "alongamento",
            metricDurationMin: 10,
            metricIntensity: "low",
        },
    ];
    res.json(AVAILABLE);
});
router.get("/events", requireAuth, async (_req, res) => {
    const EVENTS = [
        {
            id: "e-sp-ibira-5k",
            title: "Corrida 5K no Ibirapuera",
            date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
            location: "Parque do Ibirapuera",
            description: "Bora correr 5K no Ibira?",
            metricType: "corrida",
            metricDistanceKm: 5,
            metricDurationMin: 35,
            metricIntensity: "medium",
        },
    ];
    res.json(EVENTS);
});
router.post("/available/activate", requireAuth, async (req, res) => {
    const parsed = baseSchema.safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json(parsed.error.flatten());
    const src = parsed.data;
    const uid = req.userId;
    const already = await prisma.userChallenge.findFirst({
        where: { userId: uid, sourceId: src.id, status: "active" },
    });
    if (already)
        return res.status(409).json({ error: "already_active" });
    const metricType = src.metricType;
    const metricDurationMin = src.metricDurationMin;
    const metricIntensity = src.metricIntensity ?? defaultIntensityFor(metricType);
    const metricDistanceKm = typeof src.metricDistanceKm === "number" ? src.metricDistanceKm : estimateDistanceKm(metricType, metricDurationMin);
    const item = await prisma.userChallenge.create({
        data: {
            userId: uid,
            sourceId: src.id,
            sourceKind: "available",
            title: src.title,
            description: src.description,
            rewardXp: src.rewardXP,
            status: "active",
            durationDays: src.durationDays ?? undefined,
            expiresInDays: src.expiresInDays ?? (src.durationDays ?? 7),
            metricType: metricType ?? undefined,
            metricDurationMin: metricDurationMin ?? undefined,
            metricDistanceKm: typeof metricDistanceKm === "number" ? metricDistanceKm : undefined,
            metricIntensity: metricIntensity ?? undefined,
            metricCalories: src.metricCalories ?? undefined,
        },
    });
    res.status(201).json(item);
});
router.post("/events/join", requireAuth, async (req, res) => {
    const parsed = baseSchema.merge(eventExtra).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json(parsed.error.flatten());
    const src = parsed.data;
    const uid = req.userId;
    const already = await prisma.userChallenge.findFirst({
        where: { userId: uid, sourceId: src.id, status: "active" },
    });
    if (already)
        return res.status(409).json({ error: "already_joined" });
    const metricType = src.metricType;
    const metricDurationMin = src.metricDurationMin;
    const metricIntensity = src.metricIntensity ?? defaultIntensityFor(metricType);
    const metricDistanceKm = typeof src.metricDistanceKm === "number" ? src.metricDistanceKm : estimateDistanceKm(metricType, metricDurationMin);
    const item = await prisma.userChallenge.create({
        data: {
            userId: uid,
            sourceId: src.id,
            sourceKind: "event",
            title: src.title,
            description: src.description,
            rewardXp: src.rewardXP,
            status: "active",
            expiresInDays: src.expiresInDays ?? 3,
            metricType: metricType ?? undefined,
            metricDurationMin: metricDurationMin ?? undefined,
            metricDistanceKm: typeof metricDistanceKm === "number" ? metricDistanceKm : undefined,
            metricIntensity: metricIntensity ?? undefined,
            metricCalories: src.metricCalories ?? undefined,
            eventTitle: src.title,
            eventDate: src.date || "A definir",
            eventLocation: src.location && src.location !== "—" ? src.location : "Parque do Ibirapuera",
        },
    });
    res.status(201).json(item);
});
router.post("/:id/complete", requireAuth, async (req, res) => {
    const uid = req.userId;
    const id = decodeURIComponent(String(req.params.id));
    const found = await prisma.userChallenge.findFirst({
        where: { userId: uid, OR: [{ id }, { sourceId: id }], status: "active" },
    });
    if (!found)
        return res.status(404).json({ error: "not_found" });
    const completed = await prisma.userChallenge.update({
        where: { id: found.id },
        data: {
            status: "completed",
            completedAt: new Date(),
            instanceId: `comp-${found.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
    });
    let createdActivity = null;
    if (found.metricType && found.metricDurationMin) {
        const intensity = found.metricIntensity ?? defaultIntensityFor(found.metricType) ?? "medium";
        const distanceKm = typeof found.metricDistanceKm === "object"
            ? Number(found.metricDistanceKm)
            : (typeof found.metricDistanceKm === "number" ? found.metricDistanceKm : estimateDistanceKm(found.metricType, found.metricDurationMin));
        const calories = typeof found.metricCalories === "number"
            ? found.metricCalories
            : estimateCalories(found.metricType, found.metricDurationMin, intensity);
        createdActivity = await prisma.activity.create({
            data: {
                userId: uid,
                type: found.metricType,
                dateIso: new Date(),
                durationMin: found.metricDurationMin,
                distanceKm: typeof distanceKm === "number" ? distanceKm : undefined,
                intensity,
                mood: 3,
                environment: "open",
                notes: found.sourceKind === "event"
                    ? `Conclusão do evento: ${found.eventTitle ?? found.title}`
                    : `Conclusão do desafio: ${found.title}`,
                calories,
            },
        });
    }
    res.json({
        activeRemovedId: found.sourceId ?? found.id,
        completedAdded: completed,
        createdActivity,
    });
});
export default router;
