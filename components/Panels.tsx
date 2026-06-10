"use client";

import type { CalendarEvent, EmailSummary } from "@/lib/google";
import type { Note, ResearchResult, PanelKind } from "@/hooks/useJarvis";

function PanelShell({
  title,
  icon,
  children,
  onClose,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="panel animate-fade-up flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-glow/80">
          <span className="mr-2">{icon}</span>
          {title}
        </h2>
        <button
          onClick={onClose}
          className="font-mono text-xs text-slate-500 transition hover:text-glow"
          aria-label="Close panel"
        >
          ✕
        </button>
      </div>
      <div className="custom-scroll flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="px-2 py-6 text-center font-mono text-xs text-slate-500">
      {text}
    </p>
  );
}

function fmtTime(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function CalendarPanel({
  events,
  onClose,
}: {
  events: CalendarEvent[];
  onClose: () => void;
}) {
  return (
    <PanelShell title="Calendar" icon="◈" onClose={onClose}>
      {events.length === 0 ? (
        <Empty text='Say "what’s on my calendar this week?"' />
      ) : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e.id} className="card">
              <p className="text-sm font-medium text-slate-100">{e.title}</p>
              <p className="mt-1 font-mono text-[11px] text-accent/80">
                {fmtTime(e.start)}
              </p>
              {e.location && (
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {e.location}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </PanelShell>
  );
}

export function EmailPanel({
  emails,
  onClose,
}: {
  emails: EmailSummary[];
  onClose: () => void;
}) {
  return (
    <PanelShell title="Inbox" icon="✉" onClose={onClose}>
      {emails.length === 0 ? (
        <Empty text='Say "check my email" or "send a message to…"' />
      ) : (
        <ul className="space-y-2">
          {emails.map((m) => (
            <li key={m.id} className="card">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-xs font-medium text-slate-200">
                  {m.from.replace(/<.*>/, "").trim()}
                </p>
                {m.unread && (
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_6px_#22d3ee]" />
                )}
              </div>
              <p className="mt-0.5 truncate text-sm text-slate-100">
                {m.subject}
              </p>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                {m.snippet}
              </p>
            </li>
          ))}
        </ul>
      )}
    </PanelShell>
  );
}

export function NotesPanel({
  notes,
  onDelete,
  onClose,
}: {
  notes: Note[];
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <PanelShell title="Notes" icon="✎" onClose={onClose}>
      {notes.length === 0 ? (
        <Empty text='Say "take a note…" and it lands here.' />
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="card group">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-slate-100">{n.title}</p>
                <button
                  onClick={() => onDelete(n.id)}
                  className="font-mono text-[10px] text-slate-600 opacity-0 transition group-hover:opacity-100 hover:text-red-400"
                >
                  DEL
                </button>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">
                {n.content}
              </p>
              <p className="mt-2 font-mono text-[10px] text-slate-600">
                {fmtTime(n.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </PanelShell>
  );
}

export function ResearchPanel({
  research,
  onClose,
}: {
  research: ResearchResult | null;
  onClose: () => void;
}) {
  return (
    <PanelShell title="Research" icon="◎" onClose={onClose}>
      {!research ? (
        <Empty text='Say "research…" or "look up…" anything.' />
      ) : (
        <div className="space-y-3">
          <div className="card">
            <p className="font-mono text-[10px] uppercase tracking-widest text-accent/70">
              Query
            </p>
            <p className="mt-1 text-sm text-slate-100">{research.query}</p>
          </div>
          <div className="card">
            <p className="font-mono text-[10px] uppercase tracking-widest text-glow/70">
              Findings
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {research.answer}
            </p>
          </div>
          {research.sources.length > 0 && (
            <ul className="space-y-2">
              {research.sources.map((s, i) => (
                <li key={i} className="card">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    {s.title}
                  </a>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                    {s.snippet}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </PanelShell>
  );
}

export const PANEL_TABS: { kind: PanelKind; label: string; icon: string }[] = [
  { kind: "calendar", label: "Calendar", icon: "◈" },
  { kind: "email", label: "Inbox", icon: "✉" },
  { kind: "notes", label: "Notes", icon: "✎" },
  { kind: "research", label: "Research", icon: "◎" },
];
