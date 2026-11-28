# SAD — Subagents Document — {{PROJECT_NAME}} build crew

> **Purpose:** the small roster of build-time AI agents. Each entry materializes into
> `.claude/agents/<name>.md` (Claude Code; other tools such as Cursor can read the same files).
> Add or change an agent here first, then update its file (`add-subagent` skill).

## Roster rules (anti-sprawl)
- Keep the roster small ({{3–6}} agents). Each agent justifies its slot by one of:
  **repeated-spawn** (the task recurs), **context-offload** (it needs lots of reading the main
  session shouldn't hold), or **guardrail-enforcement** (it checks rules independently).
- Least privilege: reviewers and runners are read-only (no Edit/Write).
- Descriptions start with "Use when / before / after …" and must not overlap.
- Model tiers are recommendations (fast · balanced · deep); files use `model: inherit` unless
  there is a reason to pin one.

**Rejected agents:**
| Candidate | Why rejected |
|---|---|
| {{e.g. database agent}} | {{schema written once; api-builder owns it}} |

## Agent entries

### rules-reviewer
- **Justification:** guardrail-enforcement
- **Tools:** Read, Grep, Glob, Bash (read-only git)
- **Checks:** PRD BR-### list; secrets; server-side access control; owning-doc updates.
- **Output:** `file:line — BR-### — fix`, or "no violations" + what was checked.

### test-runner
- **Justification:** repeated-spawn
- **Tools:** Read, Grep, Glob, Bash
- **Runs:** gates in QA §1. **Never** edits code to make tests pass.

### design-reviewer
- **Justification:** guardrail-enforcement + repeated-spawn (every wireframe and visual-design
  round); reviews independently of the session that drew the frames. Drop it if the project has
  no UI or no Figma.
- **Tools:** Read, Grep, Glob, Figma MCP read-only (`create_session`, `get_metadata`,
  `get_screenshot`, `get_variable_defs`, `whoami`); never `use_figma`
- **Checks:** PRD goals, personas, BR-### visible in UI; Sitemap screen/state coverage; User Flow
  walkthrough and edge cases; DESIGN.md wording list; owner design decisions.
- **Output:** verdict · findings `Section › Frame — severity — source — issue — fix` · coverage
  counts · what's working.

### {{builder-agent, e.g. ui-builder / api-builder / ai-engineer}}
- **Justification:** {{…}}
- **Tools:** {{Read, Grep, Glob, Edit, Write, Bash}}
- **Owns (write scope):** `{{paths}}`
- **Inputs:** {{docs by path}}
- **Caution:** {{what it must not do; verify framework APIs against pinned docs}}
- **Done when:** {{observable stop condition}}

## Materialization
| Agent | File | In sync? |
|---|---|---|
| rules-reviewer | `.claude/agents/rules-reviewer.md` | ✅ |
| test-runner | `.claude/agents/test-runner.md` | ✅ |
| design-reviewer | `.claude/agents/design-reviewer.md` | ✅ |
