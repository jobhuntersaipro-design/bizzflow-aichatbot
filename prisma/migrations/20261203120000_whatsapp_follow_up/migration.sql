-- AI follow-up on a quiet lead.
ALTER TABLE "whatsapp_conversations" ADD COLUMN "follow_ups" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "whatsapp_conversations" ADD COLUMN "follow_up_at" TIMESTAMP(3);
