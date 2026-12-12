import { Queue } from "bullmq";
import { redis } from "./redis";
import type { GenerateStudyNoteInput } from "./generateStudyNote";

export type GenerateNoteJobData = GenerateStudyNoteInput;

export const notesQueueName = "notes-generation-queue";

const globalForQueue = globalThis as typeof globalThis & {
  notesQueue?: Queue<GenerateNoteJobData>;
};

/**
 * Lazily instantiates the BullMQ Queue so importing this module during build
 * or local no-Docker runs does not eagerly open a Redis socket.
 */
export function getNotesQueue(): Queue<GenerateNoteJobData> {
  if (!globalForQueue.notesQueue) {
    globalForQueue.notesQueue = new Queue<GenerateNoteJobData>(notesQueueName, {
      connection: redis,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: false, // Frontend polls completed job result
        removeOnFail: false,
      },
    });
  }
  return globalForQueue.notesQueue;
}
