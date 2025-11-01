import { NextRequest } from "next/server";
import * as cheerio from "cheerio";

function decodeDuckLink(href: string): string {
  try {
    const url = new URL(href);
    const redir = url.searchParams.get("uddg");
    if (redir) return decodeURIComponent(redir);
    return href;
  } catch {
    return href;
  }
}

function buildQuery(domain: string, name?: string, number?: string) {
  const parts: string[] = [];
  if (name && name.trim()) parts.push(`"${name.trim()}"`);
  if (number && number.trim()) parts.push(`"${number.trim()}"`);
  const core = parts.length ? parts.join(" OR ") : "";
  const q = [`site:${domain}`, core].filter(Boolean).join(" ");
  return q;
}

export async function POST(req: NextRequest) {
  const { name, number, domains, limit } = (await req.json()) as {
    name?: string;
    number?: string;
    domains: string[];
    limit?: number;
  };

  if (!Array.isArray(domains) || domains.length === 0) {
    return new Response(JSON.stringify({ error: "domains required" }), { status: 400 });
  }

  const perSiteLimit = Math.min(Math.max(limit ?? 10, 1), 20);

  async function searchDomain(domain: string) {
    const query = buildQuery(domain, name, number);
    const url = `https://duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=us-en&ia=web`; // HTML version is easier to parse
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Search failed for ${domain}`);
    const html = await res.text();
    const $ = cheerio.load(html);

    const results = $("a.result__a")
      .toArray()
      .slice(0, perSiteLimit)
      .map((el) => {
        const a = $(el);
        const href = a.attr("href") || "";
        const title = a.text().trim();
        const url = decodeDuckLink(href);
        const snippet = a.parent().find(".result__snippet").text().trim() || undefined;
        return { title, url, snippet };
      })
      .filter((r) => r.url.startsWith("http"));

    return { domain, results };
  }

  const tasks = domains.map((d) => searchDomain(d));
  const groups = await Promise.allSettled(tasks);
  const success = groups
    .filter((g): g is PromiseFulfilledResult<any> => g.status === "fulfilled")
    .map((g) => g.value);

  return Response.json(success);
}
