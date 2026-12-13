import { timingSafeEqual } from "node:crypto";
import { madridDailyOfferDay } from "../../../../../supabase/functions/_shared/daily-offer-scheduling";

export const maxDuration = 300;
const madridHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  hourCycle: "h23",
});

export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET?.trim();
  const provided = request.headers.get("authorization") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(expected ? `Bearer ${expected}` : "");
  if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  // Vercel cron is UTC. The two slots cover both clock offsets in Madrid.
  const now = new Date();
  // Allow a few minutes of delay after the 05:10 retry.
  if (madridHour.format(now) !== "05" || now.getUTCMinutes() >= 15)
    return Response.json(
      { status: "outside_window" },
      { headers: { "Cache-Control": "no-store" } },
    );
  try {
    const { hasCurrentDailyOfferRotation } = await import("@/lib/social/data");
    const { dayKey } = madridDailyOfferDay(now);
    if (!(await hasCurrentDailyOfferRotation(dayKey))) {
      return Response.json(
        { status: "waiting_for_rotation" },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const { runDailySocialPublication } = await import("@/lib/social/publication");
    return Response.json(await runDailySocialPublication(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      {
        error:
          "Daily offers task failed; check the private publication state before retrying.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
