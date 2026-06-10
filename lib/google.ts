// Thin REST helpers for Google Calendar + Gmail. We call the APIs directly
// with fetch instead of pulling in the 100MB googleapis package.

const CAL = "https://www.googleapis.com/calendar/v3";
const GMAIL = "https://gmail.googleapis.com/gmail/v1";

async function gfetch(token: string, url: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google API ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}

// ── Calendar ────────────────────────────────────────────────────────────────

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  attendees?: string[];
  link?: string;
}

export async function listEvents(
  token: string,
  rangeDays = 7
): Promise<CalendarEvent[]> {
  const now = new Date();
  const max = new Date(now.getTime() + rangeDays * 86400_000);
  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: max.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "15",
  });
  const data = await gfetch(
    token,
    `${CAL}/calendars/primary/events?${params}`
  );
  return (data.items ?? []).map(
    (e: {
      id: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
      location?: string;
      attendees?: { email: string }[];
      htmlLink?: string;
    }) => ({
      id: e.id,
      title: e.summary ?? "(no title)",
      start: e.start?.dateTime ?? e.start?.date ?? "",
      end: e.end?.dateTime ?? e.end?.date ?? "",
      location: e.location,
      attendees: e.attendees?.map((a) => a.email),
      link: e.htmlLink,
    })
  );
}

export async function createEvent(
  token: string,
  input: {
    title: string;
    startIso: string;
    endIso?: string;
    description?: string;
    attendees?: string[];
  }
): Promise<CalendarEvent> {
  const start = new Date(input.startIso);
  const end = input.endIso
    ? new Date(input.endIso)
    : new Date(start.getTime() + 3600_000);
  const body = {
    summary: input.title,
    description: input.description,
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
    attendees: input.attendees?.map((email) => ({ email })),
  };
  const e = await gfetch(token, `${CAL}/calendars/primary/events`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  return {
    id: e.id,
    title: e.summary,
    start: e.start?.dateTime ?? "",
    end: e.end?.dateTime ?? "",
    link: e.htmlLink,
  };
}

// ── Gmail ───────────────────────────────────────────────────────────────────

export interface EmailSummary {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export async function listEmails(
  token: string,
  query = "in:inbox category:primary",
  count = 8
): Promise<EmailSummary[]> {
  const params = new URLSearchParams({
    q: query,
    maxResults: String(Math.min(count, 15)),
  });
  const list = await gfetch(token, `${GMAIL}/users/me/messages?${params}`);
  const ids: { id: string }[] = list.messages ?? [];
  return Promise.all(
    ids.map(async ({ id }) => {
      const m = await gfetch(
        token,
        `${GMAIL}/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`
      );
      const header = (name: string) =>
        m.payload?.headers?.find(
          (h: { name: string; value: string }) =>
            h.name.toLowerCase() === name.toLowerCase()
        )?.value ?? "";
      return {
        id,
        from: header("From"),
        subject: header("Subject") || "(no subject)",
        date: header("Date"),
        snippet: m.snippet ?? "",
        unread: (m.labelIds ?? []).includes("UNREAD"),
      };
    })
  );
}

export async function sendEmail(
  token: string,
  input: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const mime = [
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "MIME-Version: 1.0",
    "",
    input.body,
  ].join("\r\n");
  const raw = Buffer.from(mime)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const res = await gfetch(token, `${GMAIL}/users/me/messages/send`, {
    method: "POST",
    body: JSON.stringify({ raw }),
  });
  return { id: res.id };
}
