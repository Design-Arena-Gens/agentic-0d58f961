import { NextRequest } from "next/server";
import * as cheerio from "cheerio";

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const matches = haystack.match(pattern);
  return matches ? matches.length : 0;
}

export async function POST(req: NextRequest) {
  const { url, name, number } = (await req.json()) as {
    url: string;
    name?: string;
    number?: string;
  };

  if (!url) return new Response(JSON.stringify({ error: "url required" }), { status: 400 });

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      cache: "no-store",
    });
    const html = await res.text();
    const $ = cheerio.load(html);
    const text = $("body").text();

    const nameMatches = name ? countOccurrences(text, name) : 0;
    const numberMatches = number ? countOccurrences(text, number) : 0;

    // Build a few snippets containing matches
    const lines = text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const needles = [name, number].filter(Boolean) as string[];

    const snippets: string[] = [];
    if (needles.length) {
      for (const line of lines) {
        const lower = line.toLowerCase();
        if (needles.some((n) => lower.includes(n.toLowerCase()))) {
          snippets.push(line.slice(0, 240));
          if (snippets.length >= 8) break;
        }
      }
    }

    return Response.json({ url, nameMatches, numberMatches, snippets });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || "analyze failed" }), { status: 500 });
  }
}
