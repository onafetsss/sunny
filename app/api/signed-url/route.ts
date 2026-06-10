import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

// Issues a short-lived signed URL for the private ElevenLabs agent.
// Gated behind Google sign-in so strangers can't burn voice minutes.
export async function GET(req: NextRequest) {
  const session = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  if (!apiKey || !agentId) {
    return NextResponse.json(
      {
        error:
          "ELEVENLABS_API_KEY / ELEVENLABS_AGENT_ID not configured. Run `npm run setup:agent` and fill in .env.",
      },
      { status: 500 }
    );
  }

  const res = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
    { headers: { "xi-api-key": apiKey }, cache: "no-store" }
  );
  if (!res.ok) {
    const body = await res.text();
    return NextResponse.json(
      { error: `ElevenLabs ${res.status}: ${body.slice(0, 200)}` },
      { status: 502 }
    );
  }
  const data = await res.json();
  return NextResponse.json({ signedUrl: data.signed_url });
}
