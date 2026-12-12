import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { Worker, Job } from "bullmq";
import { redis } from "./lib/redis";
import { notesQueueName, GenerateNoteJobData } from "./lib/queue";
import { generateStudyNote } from "./lib/generateStudyNote";
import * as http from "http";

// Dummy HTTP server to satisfy Render's Web Service port binding requirement (free tier)
const PORT = process.env.PORT || 8080;
http
  .createServer((_req, res) => {
    res.writeHead(200);
    res.end("AI Worker is alive and processing background jobs.\n");
  })
  .listen(PORT, () => console.log(`Worker health server listening on port ${PORT}`));

console.log("Starting Notes Generation Worker...");

const worker = new Worker<GenerateNoteJobData>(
  notesQueueName,
  async (job: Job<GenerateNoteJobData>) => {
    try {
      return await generateStudyNote(job.data, (percent) =>
        job.updateProgress(percent)
      );
    } catch (error) {
      console.error(`Worker error for job ${job.id}:`, error);
      throw error;
    }
  },
  { connection: redis }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} has completed!`);
});

worker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} has failed with ${err.message}`);
});
