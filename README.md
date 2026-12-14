# MySQLytix

MySQLytix monitors MySQL and Amazon Aurora, groups related anomalies into incidents, and helps engineers investigate slowdowns. It links each incident to query and infrastructure evidence and measures candidate tuning changes on a disposable MySQL database.

[Run the demo](#run-the-demo) · [How it works](#how-it-works) · [Architecture](#architecture) · [Development](#development)

## Run the demo

You’ll need Git and Docker with Compose v2.

```bash
git clone https://github.com/hraparla06/MySQLytix.git
cd MySQLytix
docker compose up --build
```

Open [localhost:3000](http://localhost:3000). The local stack uses synthetic telemetry and a filesystem archive. Follow an incident from its metric timeline to the ranked hypotheses, then compare baseline and candidate query plans and latency on isolated MySQL. The local demo needs no AWS credentials.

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

## Development

| Command | Purpose |
| --- | --- |
| `docker compose up --build` | Build and start the local stack |
| `docker compose logs -f` | Follow service logs |
| `docker compose down` | Stop the local stack |
| `npm ci && npm run dev` | Start the dashboard in development mode |

Docker packages the local services. Kubernetes on Amazon EKS runs the cloud deployment, with Terraform defining infrastructure and IAM access. The dashboard also supports CloudWatch monitoring and alarms, S3 report exports, and optional Bedrock or SageMaker query suggestions.
