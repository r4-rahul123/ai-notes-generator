import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getNotesQueue } from "@/lib/queue";
import { ensureRedisConnected } from "@/lib/redis";
import { getLocalNoteJob } from "@/lib/localJobs";
import connectToDatabase from "@/lib/mongoose";
import User from "@/lib/models/User";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: jobId } = await params;

    if (!jobId) {
      return NextResponse.json({ error: "Job ID required" }, { status: 400 });
    }

    // Serve local in-process job status without requiring Redis
    if (jobId.startsWith("local_")) {
      const localJob = getLocalNoteJob(jobId);
      if (!localJob) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }
      if (localJob.clerkId && localJob.clerkId !== clerkId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.json({
        id: localJob.id,
        state: localJob.state,
        progress: localJob.progress,
        result: localJob.result,
        failedReason: localJob.failedReason,
      });
    }

    await ensureRedisConnected();
    const job = await getNotesQueue().getJob(jobId);

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Verify ownership of queued job
    if (job.data?.clerkId) {
      if (job.data.clerkId !== clerkId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (job.data?.userId) {
      await connectToDatabase();
      const user = await User.findOne({ clerkId }).select("_id").lean();
      if (!user || user._id.toString() !== job.data.userId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const state = await job.getState();
    const progress = job.progress;
    const result = job.returnvalue;
    const failedReason = job.failedReason;

    return NextResponse.json({
      id: job.id,
      state,
      progress,
      result,
      failedReason,
    });
  } catch (error) {
    console.error("Job API Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch job status" },
      { status: 500 }
    );
  }
}
