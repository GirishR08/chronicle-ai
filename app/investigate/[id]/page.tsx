"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle, AlertTriangle, Clock, Activity, Zap, ChevronRight } from "lucide-react";
import Link from "next/link";
import { DEMO_INCIDENTS } from "../../../lib/incidents";
import type { Incident, QueryStep, TimelineEvent, Hypothesis } from "../../../lib/types";

type FeedEntry =
  | { kind: "query_start"; id: string; spl: string; label: string; ts: number }
  | { kind: "query_done"; id: string; result: QueryStep["result"]; durationMs: number }
  | { kind: "finding"; text: string }
  | { kind: "system"; text: string };

const SEV_COLOR: Record<string, string> = {
  critical: "#ef4444",
  high: "#f59e0b",
  medium: "#3b82f6",
  low: "#22c55e",
};

const TYPE_COLOR: Record<string, string> = {
  alert: "#ef4444",
  anomaly: "#f59e0b",
  deploy: "#a78bfa",
  change: "#22d3ee",
  finding: "#3b82f6",
  resolution: "#22c55e",
};

export default function InvestigatePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const incident = DEMO_INCIDENTS.find((i) => i.id === id);

  const [status, setStatus] = useState<"idle" | "running" | "complete">("idle");
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [hypotheses, setHypotheses] = useState<Hypothesis[]>(incident?.hypotheses.map(h => ({ ...h, confidence: 5, status: "investigating" as const })) ?? []);
  const [rootCause, setRootCause] = useState("");
  const [impact, setImpact] = useState("");
  const [activeQueryId, setActiveQueryId] = useState<string | null>(null);
  const [expandedQuery, setExpandedQuery] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!incident) { router.push("/"); return; }
    return () => { eventSourceRef.current?.close(); };
  }, [incident, router]);

  const startInvestigation = () => {
    if (status !== "idle") return;
    setStatus("running");
    setFeed([{ kind: "system", text: `Connecting to Splunk MCP Server · index=prod,k8s · Investigation started` }]);

    const es = new EventSource(`/api/investigate?id=${id}`);
    eventSourceRef.current = es;

    es.onmessage = (e) => {
      const event = JSON.parse(e.data);

      if (event.type === "query_start") {
        setActiveQueryId(event.queryId);
        setFeed((f) => [...f, { kind: "query_start", id: event.queryId, spl: event.spl, label: event.label, ts: Date.now() }]);
        setTimeout(() => feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" }), 50);
      }
      if (event.type === "query_done") {
        setActiveQueryId(null);
        setFeed((f) => f.map((entry) =>
          entry.kind === "query_start" && entry.id === event.queryId
            ? { ...entry }
            : entry
        ).concat([{ kind: "query_done", id: event.queryId, result: event.result, durationMs: event.durationMs }]));
        setTimeout(() => feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" }), 50);
      }
      if (event.type === "finding") {
        setFeed((f) => [...f, { kind: "finding", text: event.text }]);
      }
      if (event.type === "hypothesis_update") {
        setHypotheses(event.hypotheses as Hypothesis[]);
      }
      if (event.type === "timeline_event") {
        setTimeline((t) => {
          const exists = t.find((e) => e.id === event.event.id);
          if (exists) return t;
          return [...t, event.event as TimelineEvent].sort((a, b) => a.relMin - b.relMin);
        });
      }
      if (event.type === "complete") {
        setStatus("complete");
        setRootCause(event.rootCause);
        setImpact(event.impact);
        setFeed((f) => [...f, { kind: "system", text: "Investigation complete. Root cause confirmed." }]);
        es.close();
      }
      if (event.type === "error") {
        setFeed((f) => [...f, { kind: "system", text: `Error: ${event.message}` }]);
        es.close();
      }
    };
    es.onerror = () => es.close();
  };

  if (!incident) return null;

  const sevColor = SEV_COLOR[incident.severity] ?? "#8899bb";
  const doneQueries = feed.filter((f) => f.kind === "query_done").length;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/" className="flex items-center gap-1.5 text-xs flex-shrink-0" style={{ color: "var(--muted)" }}>
            <ArrowLeft size={13} /> Back
          </Link>
          <div className="h-4 w-px" style={{ background: "var(--border)" }} />
          <span className="text-xs font-bold" style={{ color: sevColor }}>{incident.id}</span>
          <span className="text-xs truncate" style={{ color: "var(--text)", fontFamily: "system-ui, sans-serif" }}>{incident.title}</span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {status === "idle" && (
            <button onClick={startInvestigation} className="btn-primary flex items-center gap-1.5 px-3 py-1.5 text-xs" style={{ fontFamily: "system-ui, sans-serif" }}>
              <Zap size={12} /> Start Investigation
            </button>
          )}
          {status === "running" && (
            <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--accent2)", fontFamily: "system-ui, sans-serif" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400 pulse-dot" />
              Investigating · {doneQueries}/{incident.queries.length} queries
            </span>
          )}
          {status === "complete" && (
            <Link href={`/report/${id}`}
              className="btn-primary flex items-center gap-1.5 px-3 py-1.5 text-xs"
              style={{ fontFamily: "system-ui, sans-serif", background: "#22c55e" }}>
              <CheckCircle size={12} /> View Post-Mortem
            </Link>
          )}
        </div>
      </div>

      {/* Alert banner */}
      <div className="px-4 py-2 text-xs font-mono flex-shrink-0" style={{ background: `${sevColor}10`, borderBottom: `1px solid ${sevColor}28`, color: sevColor }}>
        {incident.alertText.split("\n")[0]}
      </div>

      {/* Main split layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0" style={{ maxHeight: "calc(100vh - 96px)" }}>

        {/* LEFT — Investigation Feed */}
        <div className="flex flex-col border-r" style={{ borderColor: "var(--border)" }}>
          <div className="px-4 py-2.5 flex items-center justify-between flex-shrink-0" style={{ borderBottom: "1px solid var(--border)", background: "var(--surface2)" }}>
            <span className="text-xs font-bold tracking-widest" style={{ color: "var(--dim)" }}>INVESTIGATION FEED</span>
            {activeQueryId && <span className="text-xs flex items-center gap-1.5" style={{ color: "var(--accent2)" }}><div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />Running query...</span>}
          </div>

          {status === "idle" ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                <Activity size={22} style={{ color: "var(--muted)" }} />
              </div>
              <div style={{ fontFamily: "system-ui, sans-serif" }}>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>Ready to investigate</p>
                <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>Chronicle will run {incident.queries.length} SPL queries via Splunk MCP Server</p>
              </div>
              <button onClick={startInvestigation} className="btn-primary flex items-center gap-2 px-5 py-2.5 text-sm" style={{ fontFamily: "system-ui, sans-serif" }}>
                <Zap size={14} /> Start Investigation
              </button>
            </div>
          ) : (
            <div ref={feedRef} className="flex-1 overflow-y-auto p-3 space-y-1.5 font-mono text-xs">
              {feed.map((entry, i) => {
                if (entry.kind === "system") return (
                  <div key={i} className="flex items-center gap-2 py-1 fade-in" style={{ color: "var(--dim)" }}>
                    <span>◆</span><span>{entry.text}</span>
                  </div>
                );
                if (entry.kind === "finding") return (
                  <div key={i} className="rounded-lg p-2.5 fade-in" style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.18)" }}>
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={11} style={{ color: "#60a5fa", flexShrink: 0, marginTop: 1 }} />
                      <span style={{ color: "#93c5fd", lineHeight: 1.5 }}>{entry.text}</span>
                    </div>
                  </div>
                );
                if (entry.kind === "query_start") {
                  const isDone = feed.some((f) => f.kind === "query_done" && f.id === entry.id);
                  const doneEntry = feed.find((f) => f.kind === "query_done" && f.id === entry.id) as Extract<FeedEntry, { kind: "query_done" }> | undefined;
                  const isExpanded = expandedQuery === entry.id;
                  return (
                    <div key={i} className="rounded-lg fade-in overflow-hidden" style={{ border: "1px solid var(--border2)", background: "var(--surface2)" }}>
                      <button
                        onClick={() => setExpandedQuery(isExpanded ? null : entry.id)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left"
                        style={{ background: "transparent" }}
                      >
                        {isDone
                          ? <CheckCircle size={11} style={{ color: "#22c55e", flexShrink: 0 }} />
                          : <div className="w-2.5 h-2.5 rounded-full border-2 border-blue-400 border-t-transparent animate-spin flex-shrink-0" />
                        }
                        <span className="flex-1 truncate" style={{ color: "var(--text)" }}>{entry.label}</span>
                        {doneEntry && <span style={{ color: "var(--dim)" }}>{doneEntry.durationMs}ms</span>}
                        <ChevronRight size={11} style={{ color: "var(--dim)", transform: isExpanded ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
                      </button>
                      {isExpanded && (
                        <div className="px-3 pb-3 space-y-2 fade-in">
                          <pre className="text-xs overflow-x-auto" style={{ color: "var(--accent2)", lineHeight: 1.5 }}>{entry.spl}</pre>
                          {doneEntry?.result && (
                            <div className="rounded p-2.5 space-y-2" style={{ background: "var(--surface3)", border: "1px solid var(--border)" }}>
                              <div className="flex items-center gap-2">
                                <span className={`badge ${doneEntry.result.anomaly ? "badge-orange" : "badge-green"}`}>
                                  {doneEntry.result.anomaly ? "ANOMALY" : "NORMAL"}
                                </span>
                                <span className={`badge ${doneEntry.result.relevance === "high" ? "badge-red" : doneEntry.result.relevance === "medium" ? "badge-blue" : "badge-cyan"}`}>
                                  {doneEntry.result.relevance?.toUpperCase()} RELEVANCE
                                </span>
                              </div>
                              <p style={{ color: "#e2e8f0", lineHeight: 1.5, fontFamily: "system-ui, sans-serif", fontSize: "11px" }}>{doneEntry.result.summary}</p>
                              {doneEntry.result.rows && (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
                                    <thead>
                                      <tr>
                                        {Object.keys(doneEntry.result.rows[0]).map((k) => (
                                          <th key={k} className="text-left pb-1 pr-4" style={{ color: "var(--dim)", fontWeight: 600 }}>{k}</th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {doneEntry.result.rows.map((row, ri) => (
                                        <tr key={ri}>
                                          {Object.values(row).map((v, vi) => (
                                            <td key={vi} className="pb-0.5 pr-4" style={{ color: "var(--text)" }}>{v}</td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }
                return null;
              })}
              {status === "running" && activeQueryId && (
                <div className="text-xs flex items-center gap-1.5 py-1 fade-in" style={{ color: "var(--dim)" }}>
                  <span className="cursor-blink">▋</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT — Timeline + Hypotheses */}
        <div className="flex flex-col overflow-hidden">
          {/* Timeline */}
          <div className="flex flex-col" style={{ borderBottom: "1px solid var(--border)", flex: timeline.length > 0 ? "1 1 0" : "0 0 auto", minHeight: 0 }}>
            <div className="px-4 py-2.5 flex-shrink-0" style={{ borderBottom: "1px solid var(--border)", background: "var(--surface2)" }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: "var(--dim)" }}>INCIDENT TIMELINE</span>
            </div>
            {timeline.length === 0 ? (
              <div className="px-4 py-6 text-xs text-center" style={{ color: "var(--dim)", fontFamily: "system-ui, sans-serif" }}>
                Timeline builds as events are discovered
              </div>
            ) : (
              <div className="overflow-y-auto flex-1 px-4 py-3 space-y-0">
                {timeline.map((ev, i) => {
                  const color = TYPE_COLOR[ev.type] ?? "#8899bb";
                  const isLast = ev.type === "finding" && ev.label.includes("here");
                  return (
                    <div key={ev.id} className="flex gap-3 relative fade-in">
                      <div className="flex flex-col items-center flex-shrink-0">
                        <div className="w-2.5 h-2.5 rounded-full mt-0.5 flex-shrink-0" style={{ background: isLast ? "#3b82f6" : color, boxShadow: isLast ? `0 0 8px #3b82f6` : "none" }} />
                        {i < timeline.length - 1 && <div className="w-px flex-1 mt-1" style={{ background: "var(--border)", minHeight: "24px" }} />}
                      </div>
                      <div className="pb-4 min-w-0 flex-1">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-xs font-bold flex-shrink-0" style={{ color: "var(--dim)" }}>{ev.ts}</span>
                          <span className="text-xs font-semibold" style={{ color: isLast ? "#60a5fa" : "var(--text)", fontFamily: "system-ui, sans-serif" }}>{ev.label}</span>
                          {ev.relMin <= 0 && ev.relMin > -60 && !isLast && (
                            <span className="text-xs" style={{ color: "var(--dim)" }}>T{ev.relMin}m</span>
                          )}
                        </div>
                        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "var(--muted)", fontFamily: "system-ui, sans-serif" }}>{ev.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hypotheses */}
          <div className="flex flex-col flex-shrink-0" style={{ minHeight: 0 }}>
            <div className="px-4 py-2.5" style={{ borderBottom: "1px solid var(--border)", background: "var(--surface2)" }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: "var(--dim)" }}>ROOT CAUSE HYPOTHESES</span>
            </div>
            <div className="px-4 py-3 space-y-3 overflow-y-auto" style={{ maxHeight: "220px" }}>
              {hypotheses.map((h) => (
                <div key={h.id} className="space-y-1.5 fade-in">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium truncate" style={{ color: h.status === "ruled_out" ? "var(--dim)" : "var(--text)", fontFamily: "system-ui, sans-serif", textDecoration: h.status === "ruled_out" ? "line-through" : "none" }}>
                      {h.title}
                    </span>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {h.status === "confirmed" && <span className="badge badge-green">CONFIRMED</span>}
                      {h.status === "ruled_out" && <span className="badge" style={{ background: "rgba(107,127,168,0.1)", color: "var(--dim)", border: "1px solid var(--border)" }}>RULED OUT</span>}
                      <span className="text-xs font-bold" style={{ color: h.confidence > 70 ? "#ef4444" : h.confidence > 40 ? "#f59e0b" : "var(--dim)", minWidth: "32px", textAlign: "right" }}>{h.confidence}%</span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border2)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${h.confidence}%`,
                        background: h.status === "confirmed"
                          ? "linear-gradient(90deg, #22c55e, #4ade80)"
                          : h.status === "ruled_out"
                          ? "var(--dim)"
                          : `linear-gradient(90deg, #3b82f6, #60a5fa)`
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Root cause summary (after complete) */}
          {status === "complete" && rootCause && (
            <div className="px-4 py-4 space-y-3 fade-in" style={{ borderTop: "1px solid var(--border)", background: "rgba(34,197,94,0.04)" }}>
              <div className="flex items-center gap-2">
                <CheckCircle size={14} style={{ color: "#22c55e" }} />
                <span className="text-xs font-bold tracking-widest" style={{ color: "#22c55e" }}>ROOT CAUSE CONFIRMED</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text)", fontFamily: "system-ui, sans-serif" }}>{rootCause}</p>
              <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.18)" }}>
                <AlertTriangle size={11} style={{ color: "#ef4444", flexShrink: 0, marginTop: 1 }} />
                <p className="text-xs leading-relaxed" style={{ color: "#fca5a5", fontFamily: "system-ui, sans-serif" }}>{impact}</p>
              </div>
              <Link href={`/report/${id}`}
                className="btn-primary w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
                style={{ fontFamily: "system-ui, sans-serif", background: "#22c55e" }}>
                <Clock size={14} /> Generate Post-Mortem
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
