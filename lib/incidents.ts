import type { Incident } from "./types";

export const DEMO_INCIDENTS: Incident[] = [
  {
    id: "INC-4291",
    title: "Checkout API — P99 latency spike (2,400ms)",
    alertText: `CRITICAL: checkout-api p99 latency = 2,412ms (threshold: 500ms)\nService: checkout-api | Region: us-east-1 | Env: prod\nStarted: 2026-06-10 02:47:33 UTC`,
    severity: "critical",
    service: "checkout-api",
    startedAt: "02:47:33",
    status: "idle",
    queries: [
      {
        id: "q1", label: "Baseline error rate last 30m",
        spl: `index=prod sourcetype=access_combined service=checkout-api\n| timechart span=1m count(eval(status>=500)) AS errors, count AS total\n| eval error_rate=round(errors/total*100, 2)\n| where error_rate > 1`,
        status: "pending",
        result: { summary: "Error rate jumped from 0.3% to 14.7% at 02:47 UTC", count: 847, anomaly: true, relevance: "high",
          rows: [{ time: "02:45", error_rate: "0.3%" }, { time: "02:46", error_rate: "1.2%" }, { time: "02:47", error_rate: "14.7%" }, { time: "02:48", error_rate: "18.1%" }] }
      },
      {
        id: "q2", label: "Identify slowest endpoints",
        spl: `index=prod sourcetype=access_combined service=checkout-api status>=500\n| stats avg(response_time_ms) AS avg_ms, count AS reqs by uri_path\n| sort -avg_ms | head 10`,
        status: "pending",
        result: { summary: "/api/v2/checkout/complete and /api/v2/cart/finalize account for 91% of errors", count: 771, anomaly: true, relevance: "high",
          rows: [{ uri_path: "/api/v2/checkout/complete", avg_ms: "2412", reqs: "521" }, { uri_path: "/api/v2/cart/finalize", avg_ms: "2389", reqs: "250" }, { uri_path: "/api/v2/checkout/validate", avg_ms: "312", reqs: "76" }] }
      },
      {
        id: "q3", label: "Database connection pool metrics",
        spl: `index=prod sourcetype=app_metrics service=checkout-api metric_name=db_pool*\n| timechart span=1m avg(db_pool_active) AS active, avg(db_pool_idle) AS idle, avg(db_pool_waiting) AS waiting`,
        status: "pending",
        result: { summary: "DB pool exhausted: 100/100 connections active, 47 requests waiting. Pool maxed out at 02:46:51", count: 0, anomaly: true, relevance: "high",
          rows: [{ time: "02:45", active: "34", idle: "66", waiting: "0" }, { time: "02:46", active: "78", idle: "22", waiting: "3" }, { time: "02:47", active: "100", idle: "0", waiting: "47" }] }
      },
      {
        id: "q4", label: "Recent deployments (last 2h)",
        spl: `index=prod sourcetype=deploy_events\n| where _time > relative_time(now(), "-2h")\n| table _time, service, version, deployer, commit_sha, commit_message\n| sort -_time`,
        status: "pending",
        result: { summary: "checkout-api v2.4.1 deployed at 02:31:17 by CI pipeline. Commit: 'perf: eager-load related orders on checkout'", count: 3, anomaly: true, relevance: "high",
          rows: [{ time: "02:31:17", service: "checkout-api", version: "v2.4.1", commit_message: "perf: eager-load related orders on checkout" }, { time: "01:55:02", service: "payment-svc", version: "v1.9.3", commit_message: "fix: retry logic on 429" }] }
      },
      {
        id: "q5", label: "Slow query log — DB query times",
        spl: `index=prod sourcetype=postgresql_slow_query service=checkout-db\n| where duration_ms > 500\n| stats count AS occurrences, avg(duration_ms) AS avg_ms, values(query_hash) AS queries by query_pattern\n| sort -occurrences | head 5`,
        status: "pending",
        result: { summary: "New N+1 query pattern 'SELECT * FROM orders WHERE user_id=? JOIN related_orders...' — 0 occurrences before 02:31, 2,891 since. Avg 1,847ms.", count: 2891, anomaly: true, relevance: "high",
          rows: [{ query_pattern: "SELECT orders + JOIN related_orders (N+1)", occurrences: "2891", avg_ms: "1847" }, { query_pattern: "SELECT cart_items WHERE session_id=?", occurrences: "12", avg_ms: "45" }] }
      },
      {
        id: "q6", label: "Check correlated services",
        spl: `index=prod sourcetype=access_combined service IN (payment-svc, inventory-api, user-service)\n| timechart span=1m count(eval(status>=500)) AS errors by service`,
        status: "pending",
        result: { summary: "payment-svc showing 3.1% error rate (upstream dependency). inventory-api and user-service nominal.", count: 0, anomaly: false, relevance: "medium",
          rows: [{ service: "payment-svc", errors_02_47: "18", errors_02_48: "31" }, { service: "inventory-api", errors_02_47: "0", errors_02_48: "1" }] }
      },
      {
        id: "q7", label: "User impact — failed checkouts",
        spl: `index=prod sourcetype=business_events event_type=checkout_failed\n| timechart span=5m count AS failed_checkouts\n| appendcols [search index=prod sourcetype=business_events event_type=checkout_complete | timechart span=5m count AS completed]`,
        status: "pending",
        result: { summary: "847 failed checkouts in last 15 minutes. Est. $127,400 GMV impact at avg $150/order.", count: 847, anomaly: true, relevance: "high",
          rows: [{ window: "02:45-02:50", failed: "0", completed: "312" }, { window: "02:50-02:55", failed: "847", completed: "41" }] }
      },
      {
        id: "q8", label: "Historical — same pattern before?",
        spl: `index=prod sourcetype=postgresql_slow_query\n| search query_pattern="*eager*load*orders*" OR query_pattern="*JOIN related_orders*"\n| timechart span=1d count\n| where count > 0`,
        status: "pending",
        result: { summary: "No historical occurrences of this query pattern before today. Confirms this is a regression introduced by today's deploy.", count: 0, anomaly: false, relevance: "medium" }
      }
    ],
    timeline: [
      { id: "t1", ts: "02:31:17", relMin: -16, label: "Deploy: checkout-api v2.4.1", detail: "CI pipeline pushed 'perf: eager-load related orders on checkout'. 3 files changed.", type: "deploy" },
      { id: "t2", ts: "02:44:02", relMin: -3, label: "DB query latency rising", detail: "postgresql slow_query log begins recording new N+1 query pattern. p95 query time 800ms.", type: "anomaly" },
      { id: "t3", ts: "02:46:51", relMin: -1, label: "Connection pool exhausted", detail: "All 100 DB connections active. Request queue forming. First 502s from checkout-api.", type: "anomaly" },
      { id: "t4", ts: "02:47:33", relMin: 0, label: "PagerDuty alert fires", detail: "p99 latency threshold breached. CRITICAL alert routed to on-call.", type: "alert" },
      { id: "t5", ts: "02:48:15", relMin: 1, label: "Error rate peaks at 18.1%", detail: "847 checkout failures in 5-minute window. payment-svc showing upstream errors.", type: "anomaly" },
      { id: "t6", ts: "02:51:00", relMin: 3, label: "You are here", detail: "Chronicle AI investigation in progress.", type: "finding" }
    ],
    hypotheses: [
      { id: "h1", title: "N+1 query regression from v2.4.1 deploy", confidence: 91, status: "confirmed",
        evidence: ["New query pattern first appeared at 02:31:17 (deploy time)", "2,891 occurrences, 0 historical", "DB pool exhaustion follows query volume", "Only checkout endpoints affected (those using eager-load)"] },
      { id: "h2", title: "Database server resource exhaustion", confidence: 28, status: "investigating",
        evidence: ["DB pool exhausted (100/100 connections)", "But: DB CPU/memory nominal", "Pool exhaustion is effect, not cause"] },
      { id: "h3", title: "Traffic spike / load event", confidence: 8, status: "ruled_out",
        evidence: ["Request volume +3% above baseline — not significant", "Error rate increase disproportionate to traffic"] }
    ],
    rootCause: "N+1 query regression introduced in checkout-api v2.4.1 ('eager-load related orders'). Each checkout page load now executes 15-40 additional SQL queries per request, exhausting the connection pool (100/100) and causing cascading latency.",
    impact: "847 failed checkouts over 15 minutes. Estimated GMV impact: ~$127,400 at $150 avg order value. payment-svc showing secondary 3.1% error rate as upstream dependency."
  },

  {
    id: "INC-3817",
    title: "Anomalous auth patterns — possible credential stuffing",
    alertText: `HIGH: Unusual authentication spike detected\nRule: auth_failure_rate > 40% sustained 5min\nSource IPs: 847 distinct | Attempts/min: 12,400\nStarted: 2026-06-09 14:22:18 UTC`,
    severity: "high",
    service: "auth-service",
    startedAt: "14:22:18",
    status: "idle",
    queries: [
      {
        id: "q1", label: "Auth failure rate baseline",
        spl: `index=prod sourcetype=auth_events\n| timechart span=1m count(eval(status="failure")) AS failures, count AS total\n| eval failure_rate=round(failures/total*100,1)`,
        status: "pending",
        result: { summary: "Auth failure rate jumped from 2.1% (normal) to 67.3% at 14:22 UTC. 12,400 attempts/min vs normal 180/min.", count: 12400, anomaly: true, relevance: "high",
          rows: [{ time: "14:18", failure_rate: "2.1%", attempts: "180" }, { time: "14:22", failure_rate: "67.3%", attempts: "12400" }] }
      },
      {
        id: "q2", label: "Source IP analysis — ASN/geo distribution",
        spl: `index=prod sourcetype=auth_events status=failure\n| iplocation src_ip\n| stats count AS attempts by Country, City, src_ip\n| sort -attempts | head 20`,
        status: "pending",
        result: { summary: "847 distinct IPs. Distribution: 43% residential US, 31% residential EU, 26% datacenter (suspicious for residential credential stuffing). Top IP: 2 attempts each — botnet pattern.", count: 847, anomaly: true, relevance: "high" }
      },
      {
        id: "q3", label: "User-agent strings",
        spl: `index=prod sourcetype=auth_events status=failure\n| stats count by user_agent\n| sort -count | head 10`,
        status: "pending",
        result: { summary: "83% of requests use 'python-requests/2.31.0' — not a browser. Clear automated attack signature.", count: 0, anomaly: true, relevance: "high",
          rows: [{ user_agent: "python-requests/2.31.0", count: "10337" }, { user_agent: "Mozilla/5.0 (Chrome)", count: "1204" }] }
      },
      {
        id: "q4", label: "Successful logins from attacking IPs",
        spl: `index=prod sourcetype=auth_events status=success\n| where src_ip IN [search index=prod sourcetype=auth_events status=failure | dedup src_ip | fields src_ip]\n| stats count AS successful_logins, dc(username) AS accounts_compromised by src_ip\n| where successful_logins > 0`,
        status: "pending",
        result: { summary: "23 attacking IPs achieved successful logins. 31 user accounts potentially compromised. Most successful logins within 30 seconds of first failure.", count: 31, anomaly: true, relevance: "high",
          rows: [{ src_ip: "185.220.101.42", successful_logins: "3", accounts: "3" }, { src_ip: "198.54.117.200", successful_logins: "2", accounts: "2" }] }
      },
      {
        id: "q5", label: "Post-login activity of compromised accounts",
        spl: `index=prod sourcetype=user_activity\n| where username IN (compromised_accounts)\n| where _time > relative_time(now(), "-1h")\n| stats values(action) AS actions, values(src_ip) AS ips by username\n| where mvcount(ips) > 1`,
        status: "pending",
        result: { summary: "7 of 31 accounts show post-login activity: profile data export, payment method view, 2 orders placed from new IPs. Immediate account lockdown recommended.", count: 7, anomaly: true, relevance: "high" }
      },
      {
        id: "q6", label: "Rate limiting effectiveness",
        spl: `index=prod sourcetype=nginx_access path=/auth/login\n| stats count AS requests, count(eval(status=429)) AS rate_limited by src_ip\n| eval pct_blocked=round(rate_limited/requests*100,1)\n| stats avg(pct_blocked) AS avg_blocked`,
        status: "pending",
        result: { summary: "Current rate limiting blocking only 12% of attack volume. Attackers rotating IPs faster than 5-minute block window.", count: 0, anomaly: true, relevance: "medium" }
      }
    ],
    timeline: [
      { id: "t1", ts: "14:15:00", relMin: -7, label: "First automated login attempts", detail: "47 login failures from 3 IPs using python-requests. Below alert threshold.", type: "anomaly" },
      { id: "t2", ts: "14:19:33", relMin: -3, label: "Attack volume ramps", detail: "IP count grows from 3 to 284. Failure rate reaches 28%. Still below threshold.", type: "anomaly" },
      { id: "t3", ts: "14:22:18", relMin: 0, label: "Splunk alert fires", detail: "auth_failure_rate > 40% sustained for 5 minutes. 12,400 attempts/min.", type: "alert" },
      { id: "t4", ts: "14:24:51", relMin: 3, label: "31 accounts compromised", detail: "23 IPs achieve successful auth. 31 unique accounts. 7 show immediate suspicious activity.", type: "finding" },
      { id: "t5", ts: "14:27:00", relMin: 5, label: "You are here", detail: "Chronicle AI investigation in progress.", type: "finding" }
    ],
    hypotheses: [
      { id: "h1", title: "Credential stuffing attack using leaked database", confidence: 94, status: "confirmed",
        evidence: ["847 IPs, 2 attempts each — classic credential stuffing pattern", "83% python-requests user-agent", "31 successful logins confirms valid credentials", "IP distribution matches known stuffing botnet ASNs"] },
      { id: "h2", title: "Targeted brute force on specific accounts", confidence: 12, status: "ruled_out",
        evidence: ["Attempts spread across 15,000+ unique usernames", "No single account targeted more than 3 times"] },
      { id: "h3", title: "Legitimate traffic spike (sale/marketing event)", confidence: 4, status: "ruled_out",
        evidence: ["python-requests UA rules out browser traffic", "No marketing campaign scheduled today"] }
    ],
    rootCause: "Credential stuffing attack using compromised credentials from an external breach. Attackers using a botnet of 847 residential/datacenter IPs with python-requests automation. 31 accounts confirmed compromised, 7 showing immediate suspicious post-login activity.",
    impact: "31 user accounts compromised. 7 accounts with immediate data access (payment methods, order history). Current rate limiting only blocking 12% of attack volume."
  },

  {
    id: "INC-5023",
    title: "recommendation-svc — memory OOM cascade",
    alertText: `CRITICAL: recommendation-svc pod restart loop detected\nNamespace: prod | Replicas OOMKilled: 4/6\nMemory usage: 98.3% of limit (4Gi)\nStarted: 2026-06-10 09:15:44 UTC`,
    severity: "critical",
    service: "recommendation-svc",
    startedAt: "09:15:44",
    status: "idle",
    queries: [
      {
        id: "q1", label: "Pod restart events — OOMKilled history",
        spl: `index=k8s sourcetype=kube_events reason=OOMKilled namespace=prod\n| timechart span=5m count by pod_name`,
        status: "pending",
        result: { summary: "4 of 6 recommendation-svc pods OOMKilled in last 20 minutes. 0 restarts in prior 72h. First restart at 09:15:44.", count: 4, anomaly: true, relevance: "high" }
      },
      {
        id: "q2", label: "Memory usage trajectory",
        spl: `index=k8s sourcetype=kube_metrics container=recommendation-svc\n| timechart span=2m avg(memory_bytes) AS mem_bytes\n| eval mem_gb=round(mem_bytes/1073741824, 2)`,
        status: "pending",
        result: { summary: "Memory climbing steadily from 1.2GB baseline since 08:47 (28 min before first OOM). Not a spike — gradual leak pattern. 3.2GB→4.0GB limit in 28 minutes.", count: 0, anomaly: true, relevance: "high",
          rows: [{ time: "08:45", mem_gb: "1.2" }, { time: "08:55", mem_gb: "2.1" }, { time: "09:05", mem_gb: "3.1" }, { time: "09:15", mem_gb: "4.0 (OOM)" }] }
      },
      {
        id: "q3", label: "What changed at 08:47?",
        spl: `index=prod sourcetype=deploy_events\n| where _time > relative_time(now(), "-4h")\n| table _time, service, version, commit_message\n| sort -_time`,
        status: "pending",
        result: { summary: "recommendation-svc v3.1.2 deployed at 08:44:19. Commit: 'feat: cache user embeddings in memory for faster recommendations'", count: 1, anomaly: true, relevance: "high",
          rows: [{ time: "08:44:19", service: "recommendation-svc", version: "v3.1.2", commit_message: "feat: cache user embeddings in memory for faster recommendations" }] }
      },
      {
        id: "q4", label: "Cache hit rate and cache size",
        spl: `index=prod sourcetype=app_metrics service=recommendation-svc\n| timechart span=2m avg(embedding_cache_size_mb) AS cache_mb, avg(cache_hit_rate) AS hit_rate`,
        status: "pending",
        result: { summary: "Embedding cache growing unboundedly — 0MB→2,847MB with no eviction. Cache hit rate plateaued at 31% (not improving). No TTL configured.", count: 0, anomaly: true, relevance: "high",
          rows: [{ time: "08:47", cache_mb: "0", hit_rate: "0%" }, { time: "09:00", cache_mb: "1200", hit_rate: "28%" }, { time: "09:15", cache_mb: "2847", hit_rate: "31%" }] }
      },
      {
        id: "q5", label: "Downstream impact — recommendation API errors",
        spl: `index=prod sourcetype=access_combined service=recommendation-svc\n| timechart span=1m count(eval(status>=500)) AS errors, count AS total`,
        status: "pending",
        result: { summary: "Recommendation API 503 errors started at 09:15. Homepage and product pages falling back to popularity-based recommendations. No checkout impact.", count: 312, anomaly: false, relevance: "medium" }
      }
    ],
    timeline: [
      { id: "t1", ts: "08:44:19", relMin: -31, label: "Deploy: recommendation-svc v3.1.2", detail: "New feature: in-memory embedding cache for faster recommendations. No eviction policy set.", type: "deploy" },
      { id: "t2", ts: "08:47:03", relMin: -29, label: "Embedding cache starts filling", detail: "Cache initialized. Grows at ~100MB/min. No TTL or size limit configured.", type: "anomaly" },
      { id: "t3", ts: "09:05:00", relMin: -11, label: "Memory pressure — GC thrashing", detail: "JVM GC overhead increasing. Pod response times degrading from 45ms to 280ms.", type: "anomaly" },
      { id: "t4", ts: "09:15:44", relMin: 0, label: "First OOMKill — pod-rec-7d4f2", detail: "Pod killed by kubelet. Memory limit 4Gi exceeded.", type: "alert" },
      { id: "t5", ts: "09:18:30", relMin: 3, label: "3 more pods OOMKill", detail: "Kubernetes restarts pods; cache refills immediately. Restart loop begins.", type: "anomaly" },
      { id: "t6", ts: "09:22:00", relMin: 6, label: "You are here", detail: "Chronicle AI investigation in progress.", type: "finding" }
    ],
    hypotheses: [
      { id: "h1", title: "Unbounded in-memory cache — no eviction policy", confidence: 97, status: "confirmed",
        evidence: ["Cache introduced in v3.1.2 (08:44)", "Linear memory growth from deploy time", "Cache size = 2.8GB of 4GB limit", "No TTL or max-size config found in codebase", "Restart loop: pods restart, cache immediately refills"] },
      { id: "h2", title: "Memory leak in existing code path", confidence: 11, status: "ruled_out",
        evidence: ["0 OOMKills in prior 72 hours", "Memory growth began exactly at deploy time"] },
      { id: "h3", title: "Traffic spike exceeding memory baseline", confidence: 5, status: "ruled_out",
        evidence: ["Request volume normal (+1.2%)", "Memory growth doesn't correlate with traffic pattern"] }
    ],
    rootCause: "Unbounded in-memory LRU cache for ML embeddings introduced in recommendation-svc v3.1.2 without eviction policy or size limit. Cache grows at ~100MB/min until OOM. Kubernetes restart loop prevents recovery as cache refills immediately on restart.",
    impact: "4/6 recommendation pods in restart loop. Homepage and product pages serving fallback popularity-based recommendations. No checkout impact. SLA breach on recommendation API (99.5% → 78.3% uptime this hour)."
  }
];

export function getIncident(id: string): Incident | undefined {
  return DEMO_INCIDENTS.find(i => i.id === id);
}
