# Demo script — {{PROJECT_NAME}}

> {{One-line story of the demo.}} Walks the PRD happy path using the seeded data in
> [`seed/README.md`](../seed/README.md), so every beat is something the audience can actually watch.
> **Length:** {{3:00}} · **Presenter:** {{name}} · **URL:** {{deployed URL}}

## Before the demo (setup checklist)
1. {{Reset / reseed command}} — start from a known state.
2. Open the public URL in a **clean browser** (no cached login) and run the health check.
3. Warm up anything that cold-starts (first AI call, idle service) a minute before.
4. Rehearse every live input below against the **deployed** app at least once; know what the
   app shows if the AI call fails or times out.
5. Have the recorded backup video ready.

## The walkthrough
| Time | Beat | Screen | Do | Say (one line) | Proves |
|---|---|---|---|---|---|
| 0:00 | Problem | — | {{…}} | {{…}} | PRD §1 |
| {{0:25}} | {{…}} | S-### | {{…}} | {{…}} | F-### |

### 1. {{Beat name}}
{{Exact clicks / inputs, and the exact sentence to say.}}

## Live vs. seeded
| What the audience sees | Live or seeded? | Note |
|---|---|---|
| {{AI brief}} | Live | {{model call on stage}} |
| {{case data}} | Seeded | {{synthetic, labelled}} |

Anything cached or scripted is labelled as such on screen — never presented as live.

## If something breaks
| Failure | Fallback |
|---|---|
| {{AI timeout}} | {{show the readable error; continue with graph view; mention the recorded video}} |
