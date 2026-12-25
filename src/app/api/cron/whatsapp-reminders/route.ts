import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCronRequest } from "@/server/cron-auth";
import { env } from "@/server/env";
import { createRandomCalendarCode, sendDueWhatsAppReminders } from "@/server/services/appointment-reminders";
import { sendTemplateMessage } from "@/server/whatsapp/client";

/**
 * Daily WhatsApp reminders for tomorrow's appointments (vercel.json: 08:00 UTC, 9:00 in Belgrade in winter, 10:00 in
 * summer). Without the WHATSAPP_* variables nothing is sent; a partial configuration fails loudly.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const config = env.whatsApp;
  if (!config) return NextResponse.json({ configured: false });
  const result = await sendDueWhatsAppReminders({
    now: new Date(),
    createCalendarCode: createRandomCalendarCode,
    sendTemplate: (message) => sendTemplateMessage(config, message),
  });
  return NextResponse.json({ configured: true, ...result });
}
