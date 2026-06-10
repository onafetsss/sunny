import { NextRequest, NextResponse } from "next/server";
import { listEmails, sendEmail } from "@/lib/google";
import { requireAccessToken, apiError } from "@/lib/token";

export async function GET(req: NextRequest) {
  const auth = await requireAccessToken(req);
  if ("response" in auth) return auth.response;
  try {
    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const count = Number(req.nextUrl.searchParams.get("count") ?? 8);
    const emails = await listEmails(auth.accessToken, q, count);
    return NextResponse.json({ emails });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAccessToken(req);
  if ("response" in auth) return auth.response;
  try {
    const body = await req.json();
    if (!body.to || !body.subject || !body.body) {
      return NextResponse.json(
        { error: "to, subject and body are required" },
        { status: 400 }
      );
    }
    const result = await sendEmail(auth.accessToken, body);
    return NextResponse.json({ sent: true, id: result.id });
  } catch (err) {
    return apiError(err);
  }
}
