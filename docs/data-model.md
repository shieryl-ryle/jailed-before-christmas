# Data Model — {{PROJECT_NAME}}

> **Status:** {{Draft v0.1}} · **Date:** {{YYYY-MM-DD}} · **Owner:** {{name}}
> **Traces back to:** [PRD](prd.md), [System Design](system-design.md), [Methods](methods.md)
> Owns: entities, tables/collections, columns, enums, relationships. Code that defines the schema
> must match this doc; when they disagree, fix one in the same change.

## 0. How to read this doc
{{One paragraph: where the schema lives in code (e.g. `src/db/schema.py`), how migrations run.}}

## 1. Conventions
- Primary keys: {{uuid / text ID with prefix, e.g. `acc_001`}}
- Timestamps: {{timezone-aware, UTC stored}}
- Money: {{integer minor units or decimal + currency column — never float}}
- Enums: defined once in {{path}}; never rename or remove a live value.
- Deletion: {{soft delete / hard delete / cascade rules}}

## 2. Entity-relationship overview
```
{{Account 1──* Transaction *──1 Account
Account *──* Device}}
```

## 3. Enums
| Enum | Values | Used by |
|---|---|---|
| {{status}} | {{a, b, c}} | {{table.column}} |

## 4. Tables / entities

### `{{entity}}`
{{One-line purpose; which F-### / BR-### it serves.}}

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | {{uuid}} | no | {{…}} | PK |

**Constraints / indexes:** {{unique, FK on-delete behaviour and why}}

## 5. Deliberately not modeled
{{Things that look like they need a table but don't, and why.}}

## 6. Known gaps / follow-ups
| Gap | Impact | Follow-up |
|---|---|---|
| {{…}} | {{…}} | {{TASK-### / ADR-###}} |
