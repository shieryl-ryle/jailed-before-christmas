# OPS — Operations & Observability Runbook — {{PROJECT_NAME}}

> **Status:** {{Draft v0.1}} · **Date:** {{YYYY-MM-DD}} · **Owner:** {{name}}
> **Scope:** keep the deployed app running and give a clear recovery path. Architecture lives in
> [System Design](system-design.md); provider decisions in [ADRs](adr/).

## Deploy
| Environment | URL | How to deploy | Who can deploy |
|---|---|---|---|
| Production / demo | {{…}} | `{{deploy command}}` | {{…}} |

**Deploy checklist:** tests green → deploy → open the public URL in a clean browser → run the
health check → walk the happy path once.

## Configuration & secrets
Secrets live in {{platform secret store / runtime service account}} and local `.env` files that are
git-ignored. **Never commit values.**

| Name | Where | Purpose |
|---|---|---|
| `{{ENV_VAR}}` | {{platform, local}} | {{…}} |

**Identity & permissions (least privilege):**
| Identity | Roles (exact, never owner/editor/admin) | Why |
|---|---|---|
| {{runtime service account}} | {{…}} | {{…}} |

**Rotation:** regenerate in the provider console → update the secret store → redeploy. If a secret
ever lands in git history, rotate immediately — deleting the commit is not enough.

## Observability
- **Logs:** {{where, retention}} — never log prompts, personal data, or secrets.
- **Health check:** `{{GET /health}}` — what it verifies, without calling paid APIs.
- **AI calls:** record purpose, model, latency, ok/error — no prompt content.

**Signals that matter:**
| Signal | Source | Healthy |
|---|---|---|
| {{error rate / latency / AI timeout rate}} | {{…}} | {{threshold}} |

## Alerts & thresholds
| Alert | Condition | Notifies | Note |
|---|---|---|---|
| Budget | {{…}} | {{…}} | Budget alerts notify; they do not cap spend |

## Runbook — common incidents
| Symptom | Likely cause | Fix |
|---|---|---|
| {{AI requests fail}} | {{quota / region / permission}} | {{…}} |
| {{deploy fails with permission error}} | {{build identity lacks a role}} | {{grant the specific role; never Owner}} |

## Backup & recovery
{{What state exists, how it's backed up, how to restore; "stateless — redeploy" is a valid answer.}}

## If the project outlives the event
{{What must change for real users: auth, data governance, monitoring, cost limits.}}
