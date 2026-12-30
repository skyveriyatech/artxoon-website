import "dotenv/config";
import { z } from "zod";

const stripQuotes = (v: string) => v.trim().replace(/^["']|["']$/g, "");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:3000").transform(stripQuotes),
  DATABASE_URL: z
    .string()
    .default("postgresql://artxoon:artxoon_dev_password@localhost:5432/artxoon")
    .transform(stripQuotes),
  DIRECT_URL: z.string().optional().transform((v) => (v === undefined ? undefined : stripQuotes(v))),
  DATABASE_SSL: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().default("artxoon-vault"),
  S3_ACCESS_KEY_ID: z.string().default("minioadmin"),
  S3_SECRET_ACCESS_KEY: z.string().default("minioadmin_password"),
  S3_FORCE_PATH_STYLE: z
    .string()
    .transform((v) => v === "true")
    .default("true"),
  SESSION_SECRET: z.string().min(8).default("dev-session-secret-change-in-prod"),
  SESSION_COOKIE_NAME: z.string().default("artxoon_session"),
  APP_BASE_URL: z.string().default("http://localhost:3000"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  EMAIL_FROM: z.string().default("noreply@artxoon.com"),
  MAIL_FROM: z.string().optional(),
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
});

export const env = envSchema.parse(process.env);
