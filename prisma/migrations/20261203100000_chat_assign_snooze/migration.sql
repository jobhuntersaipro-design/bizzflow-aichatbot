-- AlterTable
ALTER TABLE "whatsapp_conversations" ADD COLUMN "assigned_to" TEXT,
ADD COLUMN "snoozed_at" TIMESTAMP(3),
ADD COLUMN "snoozed_until" TIMESTAMP(3);
