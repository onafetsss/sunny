"use client";

import { useEffect, useRef } from "react";
import type { TranscriptLine } from "@/hooks/useJarvis";

export default function Transcript({
  lines,
  assistantName,
}: {
  lines: TranscriptLine[];
  assistantName: string;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lines]);

  if (lines.length === 0) return null;

  return (
    <div className="custom-scroll pointer-events-auto max-h-44 w-full max-w-xl overflow-y-auto px-2">
      <div className="flex flex-col gap-1.5">
        {lines.slice(-8).map((l) => (
          <p
            key={l.id}
            className={`animate-fade-up text-sm leading-relaxed ${
              l.role === "ai" ? "text-slate-200" : "text-right text-accent/90"
            }`}
          >
            <span className="mr-2 font-mono text-[10px] uppercase tracking-widest text-slate-600">
              {l.role === "ai" ? assistantName : "you"}
            </span>
            {l.text}
          </p>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
}
