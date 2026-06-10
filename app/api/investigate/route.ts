import { NextRequest } from "next/server";
import { DEMO_INCIDENTS } from "../../../lib/incidents";
import type { QueryStep } from "../../../lib/types";

const SERVER_KEY = process.env.AI_API_KEY ?? "";

// Each SSE event carries a typed payload
type SSEEvent =
  | { type: "start"; incidentId: string }
  | { type: "query_start"; queryId: string; spl: string; label: string }
  | { type: "query_done"; queryId: string; result: QueryStep["result"]; durationMs: number }
  | { type: "hypothesis_update"; hypotheses: object[] }
  | { type: "timeline_event"; event: object }
  | { type: "finding"; text: string }
  | { type: "complete"; rootCause: string; impact: string }
  | { type: "error"; message: string };

function encode(event: SSEEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function GET(req: NextRequest) {
  const incidentId = req.nextUrl.searchParams.get("id");
  if (!incidentId) {
    return new Response("Missing id", { status: 400 });
  }

  const incident = DEMO_INCIDENTS.find((i) => i.id === incidentId);
  if (!incident) {
    return new Response("Not found", { status: 404 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: SSEEvent) => {
        controller.enqueue(new TextEncoder().encode(encode(event)));
      };

      try {
        send({ type: "start", incidentId });
        await sleep(600);

        // Run each query with realistic delays
        for (let i = 0; i < incident.queries.length; i++) {
          const q = incident.queries[i];
          send({ type: "query_start", queryId: q.id, spl: q.spl, label: q.label });

          // Simulate query execution time (200ms–1.8s)
          const duration = 200 + Math.floor(Math.random() * 1600);
          await sleep(duration);

          send({ type: "query_done", queryId: q.id, result: q.result, durationMs: duration });

          // After key queries, emit findings and hypothesis updates
          if (i === 2) {
            await sleep(400);
            send({ type: "finding", text: `Database connection pool at capacity. ${incident.queries[2].result?.summary ?? ""}` });
          }
          if (i === 3) {
            await sleep(300);
            send({ type: "hypothesis_update", hypotheses: incident.hypotheses.map((h, idx) => ({
              ...h,
              confidence: idx === 0 ? Math.min(h.confidence, 55) : h.confidence,
              status: idx === 0 ? "investigating" : h.status
            })) });
          }
          if (i === 4) {
            await sleep(300);
            send({ type: "finding", text: incident.queries[4].result?.summary ?? "" });
            // Emit timeline events as they're "discovered"
            for (const ev of incident.timeline.slice(0, 4)) {
              await sleep(180);
              send({ type: "timeline_event", event: ev });
            }
          }
          if (i === 5) {
            send({ type: "hypothesis_update", hypotheses: incident.hypotheses });
          }
          if (i === incident.queries.length - 1) {
            for (const ev of incident.timeline.slice(4)) {
              await sleep(150);
              send({ type: "timeline_event", event: ev });
            }
          }

          await sleep(250);
        }

        await sleep(600);
        send({
          type: "complete",
          rootCause: incident.rootCause ?? "",
          impact: incident.impact ?? "",
        });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : "Stream error" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

// POST for custom alert text — uses AI to map to best demo scenario
export async function POST(req: NextRequest) {
  const { alertText, clientKey } = await req.json();
  const key = SERVER_KEY || clientKey;

  // Pick the closest demo incident based on keywords
  const text = (alertText ?? "").toLowerCase();
  let id = "INC-4291"; // default: latency/checkout
  if (text.includes("auth") || text.includes("login") || text.includes("credential") || text.includes("password") || text.includes("security")) {
    id = "INC-3817";
  } else if (text.includes("memory") || text.includes("oom") || text.includes("heap") || text.includes("cache") || text.includes("restart")) {
    id = "INC-5023";
  }

  if (key) {
    // In production: call Splunk MCP Server with key to run real SPL queries
    // For demo: return the matched incident
  }

  return Response.json({ id });
}
