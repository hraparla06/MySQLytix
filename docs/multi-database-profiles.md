# Multi-Database Profiles: Design and Implementation Plan

Status: Proposal
Owner: You
Last updated: 2025-08-11
Scope: Enable a single app instance to monitor multiple MySQL/Aurora databases via profile selection, with support for SSM tunnels in development.

## 1) Summary

Introduce "database profiles" that encapsulate connection and telemetry details per database (DB host/port, DB name, AWS region, RDS identifier, etc.).
- Client includes a profile identifier in requests (e.g., `?profile=db1` or header `X-DB-Profile: db1`).
- Server resolves the identifier to credentials using a profile registry (local JSON in dev; AWS Secrets Manager/SSM Parameter Store in prod).
- A per-profile connection pool is used for DB operations; cache and rate limit keys include the profile id.
- UI exposes a selector to switch or compare profiles side-by-side.

Benefits:
- Single app instance for many DBs
- Profile-aware caching, pooling, and rate limiting
- Minimal surface-area change to existing endpoints

Non-goals (initial phase):
- Storing long-term time series from multiple DBs (consider later via an aggregator service)
- Cross-account AWS access (can be added by assuming roles per profile)

## 2) Terminology
- Profile: A named configuration for one target database + its AWS context
- Registry: The store of profiles
- Resolver: Code that loads/validates a profile from the registry
- Pool Manager: Manages a map of DB connection pools keyed by profile

## 3) High-level Architecture

Client Flow
1. User selects a profile in the UI (single-select initially, multi-select for compare views later)
2. UI appends `?profile=<id>` to page URLs and API calls (or sets a request header)

Server Flow
1. API handler extracts `profile` from query/header
2. Resolver loads profile from registry (local JSON in dev, Secrets Manager/SSM in prod)
3. Pool Manager returns the existing connection pool for that profile or creates it lazily
4. Handler performs DB operations using the profile-aware pool
5. Cache/rate limit keys are prefixed with the profile id to prevent cross-profile bleed

CloudWatch
- Each profile provides `region` and `rdsIdentifier`; CloudWatch client is created using those values per request or cached per profile.

SSM Tunnels (Dev)
- Profiles can include `connectVia: "ssm"` and `localPort`; developers keep per-profile tunnels running locally.

## 4) Profiles Registry

### 4.1 Schema (conceptual)

```json
{
  "version": 1,
  "profiles": [
    {
      "id": "db1",
      "label": "Aurora Cluster - Prod",
      "region": "us-east-2",
      "rdsIdentifier": "cluster-prod-abc123",
      "connectVia": "ssm", // "ssm" | "direct"
      "host": "localhost", // for ssm; rds endpoint for direct
      "localPort": 9499,    // required for ssm
      "port": 3306,         // required for direct (or still 3306 for ssm remote)
      "user": "readonly_user", // recommended to use secretRef in prod
      "password": "<dev-only>",   // dev only; avoid in prod files
      "dbName": "appdb",
      "ssl": false, // or object with CA in production if required
      "secretRef": {
        "engine": "secretsManager", // or "ssmParameter"
        "name": "prod/db1/mysql-credentials" // how to locate the secret in AWS
      },
      "tags": ["prod", "aurora"]
    }
  ]
}
```

Notes:
- Dev: Keep credentials in `profiles.local.json` (gitignored). Use `host=localhost` and `localPort` for tunnels.
- Prod: Use `secretRef` to pull credentials from AWS Secrets Manager/SSM Parameter Store. Avoid embedding secrets in files.
- Optional fields for SSM: `ssmTarget` (EC2 instance/id), `remoteHost` (DB endpoint), `remotePort` (3306), `localPort` (e.g., 9499).

### 4.2 Storage Options
- Development: `./profiles.local.json` (ignored by git) with plain or env-expanded values
- Production: AWS Secrets Manager or SSM Parameter Store
  - Example: `secretsManager:getSecretValue(name)` returns JSON with `user`, `password`
  - IAM policy grants read to the running service only

## 5) API Contract

- Add `profile` query parameter to existing endpoints, e.g.:
  - `GET /api/metrics/cloudwatch?profile=db1`
  - `GET /api/metrics/slow-queries?profile=db1`
  - `GET /api/metrics/opensearch?profile=db2`
  - `POST /api/explain-analysis?profile=db1`
