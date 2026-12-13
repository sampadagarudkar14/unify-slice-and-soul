# Professor's guide: what the team must look like

Source: the course guide *Build any web or mobile app with your own AI agent team*, supplied by the owner on 2026-12-13 (worked example: Beach Day, https://beachday-agents.netlify.app/, source at https://github.com/fenago/BeachDay).

## The five pieces (guide §1)
1. **Agents:** one Markdown file each in `.claude/agents/`. It says who the expert is, which tools it may use and its rules. The guide's example frontmatter includes `name`, `description`, `model` and `skills`.
2. **Skills:** folders in `.claude/skills/`, each with a `SKILL.md` of team conventions ("how we deploy, how we commit, how we test"). Skills are shared.
3. **Knowledge folders:** `knowledge/<agent>/docs` holds notes from the official documentation with source links. `examples/` holds small code that was actually run.
4. **Brains:** the `model:` line. Opus for hard reasoning, sonnet for strong everyday work, haiku for small fast jobs. Each agent also gets a first name and a personality.
5. **Orchestrator:** the one agent the owner talks to. It plans the work in waves, launches every expert whose inputs are ready at the same time, passes results between experts and has them review each other.

## Required roles (guide §6 and §11)
Orchestrator, meta agent (`agent-builder`), software architect, API integration expert, mobile/PWA expert, security expert, agent-console engineer, `ui-designer-apple-liquid-glass` (persona **Sable**), `ux-designer-apple-hig` (persona **Wren**), QA engineer, Netlify engineer. In §11, `agent-builder` adds a **supabase-auth-engineer** with its own skills, knowledge folder and brain. Add other roles only if the app really needs them.

## Required content
- Step 7: build every agent as a project subagent and every skill as `.claude/skills/<skill>/SKILL.md`, and wire them with `skills:`. Add a `CLAUDE.md` that explains the team, says the orchestrator runs experts in parallel, and says agents hand work to each other through the orchestrator.
- Step 8: every agent gets `knowledge/<agent>/docs/` (official notes, each with its source link and retrieval date) and `examples/` (2 or 3 correct worked examples, run where possible), plus a README that says what to read when. Every agent file gets a **"Before you answer"** section: read every file in your knowledge folder first and prefer it over memory.
- Step 9: `docs/agent-brains.md` with the columns agent, name, model, why this model, personality and knowledge folder, and how the models map to API model IDs for the Agents page.
- Step 10: interview the architect, the API expert, the security expert and the mobile expert in a **new** session, using `@agent-<name>`.
- Hand in the `docs/`, `.claude/agents`, `.claude/skills`, `knowledge/` and `docs/agent-brains.md` folders and files, plus screenshots of the step-10 interviews and of one change made from the Agents page.
