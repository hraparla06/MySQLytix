# Migrate AI Provider to AWS Bedrock (Claude Sonnet) – Design Plan

Status: Proposal
Owner: You
Last updated: 2025-08-11
Scope: Replace SageMaker/Qwen2.5 usage with AWS Bedrock + Claude Sonnet (Anthropic) without breaking existing APIs, with an easy rollback path.

## 1) Objective

Move query optimization from SageMaker (Qwen2.5) to Bedrock (Claude Sonnet) for stronger coding/analysis quality while preserving current app behavior and types.

## 2) Current State (SageMaker)

Files involved:
- `lib/ai/sagemaker-optimizer.ts`
  - Uses `@aws-sdk/client-sagemaker-runtime` `InvokeEndpoint`
  - Qwen-specific prompt with `<|im_start|>` tags
  - Payload `{ inputs, parameters: { max_new_tokens, temperature, top_p, stop } }`
  - Parses `generated_text` and then runs section/score extraction
- `app/api/ai/sagemaker-optimization/route.ts`
  - Imports `sagemakerOptimizer` singleton
  - POST: returns AIOptimizationResponse; GET: health check
- `hooks/use-ai-optimization.ts`
  - Imports `AIOptimizationResponse` type from sagemaker file

Constraints:
- Env-driven: `AWS_REGION`, `AWS_PROFILE`, `SAGEMAKER_ENDPOINT_NAME`, `AI_MAX_TOKENS`, `AI_TEMPERATURE`
- Response format consumed by UI: `AIOptimizationResponse`

## 3) Target Architecture (Bedrock Claude)

Introduce a provider abstraction and add a Bedrock-backed implementation.
- Keep a common interface/types for input/output (no UI change)
- Select provider by env (`AI_PROVIDER=bedrock|sagemaker`)
- Use Bedrock Runtime SDK (`@aws-sdk/client-bedrock-runtime`) with `InvokeModel`
- Switch prompt format from Qwen tags to Anthropic Claude "messages" schema

Recommended layout:
- `lib/ai/types.ts` – shared types (AIRecommendation, AIOptimizationResponse, etc.)
- `lib/ai/bedrock-optimizer.ts` – Bedrock Claude provider
- `lib/ai/sagemaker-optimizer.ts` – keep as legacy provider
- `lib/ai/provider.ts` – provider factory reads `AI_PROVIDER`
- `app/api/ai/optimization/route.ts` – unified endpoint that calls factory
- Keep `app/api/ai/sagemaker-optimization/route.ts` temporarily for backward compatibility (returns 301 or calls factory internally)

## 4) Bedrock SDK and Model

- SDK: `@aws-sdk/client-bedrock-runtime`
- Client: `new BedrockRuntimeClient({ region, credentials })` (use same `fromIni|fromEnv` strategy)
- Operation: `InvokeModel`
- Model ID: set `BEDROCK_MODEL_ID` (e.g., `anthropic.claude-3-5-sonnet-20240620-v1:0`). Confirm in AWS Console for your region.
- Region: pick a Bedrock region where the model exists (commonly `us-east-1` or `us-west-2`).

IAM permissions:
- `bedrock:InvokeModel` (and optionally `bedrock:InvokeModelWithResponseStream` if streaming later)
- Scope to specific model or all Anthropic models per policy

## 5) Prompt Design (Claude "messages" schema)

Replace Qwen chat tags with Claude messages:
- System message: "You are a senior MySQL DBA..."
- User message: include SQL, database, context, EXPLAIN JSON, and explicit instructions (same structure you already compose)

Example payload body (Bedrock Claude messages):
```json
{
  "anthropic_version": "bedrock-2023-05-31",
  "messages": [
    { "role": "system", "content": [ { "type": "text", "text": "You are a senior MySQL DBA with 15+ years of experience optimizing high-performance databases." } ] },
    { "role": "user", "content": [ { "type": "text", "text": "Analyze this MySQL query...\n\n## Query Information\n- SQL: SELECT ...\n- Database: db_name\n- Execution Time: 120ms\n- Rows Examined: 1,024\n- Frequency: 3/min\n\n## EXPLAIN Plan Analysis\n[ ...json... ]\n\nPlease provide: 1) Performance Assessment (0-100), 2) Critical Issues, 3) Optimization Recs (SQL), 4) Business Impact, 5) Implementation Priority" } ] }
  ],
  "max_tokens": 2000,
  "temperature": 0.7,
  "top_p": 0.9,
  "stop_sequences": []
}
```
Notes:
- Map `AI_MAX_TOKENS` to `max_tokens` (consider capping to control latency/cost)
- Keep `temperature`, `top_p`; `stop_sequences` optional
- Avoid sending very large EXPLAIN; truncate or summarize if needed

