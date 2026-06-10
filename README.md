# SUNNY — a JARVIS-style voice assistant

A voice-first, visual AI assistant you can talk to from any room — on a laptop,
wall-mounted tablet or phone. Powered by **ElevenLabs Conversational AI**
(sub-second latency, natural interruption) with one-click **Google sign-in**
for calendar and email.

**What it does, by voice:**

- 📅 *"What's on my calendar this week?"* / *"Book lunch with Maria tomorrow at one"*
- ✉️ *"Any new email?"* / *"Send John an email saying I'm running ten minutes late"*
- ✎ *"Take a note: the gate code is 4417"* / *"Read my notes back"*
- ◎ *"Research the best CRM for a 5-person team"* — spoken summary + sources on screen

A live sun-like particle orb glows and flares with the agent's voice; calendar,
inbox, notes and research results render in warm glassy HUD panels beside it.

---

## Architecture

| Layer | Tech |
|---|---|
| UI | Next.js 14 (App Router), Tailwind, canvas particle orb |
| Voice | ElevenLabs Conversational AI (`@elevenlabs/react`), WebSocket via signed URL |
| Auth | NextAuth + Google OAuth (JWT sessions, automatic token refresh) |
| Calendar/Email | Google Calendar + Gmail REST APIs, called server-side with the user's OAuth token |
| Notes | Browser localStorage (no database needed) |
| Research | Tavily (optional key) with DuckDuckGo fallback |

The ElevenLabs agent runs the conversation; **client tools** fire in the
browser, hit this app's API routes with the signed-in user's Google
credentials, and stream results back to the agent — so the voice replies
reflect the user's real data, and the panels update live.

## Setup (≈15 minutes, once)

### 1. ElevenLabs

1. Create an account at [elevenlabs.io](https://elevenlabs.io) (Creator plan or above recommended).
2. Copy an API key from **Settings → API Keys** into `.env` as `ELEVENLABS_API_KEY`.
3. Run the automated agent setup — it creates the agent, persona, and all 7 tools:

   ```bash
   npm install
   npm run setup:agent
   ```

4. Paste the printed agent id into `.env` as `ELEVENLABS_AGENT_ID`.

> If the script fails (ElevenLabs occasionally changes their API), create the
> agent manually in the dashboard and add the client tools listed in
> `scripts/create-agent.mjs` (same names + parameters), then copy the agent id.

### 2. Google OAuth

1. Go to [console.cloud.google.com](https://console.cloud.google.com) → create a project.
2. **APIs & Services → Library**: enable **Google Calendar API** and **Gmail API**.
3. **OAuth consent screen**: External; add the scopes
   `calendar`, `gmail.readonly`, `gmail.send`; add your client's Google account
   as a test user (or publish the app for unrestricted sign-in).
4. **Credentials → Create OAuth Client ID → Web application**:
   - Authorized redirect URI: `https://YOUR-DOMAIN/api/auth/callback/google`
     (and `http://localhost:3000/api/auth/callback/google` for dev)
5. Copy the client id/secret into `.env`.

### 3. Environment

```bash
cp .env.example .env
# fill in the values, then:
openssl rand -base64 32   # → NEXTAUTH_SECRET
```

Optional: a free [tavily.com](https://tavily.com) key makes research answers
much better.

### 4. Run

```bash
npm run dev          # http://localhost:3000
```

Deploy to [Vercel](https://vercel.com) (zero config — set the env vars and
update `NEXTAUTH_URL` + the Google redirect URI to the production domain).

## Handover to the client

Everything above is **your** one-time setup. The client's experience:

1. Open the URL.
2. Click **Sign in with Google**.
3. Click **Wake SUNNY** and talk.

Rename the assistant per client with `NEXT_PUBLIC_ASSISTANT_NAME`; change the
voice with `ELEVENLABS_VOICE_ID` (re-run `setup:agent` or change it in the
ElevenLabs dashboard).

## Privacy notes

- Google tokens live in an encrypted session cookie (JWT); the server keeps no database.
- The agent only receives data when a tool runs (e.g. the events it asked for) — conversations are processed by ElevenLabs per their [privacy policy](https://elevenlabs.io/privacy).
- Notes are stored in the browser's localStorage on the device the client uses.
