import { randomUUID } from "crypto";
import {
  generateStudyNote,
  type GenerateStudyNoteInput,
} from "@/lib/generateStudyNote";

export interface LocalJobRecord {
  id: string;
  clerkId?: string;
  state: "active" | "completed" | "failed";
  progress: number;
  result?: { noteId: string };
  failedReason?: string;
  createdAt: number;
}

const JOB_TTL_MS = 30 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 3;

const globalForLocalJobs = globalThis as typeof globalThis & {
  __localNoteJobs?: Map<string, LocalJobRecord>;
  __localRateLimits?: Map<string, number[]>;
};

function getJobStore(): Map<string, LocalJobRecord> {
  if (!globalForLocalJobs.__localNoteJobs) {
    globalForLocalJobs.__localNoteJobs = new Map();
  }
  const now = Date.now();
  for (const [id, job] of globalForLocalJobs.__localNoteJobs.entries()) {
    if (now - job.createdAt > JOB_TTL_MS) {
      globalForLocalJobs.__localNoteJobs.delete(id);
    }
  }
  return globalForLocalJobs.__localNoteJobs;
}

/**
 * In-memory per-user sliding-window rate limiter used when Redis is unavailable.
 */
export function checkLocalRateLimit(clerkId: string): boolean {
  if (!globalForLocalJobs.__localRateLimits) {
    globalForLocalJobs.__localRateLimits = new Map();
  }
  const now = Date.now();
  const timestamps = (globalForLocalJobs.__localRateLimits.get(clerkId) || []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    globalForLocalJobs.__localRateLimits.set(clerkId, timestamps);
    return false;
  }
  timestamps.push(now);
  globalForLocalJobs.__localRateLimits.set(clerkId, timestamps);
  return true;
}

/**
 * Runs note generation asynchronously inside the local Node server process so
 * local development works seamlessly without Docker, Redis, or a separate worker.
 */
export function enqueueLocalNoteJob(input: GenerateStudyNoteInput): string {
  const id = `local_${randomUUID()}`;
  const store = getJobStore();

  const record: LocalJobRecord = {
    id,
    clerkId: input.clerkId,
    state: "active",
    progress: 5,
    createdAt: Date.now(),
  };
  store.set(id, record);

  void (async () => {
    try {
      const result = await generateStudyNote(input, (percent) => {
        const current = store.get(id);
        if (current) current.progress = percent;
      });
      const current = store.get(id);
      if (current) {
        current.progress = 100;
        current.state = "completed";
        current.result = result;
      }
    } catch (err) {
      const current = store.get(id);
      if (current) {
        current.state = "failed";
        current.failedReason =
          err instanceof Error ? err.message : "Failed to generate notes";
      }
    }
  })();

  return id;
}

export function getLocalNoteJob(id: string): LocalJobRecord | null {
  return getJobStore().get(id) ?? null;
}
