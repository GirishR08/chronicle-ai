export type Severity = "critical" | "high" | "medium" | "low";
export type InvestigationStatus = "idle" | "running" | "complete" | "resolved";

export interface QueryStep {
  id: string;
  spl: string;
  label: string;
  status: "pending" | "running" | "done" | "skipped";
  result?: QueryResult;
  durationMs?: number;
}

export interface QueryResult {
  summary: string;
  count?: number;
  rows?: Record<string, string>[];
  anomaly?: boolean;
  relevance: "high" | "medium" | "low";
}

export interface TimelineEvent {
  id: string;
  ts: string;          // HH:MM:SS
  relMin: number;      // minutes before/after incident start (negative = before)
  label: string;
  detail: string;
  type: "alert" | "anomaly" | "deploy" | "change" | "finding" | "resolution";
}

export interface Hypothesis {
  id: string;
  title: string;
  confidence: number;  // 0-100
  evidence: string[];
  status: "investigating" | "confirmed" | "ruled_out";
}

export interface Incident {
  id: string;
  title: string;
  alertText: string;
  severity: Severity;
  service: string;
  startedAt: string;
  resolvedAt?: string;
  queries: QueryStep[];
  timeline: TimelineEvent[];
  hypotheses: Hypothesis[];
  rootCause?: string;
  impact?: string;
  postMortem?: PostMortem;
  status: InvestigationStatus;
}

export interface PostMortem {
  generatedAt: string;
  summary: string;
  timeline: string;
  rootCause: string;
  impact: string;
  contributing: string[];
  whatWorked: string[];
  whatDidnt: string[];
  actionItems: { owner: string; action: string; due: string }[];
  metrics: { ttd: string; ttr: string; affected: string };
}
