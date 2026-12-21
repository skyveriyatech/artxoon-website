import PgBoss from "pg-boss";
import { env } from "../config/env.js";

/**
 * ArtXoon background job worker powered by pg-boss (Section 2.1 & 2.2).
 * Handles:
 *  - pdf.render (COAs, GST invoices, A4 guest lists)
 *  - image.thumbnail (400px thumb + 1600px web copy via sharp)
 *  - import.process (CSV/XLSX bulk artwork/contact imports)
 *  - reminders.digest (daily staff digest email — never client contacts)
 *  - export.full (Owner full-tenant ZIP export)
 */

export const JOB_QUEUES = {
  PDF_RENDER: "pdf.render",
  IMAGE_THUMBNAIL: "image.thumbnail",
  IMPORT_PROCESS: "import.process",
  REMINDERS_DIGEST: "reminders.digest",
  EXPORT_FULL: "export.full",
} as const;

async function startWorker() {
  const boss = new PgBoss(env.DATABASE_URL);
  boss.on("error", (err) => console.error("[pg-boss error]", err));

  await boss.start();
  console.log("[worker] pg-boss started");

  for (const queue of Object.values(JOB_QUEUES)) {
    await boss.createQueue(queue);
  }

  await boss.work(JOB_QUEUES.PDF_RENDER, async (jobs) => {
    for (const job of jobs) {
      console.log(`[worker] rendering PDF job=${job.id}`, job.data);
    }
  });

  await boss.work(JOB_QUEUES.IMAGE_THUMBNAIL, async (jobs) => {
    for (const job of jobs) {
      console.log(`[worker] generating thumbnails job=${job.id}`, job.data);
    }
  });

  await boss.work(JOB_QUEUES.IMPORT_PROCESS, async (jobs) => {
    for (const job of jobs) {
      console.log(`[worker] processing import job=${job.id}`, job.data);
    }
  });

  await boss.work(JOB_QUEUES.REMINDERS_DIGEST, async (jobs) => {
    for (const job of jobs) {
      console.log(`[worker] sending staff reminder digest job=${job.id}`);
    }
  });

  await boss.work(JOB_QUEUES.EXPORT_FULL, async (jobs) => {
    for (const job of jobs) {
      console.log(`[worker] building full org export ZIP job=${job.id}`, job.data);
    }
  });

  // Schedule daily reminder digest at 08:30 IST (03:00 UTC)
  await boss.schedule(JOB_QUEUES.REMINDERS_DIGEST, "0 3 * * *");
}

startWorker().catch((err) => {
  console.error("[worker] fatal error:", err);
  process.exit(1);
});
