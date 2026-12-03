import { NextResponse } from "next/server";
import { sweepFollowUps } from "@/lib/whatsapp-followup";

/** Follow up quiet Unifi leads now. The Dualhook webhook also runs this every 5 minutes. */

export const maxDuration = 60;

const CRON_SECRET = process.env.CRON_SECRET ?? "";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (!CRON_SECRET || auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...(await sweepFollowUps()) });
}
