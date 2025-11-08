// src/server/routes/profile.ts
import { Router } from "express";
import { z } from "zod";
import { requireAuth, AuthReq } from "../middleware/auth.js";
import { prisma } from "../prisma.js";

export type MascotKey = "tato" | "dino" | "koa" | "kaia" | "penny";

const router = Router();

router.get("/", requireAuth, async (req: AuthReq, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { id: true, email: true, profileReady: true, mascot: true, name: true, kaizoo: true },
  });
  res.json({
    userId: user?.id,
    onboardingCompleted: !!user?.profileReady,
    mascot: (user?.mascot as MascotKey | undefined),
  });
});

router.post("/onboarding", requireAuth, async (req: AuthReq, res) => {
  const body = z.object({ mascot: z.enum(["tato","dino","koa","kaia","penny"]) }).parse(req.body);
  const updated = await prisma.user.update({
    where: { id: req.userId! },
    data: { mascot: body.mascot, profileReady: true },
    select: { id: true, profileReady: true, mascot: true },
  });
  res.json({ userId: updated.id, onboardingCompleted: updated.profileReady, mascot: updated.mascot });
});

router.post("/preferences", requireAuth, async (req: AuthReq, res) => {
  const body = z.object({
    goal: z.string().min(1),
    freq: z.string().min(1),
    likes: z.array(z.string()).min(1),
  }).parse(req.body);

  await prisma.user.update({
    where: { id: req.userId! },
    data: { kaizoo: JSON.stringify({ goal: body.goal, freq: body.freq, likes: body.likes }) },
  });
  res.json({ ok: true });
});

export default router;
