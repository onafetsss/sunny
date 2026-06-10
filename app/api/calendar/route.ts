import { NextRequest, NextResponse } from "next/server";
import { listEvents, createEvent } from "@/lib/google";
import { requireAccessToken, apiError } from "@/lib/token";

export async function GET(req: NextRequest) {
  const auth = await requireAccessToken(req);
  if ("response" in auth) return auth.response;
  try {
    const days = Number(req.nextUrl.searchParams.get("days") ?? 7);
    const events = await listEvents(auth.accessToken, days);
    return NextResponse.json({ events });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAccessToken(req);
  if ("response" in auth) return auth.response;
  try {
    const body = await req.json();
    if (!body.title || !body.startIso) {
      return NextResponse.json(
        { error: "title and startIso are required" },
        { status: 400 }
      );
    }
    const event = await createEvent(auth.accessToken, body);
    return NextResponse.json({ event });
  } catch (err) {
    return apiError(err);
  }
}