- Alternative: accept `X-DB-Profile` header. Support both for flexibility.
- Backward compatibility: If no profile is provided, use a default profile id from env (e.g., `DEFAULT_PROFILE_ID`) or fall back to current DB_* envs.
- Errors:
  - 400 if no profile and no default fallback
  - 404 if profile id not found in registry
  - 403 if user not authorized for the profile (future RBAC)

## 6) Profile Resolver

Responsibilities:
- Load registry (cache in-memory with TTL, e.g., 60s)
- Validate profile (required fields based on `connectVia`)
- Resolve secrets via `secretRef` in prod; override dev secrets from local file
- Return a normalized Profile object to downstream modules

Observability:
- Log profile id per request
- Add profile id to tracing spans/attributes

## 7) Connection Pool Manager

Strategy: Maintain a `Map<string, Pool>` keyed by a stable pool key per profile.
- Pool key recommendation: `${profile.id}:${profile.dbName}`
- Use `mysql2/promise` pool configuration from profile
- Connection limits tuned per environment (e.g., 5–10 in dev, 10–30 in prod)
- Health check and lazy creation
- Eviction:
  - Optional idle timeout to prune pools not used for N minutes
  - Explicit `drain()` on process shutdown

Failure Handling:
- On auth/connection error, surface clear error with profile context
- Circuit-break frequent failures per profile to protect the DB

## 8) Cache & Rate Limiting Keys

Prefix all cache and rate limit keys with the profile id.
- Cache keys examples:
  - CloudWatch: `cw:${profile.id}:${metricName}:${timeRange}`
  - Index analysis: `idx:${profile.id}:${profile.dbName}`
  - Slow queries: `slow:${profile.id}:${window}`
- Rate limit keys examples:
  - `rl:${profile.id}:${route}:${userId}`

TTL Guidance:
- CloudWatch: 60–120s
- Index summaries: 5–15 min
- Slow queries: 2–5 min

## 9) CloudWatch Per-Profile

- Instantiate CloudWatch client with `profile.region`
- Use `profile.rdsIdentifier` for metric dimensions
- Cache CloudWatch client per profile key if needed
- Consider switching to `GetMetricData` for batching if comparing multiple profiles on one page

## 10) UI/UX Plan

Phase 1 (Single-select):
- Add a global Profile Selector (combobox) in the navbar
- Persist selection in URL query (`?profile=db1`) and in `localStorage` to restore on reload
- Update existing data hooks to include selected profile in requests

Phase 2 (Compare):
- Multi-select profiles on pages like Aurora Metrics / Index Analysis
- Render side-by-side charts/tables in a responsive grid
- Use distinct colors/legends per profile; sync time ranges and refresh intervals

Navigation:
- Deep-linkable URLs include `profile` (single) or `profiles=db1,db2` for compare

AuthZ (optional later):
- Show only profiles allowed by user’s roles/claims (e.g., from Auth0 app_metadata)

## 11) SSM Tunnel Strategy (Dev)

Profiles with `connectVia: "ssm"` assume local tunnels exist.