## 6) Response Parsing

Bedrock Claude messages response shape (simplified):
```json
{
  "id": "...",
  "model": "anthropic.claude-3-5-sonnet-...",
  "content": [ { "type": "text", "text": "...full analysis text..." } ],
  "usage": { "input_tokens": 123, "output_tokens": 456 }
}
```
Parsing plan:
- Extract `const text = response.content?.[0]?.text || ''`
- Feed `text` into existing `parseAIResponse(...)` logic (score, sections, etc.)
- Attach usage to metadata if desired

## 7) Environment Variables

Add:
- `AI_PROVIDER=bedrock`
- `BEDROCK_MODEL_ID=anthropic.claude-3-5-sonnet-20240620-v1:0` (verify version/region)

Reuse:
- `AWS_REGION`, `AWS_PROFILE`
- `AI_MAX_TOKENS`, `AI_TEMPERATURE`

Remove (for Bedrock path only):
- `SAGEMAKER_ENDPOINT_NAME`

## 8) API and Health Endpoints

Unify under `/api/ai/optimization`:
- `POST /api/ai/optimization` – calls provider factory and returns `AIOptimizationResponse`
- `GET /api/ai/optimization` – health: `{ status, provider, model, timestamp }`

Compatibility strategy:
- Keep `/api/ai/sagemaker-optimization` for one release cycle
  - Option A: Respond with 301 and location `/api/ai/optimization`
  - Option B: Proxy internally to the provider factory

## 9) Error Handling & Safety

- Map Bedrock errors: 4xx (validation/safety), 429 (throttling), 5xx (service)
- Include safe fallbacks from existing `getFallbackResponse`
- Consider safety filter messages; surface actionable detail without leaking full provider errors to clients
- Retries/backoff for transient errors (respect Bedrock rate limits)

## 10) Performance & Cost

- Token limits: cap `max_tokens` (e.g., 1500–2500) to target sub-second to a few seconds latencies
- Use existing caching layer to dedupe repeated analyses
- Optionally enable streaming later via `InvokeModelWithResponseStream` for faster TTFB
- Log usage tokens (from response.usage) to monitor cost

## 11) Security

- No secrets in code; use IAM with `fromIni`/`fromEnv`
- Restrict Bedrock permissions per environment
- Do not log request bodies containing sensitive SQL if not necessary; scrub before logging

## 12) Testing Plan

Unit
- Build body for Claude from given request; ensure required fields
- Parse typical responses and edge cases (empty, safety, truncated)

Integration
- Dry-run with a small query and real Bedrock model in a dev account
- Validate health endpoint output and latency logs

E2E
- Exercise UI path that calls optimization; confirm sections/score render without UI changes
- Compare outputs vs SageMaker on a few known queries

## 13) Rollout & Rollback

Rollout
- Deploy provider factory + new endpoint
- Flip `AI_PROVIDER=bedrock` in `.env.local`/secrets
- Monitor logs for errors, latency, and token usage

Rollback
- Flip `AI_PROVIDER=sagemaker`
- Keep legacy SageMaker impl intact for immediate fallback

## 14) Documentation Updates

README
- Add Bedrock setup: env vars, IAM policy example, supported regions/models
- Note parameter name differences (`max_tokens` vs `max_new_tokens`)
- Update health and API endpoint references

Changelog
- Note provider abstraction, new endpoint, and deprecation plan for `sagemaker-optimization`

## 15) Implementation Checklist (no code yet)

Backend
- Create `lib/ai/types.ts` and move shared interfaces
- Add `lib/ai/bedrock-optimizer.ts` with Bedrock client, prompt builder, parser
- Add `lib/ai/provider.ts` to select provider via `AI_PROVIDER`
- Add `app/api/ai/optimization/route.ts` (POST/GET) using provider factory
- Keep `sagemaker-optimization` route temporarily (proxy or 301)

Config/IAM
- Set `AI_PROVIDER=bedrock`, `BEDROCK_MODEL_ID=...`, region with Claude support
- Grant `bedrock:InvokeModel` to runtime role or AWS profile

Frontend
- Update `hooks/use-ai-optimization.ts` to import types from `lib/ai/types`
- Point client to `/api/ai/optimization`

QA
- Validate on a sample of real queries; compare outputs; tune `max_tokens`/`temperature`

---
This plan preserves the current UI contract while enabling Claude Sonnet via Bedrock, with clear fallbacks and minimal risk.
