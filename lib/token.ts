import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// Pulls the Google access token out of the NextAuth JWT cookie,
// or returns a 401 response if the user isn't signed in.
export async function requireAccessToken(
  req: NextRequest
): Promise<{ accessToken: string } | { response: NextResponse }> {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const accessToken = token?.accessToken as string | undefined;
  if (!accessToken) {
    return {
      response: NextResponse.json(
        { error: "Not signed in. Ask the user to sign in with Google first." },
        { status: 401 }
      ),
    };
  }
  return { accessToken };
}

export function apiError(err: unknown): NextResponse {
  const message = err instanceof Error ? err.message : "Unknown error";
  return NextResponse.json({ error: message }, { status: 500 });
}
