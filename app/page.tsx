"use client";

import React, { useMemo, useState } from "react";

type SearchResult = {
  title: string;
  url: string;
  snippet?: string;
};

type SiteResults = {
  domain: string;
  results: SearchResult[];
};

type Analyzed = {
  url: string;
  nameMatches: number;
  numberMatches: number;
};

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json();
}

export default function HomePage() {
  const [partName, setPartName] = useState("");
  const [partNumber, setPartNumber] = useState("");
  const [domainsText, setDomainsText] = useState(
    [
      "www.digikey.com",
      "www.mouser.com",
      "www.arrow.com",
      "www.newark.com",
    ].join("\n")
  );
  const domains = useMemo(
    () =>
      Array.from(
        new Set(
          domainsText
            .split(/\r?\n/)
            .map((d) => d.trim())
            .filter(Boolean)
        )
      ),
    [domainsText]
  );

  const [loading, setLoading] = useState(false);
  const [siteResults, setSiteResults] = useState<SiteResults[]>([]);
  const [counts, setCounts] = useState<Record<string, Analyzed>>({});
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => ({ partName, partNumber }), [partName, partNumber]);

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCounts({});
    setSiteResults([]);
    if (!partName && !partNumber) {
      setError("Enter part name or part number");
      return;
    }
    if (domains.length === 0) {
      setError("Add at least one website domain to search");
      return;
    }
    setLoading(true);
    try {
      const payload = { name: partName, number: partNumber, domains };
      const data = await fetchJSON<SiteResults[]>("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setSiteResults(data);

      // Analyze each result with a simple concurrency limit
      const allUrls = data.flatMap((g) => g.results.map((r) => r.url));
      const queue = [...allUrls];
      const concurrency = 5;
      const running: Promise<void>[] = [];

      async function worker() {
        while (queue.length) {
          const url = queue.shift();
          if (!url) break;
          try {
            const result = await fetchJSON<Analyzed>("/api/analyze", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url, name: partName, number: partNumber }),
            });
            setCounts((prev) => ({ ...prev, [url]: result }));
          } catch {
            // Ignore analysis errors per-URL
          }
        }
      }

      for (let i = 0; i < concurrency; i++) running.push(worker());
      await Promise.all(running);
    } catch (err: any) {
      setError(err?.message ?? "Search failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid">
      <section className="card">
        <form onSubmit={onSearch}>
          <div className="row">
            <div>
              <label className="label">Part name</label>
              <input
                className="input"
                placeholder="e.g. voltage regulator"
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Part number</label>
              <input
                className="input"
                placeholder="e.g. LM7805"
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
              />
            </div>
          </div>
          <hr className="sep" />
          <div>
            <label className="label">Websites to search (one domain per line)</label>
            <textarea
              className="textarea"
              value={domainsText}
              onChange={(e) => setDomainsText(e.target.value)}
              placeholder={"example.com\nsub.domain.com"}
            />
            <div className="small" style={{ marginTop: 8 }}>
              Only the specified domains will be searched using site-specific queries.
            </div>
          </div>
          <hr className="sep" />
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button className="btn" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" /> Searching
                </>
              ) : (
                "Search"
              )}
            </button>
            {loading && (
              <span className="small">Fetching results and scanning pages?</span>
            )}
            {error && <span className="small" style={{ color: "#fca5a5" }}>{error}</span>}
          </div>
        </form>
      </section>

      <section className="card">
        <h3 style={{ marginTop: 0 }}>Results</h3>
        {siteResults.length === 0 && !loading && (
          <div className="small">No results yet. Run a search.</div>
        )}
        <div className="list">
          {siteResults.map((group) => (
            <div key={group.domain} className="site-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{group.domain}</strong>
                <span className="badge">{group.results.length} results</span>
              </div>
              <div className="list" style={{ marginTop: 10 }}>
                {group.results.map((r, idx) => {
                  const analyzed = counts[r.url];
                  const totalMatches =
                    (analyzed?.nameMatches ?? 0) + (analyzed?.numberMatches ?? 0);
                  return (
                    <div className="result" key={r.url + idx}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                        <a href={r.url} target="_blank" rel="noreferrer">
                          {r.title || r.url}
                        </a>
                        <span className="badge">
                          {analyzed ? `${totalMatches} matches` : "scanning?"}
                        </span>
                      </div>
                      {r.snippet && (
                        <div className="small" style={{ marginTop: 6 }}>{r.snippet}</div>
                      )}
                      <div style={{ marginTop: 8, display: "flex", gap: 10, alignItems: "center" }}>
                        <a
                          className="btn secondary"
                          href={`/details?url=${encodeURIComponent(r.url)}&name=${encodeURIComponent(partName)}&number=${encodeURIComponent(partNumber)}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                        >
                          View details
                        </a>
                        <span className="small">
                          Name: {analyzed?.nameMatches ?? 0} ? Number: {analyzed?.numberMatches ?? 0}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
