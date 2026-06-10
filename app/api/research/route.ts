import { NextRequest, NextResponse } from "next/server";

export interface ResearchSource {
  title: string;
  url: string;
  snippet: string;
}

// Web research: Tavily when a key is configured (better answers),
// DuckDuckGo instant answers as a zero-config fallback.
export async function POST(req: NextRequest) {
  const { query } = await req.json();
  if (!query || typeof query !== "string") {
    return NextResponse.json({ error: "query is required" }, { status: 400 });
  }

  try {
    if (process.env.TAVILY_API_KEY) {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query,
          max_results: 5,
          include_answer: true,
        }),
      });
      if (!res.ok) throw new Error(`Tavily ${res.status}`);
      const data = await res.json();
      const sources: ResearchSource[] = (data.results ?? []).map(
        (r: { title: string; url: string; content: string }) => ({
          title: r.title,
          url: r.url,
          snippet: r.content?.slice(0, 280) ?? "",
        })
      );
      return NextResponse.json({
        answer: data.answer ?? sources[0]?.snippet ?? "No results found.",
        sources,
      });
    }

    // Fallback: DuckDuckGo instant answer API (no key required)
    const ddg = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`
    );
    const data = await ddg.json();
    const sources: ResearchSource[] = (data.RelatedTopics ?? [])
      .filter((t: { FirstURL?: string }) => t.FirstURL)
      .slice(0, 5)
      .map((t: { Text: string; FirstURL: string }) => ({
        title: t.Text?.split(" - ")[0] ?? t.FirstURL,
        url: t.FirstURL,
        snippet: t.Text ?? "",
      }));
    const answer =
      data.AbstractText ||
      data.Answer ||
      sources[0]?.snippet ||
      "I couldn't find a direct answer — try rephrasing the question.";
    if (data.AbstractURL) {
      sources.unshift({
        title: data.Heading || query,
        url: data.AbstractURL,
        snippet: data.AbstractText ?? "",
      });
    }
    return NextResponse.json({ answer, sources });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Research failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
