"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Shield, Cpu, ArrowRight, Zap, Clock, GitBranch, Activity } from "lucide-react";

const SCENARIOS = [
  {
    id: "INC-4291",
    icon: Activity,
    iconColor: "#ef4444",
    badge: "P0 CRITICAL",
    badgeClass: "badge-red",
    title: "Checkout API — P99 Latency Spike",
    detail: "2,412ms p99 · 847 failed checkouts · $127K GMV at risk",
    hint: "index=prod sourcetype=access_combined service=checkout-api",
  },
  {
    id: "INC-3817",
    icon: Shield,
    iconColor: "#f59e0b",
    badge: "P1 HIGH",
    badgeClass: "badge-orange",
    title: "Anomalous Auth Patterns",
    detail: "12,400 login attempts/min · 847 IPs · 31 accounts at risk",
    hint: "index=prod sourcetype=auth_events status=failure",
  },
  {
    id: "INC-5023",
    icon: Cpu,
    iconColor: "#a78bfa",
    badge: "P0 CRITICAL",
    badgeClass: "badge-purple",
    title: "recommendation-svc OOM Cascade",
    detail: "4/6 pods OOMKilled · Memory leak · Restart loop",
    hint: "index=k8s sourcetype=kube_events reason=OOMKilled",
  },
];

export default function Home() {
  const router = useRouter();
  const [alertText, setAlertText] = useState("");
  const [loading, setLoading] = useState(false);

  const startDemo = (id: string) => {
    router.push(`/investigate/${id}`);
  };

  const startCustom = async () => {
    if (!alertText.trim() || loading) return;
    setLoading(true);
    const res = await fetch("/api/investigate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alertText }),
    });
    const { id } = await res.json();
    router.push(`/investigate/${id}`);
  };

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--accent)" }}>
            <Zap size={14} color="#fff" />
          </div>
          <span className="font-bold text-sm tracking-wide" style={{ color: "var(--text)" }}>Chronicle AI</span>
          <span className="badge badge-blue">Splunk-Powered</span>
        </div>
        <div className="flex items-center gap-4 text-xs" style={{ color: "var(--muted)" }}>
          <span className="hidden sm:flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 pulse-dot" />
            Splunk MCP Server connected
          </span>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-16 space-y-16">
        {/* Hero */}
        <div className="text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs" style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", color: "var(--accent2)" }}>
            <Activity size={11} />
            Autonomous Incident Commander · Built for Splunk Agentic Ops
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold leading-tight" style={{ color: "var(--text)" }}>
            Root cause in{" "}
            <span style={{ color: "var(--accent)" }}>minutes</span>,
            <br />not hours.
          </h1>
          <p className="text-base max-w-xl mx-auto" style={{ color: "var(--muted)", fontFamily: "system-ui, sans-serif" }}>
            Chronicle AI uses the Splunk MCP Server to autonomously run SPL queries, surface root causes with confidence scoring, and generate publish-ready post-mortems — the moment an alert fires.
          </p>
        </div>

        {/* How it works */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: AlertTriangle, color: "#ef4444", step: "01", title: "Alert fires", desc: "Paste any PagerDuty / Splunk alert, or pick a live demo scenario below." },
            { icon: Activity, color: "#3b82f6", step: "02", title: "Agent investigates", desc: "Chronicle autonomously runs 8-10 SPL queries via Splunk MCP, forming and testing hypotheses in real-time." },
            { icon: GitBranch, color: "#22c55e", step: "03", title: "Post-mortem ready", desc: "Root cause confirmed with evidence. One click generates a blameless post-mortem ready to publish." },
          ].map(({ icon: Icon, color, step, title, desc }) => (
            <div key={step} className="card p-5 space-y-3" style={{ fontFamily: "system-ui, sans-serif" }}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${color}18`, border: `1px solid ${color}33` }}>
                  <Icon size={15} color={color} />
                </div>
                <span className="text-xs font-bold" style={{ color: "var(--dim)" }}>{step}</span>
              </div>
              <div className="font-semibold text-sm" style={{ color: "var(--text)" }}>{title}</div>
              <div className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>{desc}</div>
            </div>
          ))}
        </div>

        {/* Demo Scenarios */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold tracking-widest" style={{ color: "var(--dim)" }}>LIVE DEMO SCENARIOS</span>
            <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
          </div>
          <div className="grid grid-cols-1 gap-3">
            {SCENARIOS.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  onClick={() => startDemo(s.id)}
                  className="card w-full text-left p-4 transition-all hover:border-blue-500/50 group"
                  style={{ cursor: "pointer" }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${s.iconColor}14`, border: `1px solid ${s.iconColor}28` }}>
                        <Icon size={16} color={s.iconColor} />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`badge ${s.badgeClass}`}>{s.badge}</span>
                          <span className="text-sm font-semibold" style={{ color: "var(--text)", fontFamily: "system-ui, sans-serif" }}>{s.title}</span>
                        </div>
                        <div className="text-xs" style={{ color: "var(--muted)", fontFamily: "system-ui, sans-serif" }}>{s.detail}</div>
                        <div className="text-xs mt-1" style={{ color: "var(--dim)" }}>{s.hint}</div>
                      </div>
                    </div>
                    <ArrowRight size={16} style={{ color: "var(--dim)", flexShrink: 0 }} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom alert input */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold tracking-widest" style={{ color: "var(--dim)" }}>OR PASTE YOUR ALERT</span>
            <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
          </div>
          <div className="card p-4 space-y-3">
            <textarea
              value={alertText}
              onChange={(e) => setAlertText(e.target.value)}
              placeholder={`CRITICAL: checkout-api p99 latency = 2,412ms (threshold: 500ms)\nService: checkout-api | Region: us-east-1 | Env: prod\nStarted: 2026-06-10 02:47:33 UTC`}
              rows={4}
              className="w-full text-xs outline-none resize-none bg-transparent"
              style={{ color: "var(--text)", fontFamily: "inherit", lineHeight: "1.6" }}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: "var(--dim)", fontFamily: "system-ui, sans-serif" }}>
                Chronicle will match your alert to the best investigation scenario
              </span>
              <button
                onClick={startCustom}
                disabled={!alertText.trim() || loading}
                className="btn-primary flex items-center gap-2 px-4 py-2 text-xs"
                style={{ fontFamily: "system-ui, sans-serif" }}
              >
                {loading ? (
                  <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Routing...</>
                ) : (
                  <><Zap size={13} /> Investigate</>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-4 text-center">
          {[
            { icon: Clock, val: "< 4 min", label: "Avg. time to root cause" },
            { icon: Activity, val: "8–10", label: "SPL queries per investigation" },
            { icon: GitBranch, val: "1-click", label: "Post-mortem generation" },
          ].map(({ icon: Icon, val, label }) => (
            <div key={label} className="space-y-1">
              <div className="text-lg font-bold" style={{ color: "var(--accent)" }}>{val}</div>
              <div className="text-xs" style={{ color: "var(--muted)", fontFamily: "system-ui, sans-serif" }}>{label}</div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
