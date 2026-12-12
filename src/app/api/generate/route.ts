import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import connectToDatabase from "@/lib/mongoose";
import { findOrCreateUser } from "@/lib/ensureUser";
import { getNotesQueue } from "@/lib/queue";
import { ensureRedisConnected, probeRedis, redis } from "@/lib/redis";
import { checkLocalRateLimit, enqueueLocalNoteJob } from "@/lib/localJobs";

export async function POST(req: Request) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { topic, classLevel, additionalInstructions, pdfContent } =
      await req.json();

    if (!topic) {
      return NextResponse.json({ error: "Topic is required" }, { status: 400 });
    }

    await connectToDatabase();
    const user = await findOrCreateUser(clerkId);

    if (user.credits < 1) {
      return NextResponse.json(
        { error: "Insufficient credits. Please upgrade your plan." },
        { status: 403 }
      );
    }

    const jobPayload = {
      userId: user._id.toString(),
      clerkId,
      topic,
      classLevel: classLevel || "College / Undergraduate",
      additionalInstructions,
      pdfContent,
    };

    const isServerlessProd = Boolean(process.env.VERCEL);
    const hasRemoteWorker = Boolean(process.env.WORKER_URL);
    const redisReachable = await probeRedis(1000);

    // Use BullMQ when Redis is reachable and either running in prod/remote worker
    // or a local BullMQ worker is actively listening.
    if (redisReachable) {
      await ensureRedisConnected();
      const notesQueue = getNotesQueue();
      const canUseQueue =
        isServerlessProd ||
        hasRemoteWorker ||
        (await notesQueue.getWorkersCount()) > 0;

      if (canUseQueue) {
        const rateLimitKey = `rate-limit:generate:${clerkId}`;
        const requestsCount = await redis.incr(rateLimitKey);
        if (requestsCount === 1) {
          await redis.expire(rateLimitKey, 60);
        }
        if (requestsCount > 3) {
          return NextResponse.json(
            { error: "Too many requests. Please wait a minute." },
            { status: 429 }
          );
        }

        const job = await notesQueue.add("generate-note", jobPayload);

        // Wake sleeping free-tier Render worker when configured
        if (process.env.WORKER_URL) {
          fetch(process.env.WORKER_URL).catch((e: unknown) => {
            const msg = e instanceof Error ? e.message : String(e);
            console.warn("Worker ping failed:", msg);
          });
        }

        return NextResponse.json(
          { success: true, jobId: job.id },
          { status: 202 }
        );
      }
    }

    // In serverless production (Vercel), require Redis + Worker to avoid timeouts
    if (isServerlessProd) {
      return NextResponse.json(
        {
          error:
            "Background queue (Redis) is unreachable. Configure an active REDIS_URL for production deployments.",
        },
        { status: 503 }
      );
    }

    // Local development fallback: run seamlessly in-process without Docker/Redis
    if (!checkLocalRateLimit(clerkId)) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const localJobId = enqueueLocalNoteJob(jobPayload);
    return NextResponse.json(
      { success: true, jobId: localJobId },
      { status: 202 }
    );
  } catch (error: unknown) {
    console.error("Generate API Error:", error);
    return NextResponse.json(
      { error: "Failed to enqueue note generation" },
      { status: 500 }
    );
  }
}
