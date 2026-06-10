"use client";

import { SessionProvider } from "next-auth/react";
import { ConversationProvider } from "@elevenlabs/react";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ConversationProvider>{children}</ConversationProvider>
    </SessionProvider>
  );
}