Suggested PowerShell helper (dev-only):
```powershell
function Start-DbTunnel {
  param(
    [Parameter(Mandatory=$true)][string]$ProfileId,
    [Parameter(Mandatory=$true)][string]$Region,
    [Parameter(Mandatory=$true)][string]$Target,       # e.g., i-xxxxxxxxxxxx
    [Parameter(Mandatory=$true)][string]$RemoteHost,   # e.g., cluster-xyz.us-east-2.rds.amazonaws.com
    [int]$RemotePort = 3306,
    [int]$LocalPort = 9499,
    [string]$AwsCliProfile = "default"
  )
  Write-Host "Starting SSM tunnel for $ProfileId on localhost:$LocalPort -> $RemoteHost:$RemotePort"
  aws ssm start-session `
    --region $Region `
    --profile $AwsCliProfile `
    --target $Target `
    --document-name AWS-StartPortForwardingSessionToRemoteHost `
    --parameters "host=[$RemoteHost]","portNumber=[$RemotePort]","localPortNumber=[$LocalPort]"
}
```

Run one session per SSM-backed profile and keep them open while developing.

## 12) Security Considerations

- Never commit credentials; use local JSON only for dev and gitignore it
- In production, fetch DB creds from Secrets Manager/SSM using `secretRef`
- Least-privilege IAM for secret reads per environment
- Encrypt secrets at rest (managed by AWS services)
- Do not log credentials; log only profile ids and non-sensitive metadata

## 13) Migration & Rollout Plan

Phase 0: Today (No-code)
- Run multiple app instances with different env vars/ports for each DB (already documented in README)

Phase 1: Backend plumbing
- Add resolver, pool manager, and profile-aware cache/rate-limit keying
- Default behavior preserved if `profile` is absent

Phase 2: UI selector (single-select)
- Add Profile Selector to navbar and start passing `profile` to data hooks

Phase 3: Compare mode (multi-select)
- Add side-by-side comparisons for key pages
- Consider batching CloudWatch `GetMetricData`

Phase 4: Productionize registry
- Move profiles to Secrets Manager/SSM; add RBAC filters per user

## 14) Testing Strategy

Unit
- Resolver loads dev and prod-backed profiles; validates required fields
- Pool Manager creates, reuses, and evicts pools by key

Integration
- Spin up two local MySQL containers or use two SSM tunnels; ensure data isolation per profile
- Verify cache keys include profile id and don’t cross-contaminate

E2E
- Playwright: select profile db1, navigate pages, verify URLs and data
- Compare mode: select db1+db2 and assert both datasets render

## 15) Operational Runbook

Add a new profile
1. Create secret with `{ user, password }` in Secrets Manager (prod) or add to `profiles.local.json` (dev)
2. Add profile entry with `id`, `region`, `rdsIdentifier`, host/port and `dbName`
3. For dev SSM: start the tunnel on the specified `localPort`
4. Verify via `/api/health?profile=<id>` (add health to resolve profile only, if desired)

Rotate credentials
1. Update the secret
2. Invalidate the pool for that profile (Pool Manager should recreate on next request)

Troubleshooting
- 404 profile: check registry and spelling
- Connection errors: confirm SSM tunnel running (dev), security groups, and creds
- CloudWatch empty: confirm `region` and `rdsIdentifier`

## 16) Risks & Mitigations

- Secret leakage in logs → Scrub sensitive fields; centralized logging policies
- Too many pools → Cap pools and add idle eviction; document limits
- AWS throttling when comparing many profiles → Use batching (`GetMetricData`) and per-profile backoff
- SSM tunnel flakiness → Preflight port checks and auto-retry scripts for dev; use direct connections in prod

## 17) Example Files (Dev)

profiles.local.json (gitignored):
```json
{
  "version": 1,
  "profiles": [
    {
      "id": "db1",
      "label": "Dev Aurora A",
      "region": "us-east-2",
      "rdsIdentifier": "dev-aurora-a",
      "connectVia": "ssm",
      "host": "localhost",
      "localPort": 9499,
      "port": 3306,
      "user": "user_a",
      "password": "pass_a",
      "dbName": "appdb_a"
    },
    {
      "id": "db2",
      "label": "Dev Aurora B",
      "region": "us-east-2",
      "rdsIdentifier": "dev-aurora-b",
      "connectVia": "ssm",
      "host": "localhost",
      "localPort": 9500,
      "port": 3306,
      "user": "user_b",
      "password": "pass_b",
      "dbName": "appdb_b"
    }
  ]
}
```

API examples:
- `/api/metrics/cloudwatch?profile=db1`
- `/api/metrics/slow-queries?profile=db2`
- `/api/explain-analysis?profile=db1`

## 18) Implementation Checklist (No code included here)

Backend
- Create Profile types and a Registry loader (dev: local file; prod: AWS services)
- Implement Resolver with secret resolution and validation
- Implement Pool Manager keyed by `profile.id:dbName` with idle eviction
- Update API routes to accept `profile` and pipe through resolver + pool manager
- Prefix cache/rate-limit keys with `profile.id`
- Add CloudWatch client per profile

Frontend
- Add global Profile Selector in the navbar (single-select initially)
- Persist selection in URL query and localStorage
- Update data hooks to include `profile` in API calls
- Add Compare mode with multi-select and side-by-side rendering (phase 2)

DevOps/Sec
- Define Secrets Manager naming convention per environment
- IAM policies for secret reads
- Add docs for SSM tunnel scripts and local workflow

This plan is designed to integrate cleanly with the current app without breaking existing single-DB behavior and to scale to multi-DB monitoring in a controlled, incremental manner.
