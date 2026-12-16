# MySQLytix

MySQLytix helps engineers diagnose MySQL and Amazon Aurora slowdowns and test fixes before changing production. It links database and infrastructure telemetry into an incident timeline, ranks likely causes, and compares tuning changes on a disposable MySQL database.

[Example investigation](#example-investigation) · [Architecture](#architecture) · [Start the dashboard](#start-the-dashboard)

## Example investigation

Suppose query latency spikes after a workload change. An engineer opens the incident and compares query digests, lock waits, and resource metrics from the same time window. If the evidence points to an expensive scan, they replay the query with and without a candidate index on the same seeded dataset. The comparison shows whether the execution plan changed, the results matched, and latency improved.

## How it works

1. **Collect and process telemetry.** Read-only Python collectors publish validated samples to a Kafka-compatible broker. Consumers group samples by event time and record durable effects before committing offsets.
2. **Investigate incidents.** Statistical and machine-learning detectors flag abnormal windows. The incident engine groups related signals and ranks possible causes with supporting evidence, counterevidence, and uncertainty.
3. **Validate a tuning change.** A replay worker runs a sanitized workload with the same dataset and seed under baseline and candidate settings. It compares execution plans, result equivalence, and latency. Engineers review the evidence before applying any change to a monitored database.

## Architecture

### Collection and incident investigation

Application MySQL stores feature windows, incidents, and job state. Raw telemetry is archived separately in S3 and queried through Athena. The Next.js API serves the React dashboard and scopes evidence to the authenticated tenant.

```mermaid
flowchart TD
    DB["MySQL and Aurora"] -->|"Read-only samples"| COL["Python collectors"]
    COL --> BROKER["Kafka-compatible broker"]
    BROKER --> PROC["Event-time aggregation and incident detection"]
    BROKER --> ARCH["Raw telemetry archive"]
    PROC --> STATE["Application MySQL"]
    ARCH --> S3["Amazon S3"]
    S3 --> ATHENA["Amazon Athena"]
    STATE --> API["Next.js API"]
    ATHENA --> API
    API --> UI["React dashboard"]
```

### Isolated workload replay

```mermaid
flowchart TD
    JOB["Authorized replay job"] --> WORKER["Python replay worker"]
    WORKER -->|"Seeded baseline run"| BASE["Disposable MySQL baseline"]
    WORKER -->|"Paired candidate run"| CAND["Disposable MySQL candidate"]
    BASE --> COMPARE["Compare plans, results, and latency"]
    CAND --> COMPARE
    COMPARE --> REPORT["Evidence for engineer review"]
```

## Start the dashboard

You’ll need Node.js and npm. Configure MySQL or Aurora access and Auth0 in an untracked `.env.local`. AWS-backed views also need the matching AWS configuration. [Environment variables and provider setup](https://github.com/hraparla06/MySQLytix/blob/69e10f7/README.md#start-the-dashboard)

```bash
git clone https://github.com/hraparla06/MySQLytix.git
cd MySQLytix
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) to explore metrics, slow queries, and index usage.

## Explore the code

| Area | Where to start |
| --- | --- |
| Telemetry sources | [CloudWatch metrics](app/api/metrics/cloudwatch/route.ts) and [MySQL query digests](app/api/metrics/slow-queries/route.ts) |
| Query diagnosis | [EXPLAIN endpoint](app/api/query-optimization/explain/route.ts) and [query analysis UI](app/query-analysis/page.tsx) |
| Database selection | [Profile manager](lib/database/profiles.ts) and [switcher design](docs/multi-database-switcher-mvp-plan.md) |
