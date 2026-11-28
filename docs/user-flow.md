# User Flow — journeys across the sitemap — {{PROJECT_NAME}}

> **Purpose:** the dynamic half of the UX map: how people move from arrival to value, what
> branches, and how paths break. Screens are defined in [Sitemap](sitemap.md) and only cited here.
> **Traces back to:** [PRD](prd.md) (`UJ-###`, `F-###`), [Sitemap](sitemap.md)
> **Status:** {{Draft v0.1}} · **Date:** {{YYYY-MM-DD}}

## 1. Flow inventory
| ID | Flow | Persona | Starts at | Ends at | Serves | Priority | Frequency |
|---|---|---|---|---|---|---|---|
| UF-001 | {{…}} | {{…}} | S-### | S-### | F-### (UJ-###) | Must-Have | {{once / weekly / frequent}} |

**Coverage:** {{every P0 F-### appears in at least one flow.}}

## 2. Happy path (primary)
{{The demo / core path as a chain: UF-001 → UF-002 → …, in one paragraph.}}

## 3. Alternate / secondary flows
{{Bullets for less common but supported paths.}}

## 4. Flow detail

### UF-001 — {{name}}
| Step | Screen | User does | System does | Success looks like |
|---|---|---|---|---|
| 1 | S-### | {{…}} | {{…}} | {{…}} |

**Branch points:** {{what happens if the user declines / cancels / lacks permission}}

## 5. Edge cases and breaks
| ID | Flow | Break | User sees | Recovery | Work lost? |
|---|---|---|---|---|---|
| EV-001 | UF-### | {{network fails / permission denied / timeout / empty data}} | {{…}} | {{…}} | {{No}} |

## 6. Instrumentation
| Event | Fired when | Properties (no personal data) | Used for |
|---|---|---|---|
| {{event_name}} | {{…}} | {{…}} | {{metric in PRD / Methods EQ-###}} |

## 7. Open questions
| # | Question | Owner |
|---|---|---|
| Q1 | {{…}} | {{…}} |

## Self-check
- [ ] Every flow starts and ends on a screen in the Sitemap.
- [ ] Every Must-Have flow has at least one edge case listed.
- [ ] No instrumentation event carries personal data.
