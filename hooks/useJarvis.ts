"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useConversation } from "@elevenlabs/react";
import type { CalendarEvent, EmailSummary } from "@/lib/google";
import type { ResearchSource } from "@/app/api/research/route";

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface ResearchResult {
  query: string;
  answer: string;
  sources: ResearchSource[];
}

export interface TranscriptLine {
  id: number;
  role: "user" | "ai";
  text: string;
}

export type PanelKind = "calendar" | "email" | "notes" | "research";

const NOTES_KEY = "aura.notes.v1";

let lineId = 0;

export function useJarvis(userName: string) {
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [research, setResearch] = useState<ResearchResult | null>(null);
  const [activePanel, setActivePanel] = useState<PanelKind | null>(null);
  const [toolActivity, setToolActivity] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Notes live in localStorage so they survive reloads without a database.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      if (raw) setNotes(JSON.parse(raw));
    } catch {}
  }, []);

  const persistNotes = useCallback((next: Note[]) => {
    setNotes(next);
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const notesRef = useRef(notes);
  notesRef.current = notes;

  const flash = useCallback((panel: PanelKind, activity: string) => {
    setActivePanel(panel);
    setToolActivity(activity);
  }, []);

  const conversation = useConversation({
    onMessage: ({ message, source }) => {
      setTranscript((prev) => [
        ...prev.slice(-30),
        { id: lineId++, role: source, text: message },
      ]);
    },
    onError: (message) => setError(message),
    onDisconnect: () => setToolActivity(null),
  });

  const clientTools = {
    get_calendar_events: async ({ range_days }: { range_days?: number }) => {
      flash("calendar", "Reading calendar…");
      const res = await fetch(`/api/calendar?days=${range_days ?? 7}`);
      const data = await res.json();
      setToolActivity(null);
      if (!res.ok) return `Error: ${data.error}`;
      setEvents(data.events);
      if (data.events.length === 0) return "The calendar is empty for that period.";
      return JSON.stringify(data.events.map((e: CalendarEvent) => ({
        title: e.title, start: e.start, end: e.end, location: e.location,
      })));
    },

    create_calendar_event: async (params: {
      title: string;
      start_iso: string;
      end_iso?: string;
      description?: string;
      attendees_csv?: string;
    }) => {
      flash("calendar", "Creating event…");
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: params.title,
          startIso: params.start_iso,
          endIso: params.end_iso,
          description: params.description,
          attendees: params.attendees_csv
            ?.split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      setToolActivity(null);
      if (!res.ok) return `Error: ${data.error}`;
      // refresh panel
      fetch("/api/calendar?days=7")
        .then((r) => r.json())
        .then((d) => d.events && setEvents(d.events))
        .catch(() => {});
      return `Event "${data.event.title}" created for ${data.event.start}.`;
    },

    get_emails: async ({ query, count }: { query?: string; count?: number }) => {
      flash("email", "Checking inbox…");
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (count) params.set("count", String(count));
      const res = await fetch(`/api/email?${params}`);
      const data = await res.json();
      setToolActivity(null);
      if (!res.ok) return `Error: ${data.error}`;
      setEmails(data.emails);
      if (data.emails.length === 0) return "No matching emails found.";
      return JSON.stringify(data.emails.map((e: EmailSummary) => ({
        from: e.from, subject: e.subject, date: e.date, preview: e.snippet, unread: e.unread,
      })));
    },

    send_email: async (params: { to: string; subject: string; body: string }) => {
      flash("email", `Sending email to ${params.to}…`);
      const res = await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      setToolActivity(null);
      if (!res.ok) return `Error: ${data.error}`;
      return `Email sent to ${params.to}.`;
    },

    save_note: async ({ title, content }: { title?: string; content: string }) => {
      flash("notes", "Saving note…");
      const note: Note = {
        id: crypto.randomUUID(),
        title: title || content.slice(0, 40),
        content,
        createdAt: new Date().toISOString(),
      };
      persistNotes([note, ...notesRef.current]);
      setToolActivity(null);
      return `Note saved: "${note.title}".`;
    },

    list_notes: async () => {
      flash("notes", "Reading notes…");
      setToolActivity(null);
      const current = notesRef.current;
      if (current.length === 0) return "There are no saved notes yet.";
      return JSON.stringify(
        current.slice(0, 20).map((n) => ({
          title: n.title, content: n.content, created: n.createdAt,
        }))
      );
    },

    web_research: async ({ query }: { query: string }) => {
      flash("research", `Researching: ${query}`);
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      setToolActivity(null);
      if (!res.ok) return `Error: ${data.error}`;
      setResearch({ query, answer: data.answer, sources: data.sources });
      const sourceList = data.sources
        .map((s: ResearchSource) => `- ${s.title}: ${s.snippet}`)
        .join("\n");
      return `Answer: ${data.answer}\n\nSources:\n${sourceList}`;
    },
  };

  const connect = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/signed-url");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      conversation.startSession({
        signedUrl: data.signedUrl,
        connectionType: "websocket",
        clientTools,
        dynamicVariables: {
          user_name: userName,
          current_datetime: new Date().toString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation, userName]);

  const disconnect = useCallback(() => {
    conversation.endSession();
    setToolActivity(null);
  }, [conversation]);

  const deleteNote = useCallback(
    (id: string) => persistNotes(notesRef.current.filter((n) => n.id !== id)),
    [persistNotes]
  );

  return {
    conversation,
    connect,
    disconnect,
    transcript,
    events,
    emails,
    notes,
    deleteNote,
    research,
    activePanel,
    setActivePanel,
    toolActivity,
    error,
    setError,
  };
}
