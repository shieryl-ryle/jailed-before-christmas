---
version: alpha
name: {{PROJECT_NAME}}
description: >-
  {{One or two sentences: what the product feels like and the platform / design width target.}}
colors:
  primary: "{{#hex}}"
  on-primary: "{{#hex}}"
  surface: "{{#hex}}"
  ink: "{{#hex}}"
  ink-muted: "{{#hex}}"
  line: "{{#hex}}"
  accent: "{{#hex}}"
  danger: "{{#hex}}"
  success: "{{#hex}}"
typography:
  display:
    fontFamily: {{font}}
    fontSize: {{2rem}}
    fontWeight: {{600}}
    lineHeight: {{1.2}}
  body:
    fontFamily: {{font}}
    fontSize: {{1rem}}
    fontWeight: {{400}}
    lineHeight: {{1.5}}
  label:
    fontFamily: {{font}}
    fontSize: {{0.875rem}}
    fontWeight: {{500}}
    lineHeight: {{1.4}}
---

# Design — {{PROJECT_NAME}}

> Owns: visual tokens and component rules for the UI. Agents building screens read this before
> writing styles. Token names above are the source of truth — code uses the names, not raw hex.

## Overview
{{Mood in 3–5 words, the reference it borrows from, and the one thing the design must make
obvious to the user.}}

## Colors
| Token | Use for | Never use for |
|---|---|---|
| `primary` | {{main actions}} | {{…}} |
| `danger` | {{destructive / risk states}} | {{decoration}} |

Contrast: text tokens meet WCAG AA on their intended surfaces.

## Typography
{{When to use display vs body vs label; max line length.}}

## Layout
{{Grid, spacing scale (e.g. 4/8/16/24/32), design width, breakpoints.}}

## Elevation & Depth
{{Shadows / borders used, and when.}}

## Shapes
{{Corner radii per component type.}}

## Components
| Component | Variants | States | Notes |
|---|---|---|---|
| Button | primary / secondary / danger | default / hover / disabled / loading | {{…}} |

## Do's and Don'ts
- **Do:** {{…}}
- **Don't:** {{…}}

## Open decisions
| # | Decision | Owner |
|---|---|---|
| D1 | {{…}} | {{…}} |
