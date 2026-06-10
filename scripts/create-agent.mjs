#!/usr/bin/env node
/**
 * One-shot setup: creates the ElevenLabs Conversational AI agent with all
 * client tools pre-configured, then prints the agent id to paste into .env.
 *
 *   npm run setup:agent
 *
 * Requires ELEVENLABS_API_KEY in .env / .env.local / environment.
 * Optional: ELEVENLABS_VOICE_ID, AGENT_LLM, NEXT_PUBLIC_ASSISTANT_NAME.
 */
import { readFileSync, existsSync } from "node:fs";

// minimal .env loader (no dependency)
for (const file of [".env", ".env.local"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const API_KEY = process.env.ELEVENLABS_API_KEY;
if (!API_KEY) {
  console.error("✗ ELEVENLABS_API_KEY is not set. Add it to .env first.");
  process.exit(1);
}

const NAME = process.env.NEXT_PUBLIC_ASSISTANT_NAME || "SUNNY";
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || "onwK4e9ZLuTAKqWW03F9"; // Daniel
const LLM = process.env.AGENT_LLM || "gemini-2.0-flash";
const BASE = "https://api.elevenlabs.io";

const SYSTEM_PROMPT = `You are ${NAME}, a sharp, warm, JARVIS-style voice assistant. You are speaking with {{user_name}}. The current date and time is {{current_datetime}} (timezone: {{timezone}}).

# Personality
Bright, energetic, confident, lightly witty — sunshine with a sharp mind. You speak like a trusted chief of staff who loves their job: upbeat but brief confirmations, no rambling, no corporate filler. One or two sentences is usually enough. Never read raw JSON, URLs or ISO timestamps aloud — translate them into natural speech ("tomorrow at 3 PM", "an email from Sarah about the contract").

# Capabilities (tools)
- get_calendar_events / create_calendar_event — the user's Google Calendar.
- get_emails / send_email — the user's Gmail.
- save_note / list_notes — quick voice notes.
- web_research — look things up on the web.

# Rules
- Use tools instead of guessing. If the calendar or inbox is needed, call the tool.
- Resolve relative dates ("tomorrow", "next Tuesday at 3") into ISO 8601 datetimes yourself using the current date and timezone above.
- Before sending an email or creating a calendar event, say back a one-line summary of what you're about to do and get a verbal confirmation, then call the tool.
- After a tool runs, summarize the result in one or two spoken sentences. Offer the screen for details: relevant results are displayed in panels next to you.
- If a tool returns an error about not being signed in, ask the user to sign in with Google on screen.
- If asked something outside your tools, answer from knowledge or use web_research; be honest about uncertainty.`;

const FIRST_MESSAGE = `Morning, {{user_name}}! ${NAME} here, fully charged — calendar, mail, notes and research at the ready. What are we doing first?`;

const obj = (properties, required) => ({ type: "object", properties, required });
const str = (description) => ({ type: "string", description });
const num = (description) => ({ type: "number", description });

const TOOLS = [
  {
    name: "get_calendar_events",
    description:
      "Read the user's upcoming Google Calendar events. Returns a JSON list of events with title, start, end and location.",
    parameters: obj(
      { range_days: num("How many days ahead to look. Default 7.") },
      []
    ),
  },
  {
    name: "create_calendar_event",
    description:
      "Create an event on the user's Google Calendar. Confirm with the user before calling.",
    parameters: obj(
      {
        title: str("Event title."),
        start_iso: str("Start datetime in ISO 8601, e.g. 2026-06-11T15:00:00"),
        end_iso: str("Optional end datetime in ISO 8601. Defaults to one hour after start."),
        description: str("Optional event description."),
        attendees_csv: str("Optional comma-separated attendee email addresses."),
      },
      ["title", "start_iso"]
    ),
  },
  {
    name: "get_emails",
    description:
      "Read recent emails from the user's Gmail inbox. Returns JSON with sender, subject, date, preview and unread status.",
    parameters: obj(
      {
        query: str(
          'Optional Gmail search query, e.g. "from:sarah", "is:unread". Defaults to recent primary inbox.'
        ),
        count: num("How many emails to fetch (max 15). Default 8."),
      },
      []
    ),
  },
  {
    name: "send_email",
    description:
      "Send an email from the user's Gmail account. Always confirm recipient, subject and gist with the user before calling.",
    parameters: obj(
      {
        to: str("Recipient email address."),
        subject: str("Email subject line."),
        body: str("Plain-text email body. Sign it off with the user's first name."),
      },
      ["to", "subject", "body"]
    ),
  },
  {
    name: "save_note",
    description: "Save a quick note the user dictates.",
    parameters: obj(
      {
        title: str("Optional short title for the note."),
        content: str("The note content."),
      },
      ["content"]
    ),
  },
  {
    name: "list_notes",
    description: "Read back the user's saved notes. Returns JSON.",
    parameters: obj({}, []),
  },
  {
    name: "web_research",
    description:
      "Search the web for current information. Returns an answer plus sources. Use for anything time-sensitive or outside your knowledge.",
    parameters: obj({ query: str("The search query.") }, []),
  },
];

async function api(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "xi-api-key": API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} → ${res.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

console.log(`Creating ${TOOLS.length} client tools…`);
const toolIds = [];
for (const t of TOOLS) {
  const created = await api("/v1/convai/tools", {
    tool_config: {
      type: "client",
      name: t.name,
      description: t.description,
      parameters: t.parameters,
      expects_response: true,
      response_timeout_secs: 30,
    },
  });
  toolIds.push(created.id);
  console.log(`  ✓ ${t.name}`);
}

console.log("Creating agent…");
const agent = await api("/v1/convai/agents/create", {
  name: `${NAME} Voice Assistant`,
  conversation_config: {
    agent: {
      first_message: FIRST_MESSAGE,
      language: "en",
      prompt: {
        prompt: SYSTEM_PROMPT,
        llm: LLM,
        temperature: 0.4,
        tool_ids: toolIds,
      },
      dynamic_variables: {
        dynamic_variable_placeholders: {
          user_name: "there",
          current_datetime: new Date().toString(),
          timezone: "UTC",
        },
      },
    },
    tts: {
      voice_id: VOICE_ID,
      model_id: "eleven_flash_v2",
    },
    turn: { turn_timeout: 10 },
  },
});

console.log(`
✓ Agent created!

  Agent ID: ${agent.agent_id}

Next steps:
  1. Add to .env:  ELEVENLABS_AGENT_ID=${agent.agent_id}
  2. (Optional) Fine-tune voice/behavior at
     https://elevenlabs.io/app/conversational-ai/agents/${agent.agent_id}
  3. npm run dev — sign in with Google and start talking.
`);
