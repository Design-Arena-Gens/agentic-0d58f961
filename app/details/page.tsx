"use client";

import React, { useEffect, useState } from "react";

type Details = {
  url: string;
  nameMatches: number;
  numberMatches: number;
  snippets?: string[];
};

export default function DetailsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const url = typeof searchParams.url === "string" ? searchParams.url : "";
  const name = typeof searchParams.name === "string" ? searchParams.name : "";
  const number = typeof searchParams.number === "string" ? searchParams.number : "";

  const [data, setData] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, name, number }),
        });
        if (!res.ok) throw new Error(await res.text());
        const json = (await res.json()) as Details;
        if (!cancelled) setData(json);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? "Failed to load details");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (url) run();
    return () => { cancelled = true; };
  }, [url, name, number]);

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Details</h3>
      <div className="kv">
        <div>URL</div>
        <div>
          <a href={url} target="_blank" rel="noreferrer">{url}</a>
        </div>
        <div>Part name</div>
        <div>{name || <span className="small">(none)</span>}</div>
        <div>Part number</div>
        <div>{number || <span className="small">(none)</span>}</div>
      </div>
      <hr className="sep" />
      {loading && <div><span className="spinner" /> Loading page and scanning?</div>}
      {error && <div className="small" style={{ color: "#fca5a5" }}>{error}</div>}
      {data && (
        <div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span className="badge">Name matches: {data.nameMatches}</span>
            <span className="badge">Number matches: {data.numberMatches}</span>
            <span className="badge">Total: {data.nameMatches + data.numberMatches}</span>
          </div>
          <hr className="sep" />
          <div>
            <div className="small" style={{ marginBottom: 6 }}>Matched snippets</div>
            {data.snippets && data.snippets.length > 0 ? (
              <ul>
                {data.snippets.map((s, i) => (
                  <li key={i} className="small">{s}</li>
                ))}
              </ul>
            ) : (
              <div className="small">No obvious matches found on the page.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
