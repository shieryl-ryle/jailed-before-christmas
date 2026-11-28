# Sitemap — screens, IA, routes, access — {{PROJECT_NAME}}

> **Purpose:** the static half of the UX map: what screens exist, where they live, who can reach
> them. Movement between screens lives in [User Flow](user-flow.md).
> **Traces back to:** [PRD](prd.md) (`F-###`) · **Status:** {{Draft v0.1}} · **Date:** {{YYYY-MM-DD}}

## 1. Navigation model
{{Tabs / sidebar / single page / wizard. One paragraph + why (link ADR if contested).}}

## 2. Screen inventory
IDs: `S-001…` main screens · `S-09x` error/blocked states · `S-1xx` dialogs/sheets.

| ID | Screen | Purpose (one line) | Serves | Entry points | Auth | Required states |
|---|---|---|---|---|---|---|
| S-001 | {{…}} | {{…}} | F-### | {{…}} | Public / Session / Role | idle / loading / empty / error |

## 3. Information architecture
```
{{Home
 ├─ Section A
 │   └─ Detail
 └─ Settings}}
```

## 4. Route table
| Route | Screen | Params | Auth | Method(s) | Indexable | Notes |
|---|---|---|---|---|---|---|
| `{{/path}}` | S-001 | {{—}} | {{Public}} | {{—}} | {{yes/no}} | |

## 5. Access boundaries
| Zone | Screens | Who gets in | Enforced where | On denial |
|---|---|---|---|---|
| Public | {{…}} | Anyone | n/a | n/a |
| {{Session / Role}} | {{…}} | {{…}} | {{server check, not UI only}} | {{redirect / S-09x}} |

## 6. Entry points from outside
{{Deep links, QR codes, emails, shared URLs — and what each opens.}}

## 7. Responsive / platform variants
{{Design width target, breakpoints, anything that differs on desktop vs mobile.}}

## 8. Not in the map
{{Screens deliberately not built, and why.}}

## 9. Open questions
| # | Question | Owner |
|---|---|---|
| Q1 | {{…}} | {{…}} |

## Self-check
- [ ] Every P0 `F-###` is served by at least one screen.
- [ ] Every screen lists its required states.
- [ ] Every non-public zone is enforced on the server.
