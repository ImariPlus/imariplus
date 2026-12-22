import { Request, Response } from "express";
import { PrismaClient, TimelineAction, TimelineType } from "@prisma/client";

const prisma = new PrismaClient();

// GET /timeline?date=yyyy-mm-dd
export const getDailyTimeline = async (
  req: Request & { auth?: { id: string; role: string } },
  res: Response
) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const timelineEntries = await prisma.timelineEntry.findMany({
      where: {
        createdAt: { gte: startOfDay, lte: endOfDay },
        // Cashiers only see their own activity.
        ...(req.auth!.role === "USER" ? { performedById: req.auth!.id } : {}),
      },
      include: {
        performedBy: { select: { id: true, name: true } },
        approvedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(timelineEntries);
  } catch (err) {
    console.error("Timeline fetch error:", err);
    res.status(500).json({ message: "Failed to fetch timeline" });
  }
};

// POST /timeline
// Only notes can be added by hand. Transactions and expenses write their own
// entries, so nobody can add a fake one here.
export const addTimelineEntry = async (
  req: Request & { auth?: { id: string; role: string } },
  res: Response
) => {
  try {
    const { type, metadata } = req.body;
    const note = metadata?.note;

    if (type !== TimelineType.NOTE) {
      return res.status(400).json({ message: "Only notes can be added to the timeline" });
    }
    if (typeof note !== "string" || !note.trim()) {
      return res.status(400).json({ message: "Note text is required" });
    }

    const entry = await prisma.timelineEntry.create({
      data: {
        type: TimelineType.NOTE,
        action: TimelineAction.CREATED,
        performedById: req.auth!.id,
        metadata: { note: note.trim() },
      },
    });

    res.status(201).json(entry);
  } catch (err) {
    console.error("Timeline create error:", err);
    res.status(500).json({ message: "Failed to add timeline entry" });
  }
};
