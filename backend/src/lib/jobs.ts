import PgBoss from "pg-boss";
import { env } from "../config/env.js";

/**
 * Shared pg-boss job queue definitions and producer helper.
 * Routes call enqueueJob() without running a worker loop in the API process.
 */
export const JOB_QUEUES = {
  PDF_RENDER: "pdf.render",
  IMAGE_THUMBNAIL: "image.thumbnail",
  IMPORT_PROCESS: "import.process",
  REMINDERS_DIGEST: "reminders.digest",
  EXPORT_FULL: "export.full",
} as const;

export type JobQueueName = (typeof JOB_QUEUES)[keyof typeof JOB_QUEUES];

export interface PdfRenderPayload {
  kind: "coa" | "sales_document";
  org_id: string;
  entity_id: string;
  requested_by?: string;
}

export interface ImageThumbnailPayload {
  org_id: string;
  file_id: string;
}

export interface ImportProcessPayload {
  org_id: string;
  import_id: string;
  requested_by?: string;
}

export interface ExportFullPayload {
  org_id: string;
  requested_by?: string;
}

let bossPromise: Promise<PgBoss> | null = null;
const ensuredQueues = new Set<string>();

async function getBoss(): Promise<PgBoss> {
  if (!bossPromise) {
    bossPromise = (async () => {
      const boss = new PgBoss(env.DATABASE_URL);
      boss.on("error", (err) => console.error("[pg-boss producer error]", err));
      await boss.start();
      return boss;
    })();
  }
  return bossPromise;
}

export async function enqueueJob<T extends object>(
  queue: JobQueueName,
  data: T
): Promise<string | null> {
  try {
    const boss = await getBoss();
    if (!ensuredQueues.has(queue)) {
      await boss.createQueue(queue);
      ensuredQueues.add(queue);
    }
    return await boss.send(queue, data);
  } catch (err) {
    console.error(`[jobs] failed to enqueue ${queue}:`, err);
    return null;
  }
}
