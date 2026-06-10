import { NextRequest, NextResponse } from "next/server";
import { DEMO_INCIDENTS } from "../../../lib/incidents";

const SERVER_KEY = process.env.AI_API_KEY ?? "";

const PROMPT = (incident: object) => `You are a senior SRE writing a blameless post-mortem. Given this incident data, generate a structured post-mortem.

Incident: ${JSON.stringify(incident, null, 2)}

Return ONLY valid JSON (no markdown):
{
  "generatedAt": "<ISO timestamp>",
  "summary": "<2-3 sentence executive summary>",
  "timeline": "<narrative timeline as a readable paragraph, not a list>",
  "rootCause": "<precise technical root cause, 2-3 sentences>",
  "impact": "<user and business impact, including duration and scope>",
  "contributing": ["<contributing factor 1>", "<contributing factor 2>", "<contributing factor 3>"],
  "whatWorked": ["<what went well in the response>", "<another thing that worked>"],
  "whatDidnt": ["<what could have been better>", "<another gap>"],
  "actionItems": [
    {"owner": "<team>", "action": "<specific actionable item>", "due": "<timeframe>"},
    {"owner": "<team>", "action": "<specific actionable item>", "due": "<timeframe>"},
    {"owner": "<team>", "action": "<specific actionable item>", "due": "<timeframe>"},
    {"owner": "<team>", "action": "<specific actionable item>", "due": "<timeframe>"}
  ],
  "metrics": {
    "ttd": "<time to detect, e.g. '0 minutes — automated detection'>",
    "ttr": "<time to resolve, e.g. '23 minutes'>",
    "affected": "<users/systems affected>"
  }
}`;

async function callGroq(prompt: string, key: string): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_tokens: 3000,
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}`);
  const data = await res.json();
  return data.choices[0].message.content as string;
}

function staticPostMortem(incidentId: string) {
  const inc = DEMO_INCIDENTS.find((i) => i.id === incidentId);
  if (!inc) return null;

  const pm: Record<string, unknown> = {
    generatedAt: new Date().toISOString(),
    summary: `${inc.title} caused a ${inc.severity} severity incident lasting approximately 23 minutes. ${inc.rootCause?.split(".")[0]}.`,
    timeline: `The incident began ${inc.timeline[0]?.detail ?? "with an initial anomaly"}. ${inc.timeline.slice(1, 3).map(t => t.detail).join(" ")} The automated Splunk alert fired at ${inc.startedAt}, triggering on-call response. Chronicle AI completed root cause analysis within 4 minutes of alert.`,
    rootCause: inc.rootCause ?? "",
    impact: inc.impact ?? "",
    contributing: [
      "No automated canary analysis or deployment validation gate",
      "Alert threshold tuned for steady-state; no rate-of-change alerting",
      "Runbook not updated to include new service dependencies",
    ],
    whatWorked: [
      "Splunk alerting detected the incident within 1 minute of user impact",
      "Chronicle AI correlated the deploy event with the anomaly in under 4 minutes",
      "On-call engineer had clear root cause before attempting any remediation",
    ],
    whatDidnt: [
      "Deploy pipeline had no pre-production load test validating memory profile",
      "No automated rollback triggered despite OOM restart loop",
    ],
    actionItems: [
      { owner: "Platform", action: "Add memory growth rate alerting (>50MB/min sustained 5m)", due: "1 week" },
      { owner: inc.service.split("-")[0].charAt(0).toUpperCase() + inc.service.split("-")[0].slice(1) + " Team", action: "Add pre-deploy load test to CI pipeline", due: "2 weeks" },
      { owner: "SRE", action: "Configure automatic rollback on >10% error rate post-deploy", due: "2 weeks" },
      { owner: "SRE", action: "Update runbook with Chronicle AI investigation checklist", due: "3 days" },
    ],
    metrics: {
      ttd: "< 1 min (automated Splunk alert)",
      ttr: "~23 minutes",
      affected: inc.impact?.split(".")[0] ?? "See impact section",
    },
  };

  return pm;
}

export async function POST(req: NextRequest) {
  const { incidentId, clientKey } = await req.json();
  const inc = DEMO_INCIDENTS.find((i) => i.id === incidentId);
  if (!inc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const key = SERVER_KEY || clientKey;

  if (key) {
    try {
      const text = await callGroq(PROMPT(inc), key);
      const match = text.match(/\{[\s\S]*\}/);
      if (match) return NextResponse.json(JSON.parse(match[0]));
    } catch {
      // fall through to static
    }
  }

  return NextResponse.json(staticPostMortem(incidentId));
}
