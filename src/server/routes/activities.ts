// src/server/routes/activities.ts
import { Router } from "express";
import { z } from "zod";
import { requireAuth, AuthReq } from "../middleware/auth.js";
import { prisma } from "../prisma.js";

export type ActivityKey = "alongamento" | "caminhada" | "corrida" | "pedalada" | "yoga" | "outro";
export type Intensity = "low" | "medium" | "high";
export type Environment = "open" | "closed";

export type ActivityDTO = {
  id: string;
  userId: string;
  type: ActivityKey;
  dateIso: string;
  durationMin: number;
  distanceKm?: number;
  intensity: Intensity;
  mood?: 1 | 2 | 3 | 4 | 5;
  environment?: Environment;
  notes?: string;
  calories?: number;
};

const schema = z.object({
  type: z.enum(["alongamento","caminhada","corrida","pedalada","yoga","outro"]),
  dateIso: z.string(),
  durationMin: z.number().int().nonnegative(),
  distanceKm: z.number().nonnegative().optional(),
  intensity: z.enum(["low","medium","high"]),
  mood: z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4),z.literal(5)]).optional(),
  environment: z.enum(["open","closed"]).optional(),
  notes: z.string().max(500).optional(),
  calories: z.number().nonnegative().optional(),
});

function estimateCalories(type: ActivityKey, durationMin: number, intensity: Intensity, kg = 70) {
  const METS: Record<ActivityKey, number> = { alongamento: 2.3, caminhada: 3.5, corrida: 9, pedalada: 7, yoga: 3, outro: 3.5 };
  const MULT: Record<Intensity, number> = { low: 0.85, medium: 1, high: 1.15 };
  const met = (METS[type] ?? 3.5) * (MULT[intensity] ?? 1);
  return Math.round(((met * 3.5 * kg) / 200) * durationMin);
}

const router = Router();

router.get("/", requireAuth, async (req: AuthReq, res) => {
  const uid = req.userId!;
  const rows = await prisma.activity.findMany({
    where: { userId: uid },
    orderBy: { dateIso: "desc" },
  });

  const out: ActivityDTO[] = rows.map(r => ({
    id: r.id,
    userId: r.userId,
    type: r.type as ActivityKey,
    dateIso: r.dateIso.toISOString(),
    durationMin: r.durationMin,
    distanceKm: r.distanceKm ? Number(r.distanceKm) : undefined,
    intensity: r.intensity as Intensity,
    mood: (typeof r.mood === "number" ? (r.mood as 1|2|3|4|5) : undefined),
    environment: r.environment as Environment | undefined,
    notes: r.notes ?? undefined,
    calories: r.calories ?? undefined,
  }));

  res.json(out);
});

router.post("/", requireAuth, async (req: AuthReq, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const data = parsed.data;
  const uid = req.userId!;

  const calories = typeof data.calories === "number"
    ? data.calories
    : estimateCalories(data.type, data.durationMin, data.intensity);

  const created = await prisma.activity.create({
    data: {
      userId: uid,
      type: data.type,
      dateIso: new Date(data.dateIso),
      durationMin: data.durationMin,
      distanceKm: typeof data.distanceKm === "number" ? data.distanceKm : undefined,
      intensity: data.intensity,
      mood: data.mood,
      environment: data.environment,
      notes: data.notes,
      calories,
    },
  });

  const out: ActivityDTO = {
    id: created.id,
    userId: created.userId,
    type: created.type as ActivityKey,
    dateIso: created.dateIso.toISOString(),
    durationMin: created.durationMin,
    distanceKm: created.distanceKm ? Number(created.distanceKm) : undefined,
    intensity: created.intensity as Intensity,
    mood: (typeof created.mood === "number" ? (created.mood as 1|2|3|4|5) : undefined),
    environment: created.environment as Environment | undefined,
    notes: created.notes ?? undefined,
    calories: created.calories ?? undefined,
  };

  res.status(201).json(out);
});

router.get("/export", requireAuth, async (req: AuthReq, res) => {
  const uid = req.userId!;
  const rows = await prisma.activity.findMany({
    where: { userId: uid },
    orderBy: { dateIso: "desc" },
  });
  res.json(rows);
});

export default router;
