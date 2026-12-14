# MySQLytix

MySQLytix is a dashboard for monitoring MySQL and Amazon Aurora. It brings CloudWatch metrics, slow query digests, index analysis, and query optimization suggestions into one place.

[Start the dashboard](#start-the-dashboard) · [Architecture](#architecture) · [Development](#development)

## Start the dashboard

You’ll need Node.js and npm. For database-backed views, configure access to a MySQL or Aurora instance and an Auth0 application.

```bash
git clone https://github.com/hraparla06/MySQLytix.git
cd MySQLytix
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Create an untracked `.env.local` before starting the app and set the values for the views you want to use.

| Feature | Environment variables |
| --- | --- |
| Sign-in | `APP_BASE_URL=http://localhost:3000`, `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_SECRET`. Use `http://localhost:3000/auth/callback` as the callback URL. |
| MySQL and Aurora | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` |
| CloudWatch | `AWS_REGION`, `AWS_PROFILE`, `RDS_INSTANCE_IDENTIFIER` |
| Optional AWS features | Set `AI_PROVIDER` and the matching Bedrock or SageMaker settings for AI suggestions. Set `S3_BUCKET_NAME` for exports. |

For existing provider and deployment settings, see the [configuration reference](https://github.com/hraparla06/MySQLytix/blob/8ed2a20/README.md#configuration).

## Architecture

Today, the React dashboard polls Next.js routes. Those routes read MySQL and CloudWatch, call optional Bedrock or SageMaker optimizers, and manage S3 exports.

### Target architecture

The implementation roadmap adds a telemetry pipeline, incident investigation, and controlled workload replay behind the existing dashboard.

```mermaid
flowchart TD
    SRC["MySQL and Aurora"] -->|"Read-only samples"| COL["Python collectors"]
    COL --> BROKER["Kafka-compatible broker"]
    BROKER --> WIN["Event-time features and incident detection"]
    BROKER --> ARC["S3 telemetry archive"]
    WIN --> STATE["Application MySQL"]
    ARC --> ATH["Athena historical queries"]
    STATE --> API["Next.js API"]
    ATH --> API
    API --> UI["React dashboard"]
    API -->|"Authorized replay job"| WORK["Python replay worker"]
    WORK -->|"Baseline and candidate runs"| TESTDB["Isolated MySQL"]
    WORK -->|"Results and plan evidence"| STATE
```

1. Collectors publish sanitized telemetry with stable event IDs. Consumers record durable effects before acknowledging progress.
2. Processing groups signals into incidents with linked evidence. The dashboard shows the timeline and candidate causes.
3. Replay workers compare baseline and candidate changes on isolated MySQL. They return measured results and query plans for review.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dashboard in development mode |
| `npm run build` | Build the Next.js application |
| `node --test benchmarks/test/telemetry-fixture.test.mjs` | Verify the deterministic synthetic telemetry fixture |
| `node benchmarks/telemetry-fixture.mjs 17` | Emit synthetic telemetry and separate incident labels as JSON |

See the [database switcher design](docs/multi-database-switcher-mvp-plan.md) and [Stage 2 verification status](docs/stage-02-baseline.md).
