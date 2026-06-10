"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { useJarvis } from "@/hooks/useJarvis";
import Orb, { type OrbState } from "@/components/Orb";
import Transcript from "@/components/Transcript";
import {
  CalendarPanel,
  EmailPanel,
  NotesPanel,
  ResearchPanel,
  PANEL_TABS,
} from "@/components/Panels";

const NAME = process.env.NEXT_PUBLIC_ASSISTANT_NAME ?? "SUNNY";

export default function Home() {
  const { data: session, status: authStatus } = useSession();
  const userName = session?.user?.name?.split(" ")[0] ?? "there";
  const jarvis = useJarvis(userName);
  const { conversation } = jarvis;

  const connected = conversation.status === "connected";
  const connecting = conversation.status === "connecting";

  const orbState: OrbState = !connected
    ? connecting
      ? "connecting"
      : "idle"
    : conversation.isSpeaking
      ? "speaking"
      : "listening";

  const getLevel = () =>
    conversation.isSpeaking
      ? conversation.getOutputVolume()
      : conversation.getInputVolume();

  const statusLabel = !session
    ? "awaiting sign-in"
    : connecting
      ? "establishing link…"
      : !connected
        ? "standby"
        : conversation.isSpeaking
          ? "speaking"
          : "listening";

  return (
    <main className="relative flex h-dvh w-screen items-stretch justify-center overflow-hidden">
      <div className="backdrop" />
      <div className="scanline animate-scan" />

      {/* top bar */}
      <header className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className={`h-2 w-2 rounded-full transition-colors ${
              connected
                ? "bg-glow shadow-[0_0_10px_#fbbf24]"
                : "bg-slate-600"
            }`}
          />
          <h1 className="font-mono text-sm uppercase tracking-[0.4em] text-slate-300">
            {NAME}
          </h1>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-slate-600 sm:inline">
            / {statusLabel}
          </span>
        </div>

        {authStatus !== "loading" &&
          (session ? (
            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">
                {session.user?.email}
              </span>
              <button
                onClick={() => signOut()}
                className="font-mono text-[11px] uppercase tracking-widest text-slate-500 transition hover:text-glow"
              >
                Sign out
              </button>
            </div>
          ) : null)}
      </header>

      {/* center stage */}
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center justify-center gap-2 px-4">
        <Orb state={orbState} getLevel={getLevel} size={460} />

        {/* tool activity readout */}
        <div className="h-5">
          {jarvis.toolActivity && (
            <p className="animate-fade-up font-mono text-xs uppercase tracking-[0.25em] text-accent/80">
              ▸ {jarvis.toolActivity}
            </p>
          )}
        </div>

        <Transcript lines={jarvis.transcript} assistantName={NAME} />

        {/* primary control */}
        <div className="mt-4 flex flex-col items-center gap-3">
          {!session ? (
            <>
              <button
                onClick={() => signIn("google")}
                className="hud-button"
              >
                Sign in with Google
              </button>
              <p className="max-w-xs text-center font-mono text-[11px] leading-relaxed text-slate-500">
                Connect your Google account so {NAME} can manage your calendar
                and email.
              </p>
            </>
          ) : !connected ? (
            <button
              onClick={jarvis.connect}
              disabled={connecting}
              className="hud-button disabled:opacity-50"
            >
              {connecting ? "Connecting…" : `◉ Wake ${NAME}`}
            </button>
          ) : (
            <button
              onClick={jarvis.disconnect}
              className="hud-button border-red-400/20 text-red-300/80 hover:border-red-400/40 hover:shadow-[0_0_24px_rgba(248,113,113,0.2)]"
            >
              ■ End session
            </button>
          )}

          {jarvis.error && (
            <p className="max-w-md text-center font-mono text-[11px] leading-relaxed text-red-400/90">
              {jarvis.error}
            </p>
          )}
        </div>
      </div>

      {/* right dock: panel tabs */}
      <nav className="absolute right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
        {PANEL_TABS.map((t) => (
          <button
            key={t.kind}
            onClick={() =>
              jarvis.setActivePanel(
                jarvis.activePanel === t.kind ? null : t.kind
              )
            }
            title={t.label}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border backdrop-blur-xl transition ${
              jarvis.activePanel === t.kind
                ? "border-glow/40 bg-panel text-glow shadow-[0_0_18px_rgba(251,191,36,0.3)]"
                : "border-line bg-panel text-slate-500 hover:text-slate-300"
            }`}
          >
            {t.icon}
          </button>
        ))}
      </nav>

      {/* sliding panel */}
      {jarvis.activePanel && (
        <aside className="absolute bottom-6 right-16 top-16 z-20 w-[340px] max-w-[85vw]">
          {jarvis.activePanel === "calendar" && (
            <CalendarPanel
              events={jarvis.events}
              onClose={() => jarvis.setActivePanel(null)}
            />
          )}
          {jarvis.activePanel === "email" && (
            <EmailPanel
              emails={jarvis.emails}
              onClose={() => jarvis.setActivePanel(null)}
            />
          )}
          {jarvis.activePanel === "notes" && (
            <NotesPanel
              notes={jarvis.notes}
              onDelete={jarvis.deleteNote}
              onClose={() => jarvis.setActivePanel(null)}
            />
          )}
          {jarvis.activePanel === "research" && (
            <ResearchPanel
              research={jarvis.research}
              onClose={() => jarvis.setActivePanel(null)}
            />
          )}
        </aside>
      )}

      {/* footer hint */}
      <footer className="absolute bottom-4 left-0 right-0 z-10 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-slate-700">
          {connected
            ? "just speak — interrupt any time"
            : `“what’s on my calendar” · “send an email” · “take a note” · “research…”`}
        </p>
      </footer>
    </main>
  );
}
