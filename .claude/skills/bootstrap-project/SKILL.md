---
name: bootstrap-project
description: Use once, right after creating a repo from this starter template, or when the user says "set up this template" / "fill in the project docs". Interviews the user, picks which optional docs apply, chooses the stack from the requirements, applies the capabilities the PRD implies, and replaces every {{placeholder}} in AGENTS.md, docs/, and seed/.
---

# Bootstrap a project from the starter

1. Find every placeholder: search for `{{` across `AGENTS.md`, `docs/`, `seed/`, and `.claude/`
   (skip `.claude/skills/*/template.md` — those are templates on purpose). If the user pasted a
   brief, extract every answer from it first and only ask about gaps.
2. **Pick the doc set.** Show the Tier column of `docs/index.md` §0 and ask which optional docs
   apply (suggest based on the brief: has a UI? stores data? computes scores/thresholds? deployed?
   demo or pitch?). Delete the ones that don't apply, their rows in `docs/index.md`, and their
   lines in the AGENTS.md navigation table.
3. **Product first:** if the BRD was kept, run `write-brd`. Then, if `docs/prd.md` still has
   placeholders, run `write-prd`. Finish both before anything technical.
4. **Stack from requirements:** run `choose-stack` (it records an ADR and installs a matching
   pack, e.g. `packs/mobile-flutter/` — then ask the pack's open choices such as state
   management, routing, localization, and backend). If the user already decided the stack, still
   record it via `choose-stack` so the ADR and pack step happen. Keep `packs/` in the repo — it is
   inactive until installed and lets the project grow later.
   Then ask commands: install, dev, typecheck, test, e2e, deploy.
4b. **Capabilities:** read the PRD features and fill `docs/capabilities.md` §1 with every
   capability they imply (catalog §2). For each, apply what the catalog says (same procedure as
   `adapt-project` step 3) so rules, tests, and checks exist before building.
5. Fill the kept docs, in this order (each one reads the ones before it):
   `system-design.md` → `sitemap.md` → `user-flow.md` → `data-model.md` → `methods.md` (every
   threshold the PRD implies, marked [assumption] until sourced) → `qa-test-plan.md` (one TC per BR,
   per P0 feature, and per EQ) → `ops.md` → `DESIGN.md` → `seed/README.md` → `demo-script.md` →
   `pitch/`. Verify stack versions against official docs; mark any you could not verify
   `unverified`.
6. Fill `AGENTS.md` (overview from PRD §1, commands, stack-currency table).
7. Agents: add project-specific checks to `.claude/agents/rules-reviewer.md`, each tied to a
   BR-###. If the project needs builder agents, propose them in `docs/sad.md` (roster rules apply)
   and create them with `add-subagent` only after the user agrees.
8. **Toolbox:** from `docs/toolbox.md`, recommend tools for this stack — always Context7 and
   Superpowers; Playwright MCP if there's a web UI or deployed URL; agents-cli if it's an agent on
   Google Cloud; frontend-design if there are screens; the Dart & Flutter MCP server if the mobile
   pack was installed. Tell the user the install commands (they
   install on their machine; nothing is copied into the repo). If DESIGN.md was kept, run its
   linter. Set the "last checked" date in toolbox.md.
9. Fill dates in `docs/index.md` and `docs/adr/ADR-001-agentic-repo-structure.md`.
10. Seed `docs/implementation-plan.md` with 3–8 first tasks. If the project must be deployed, the
    first task is a deployed walking skeleton.
11. Re-search for `{{` and report anything left unfilled. Delete this skill folder if the user
    agrees it is no longer needed.
