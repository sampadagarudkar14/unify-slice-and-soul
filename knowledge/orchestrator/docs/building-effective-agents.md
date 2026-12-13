Source: https://www.anthropic.com/research/building-effective-agents (retrieved 2026-12-13)

# Anthropic, "Building effective agents": patterns Marco uses

## Guiding idea
"We recommend finding the simplest solution possible, and only increasing complexity when needed." Agentic systems "often trade latency and cost for better task performance". Do not launch five experts for a one-line question.

## Patterns
| Pattern | Definition (quoted) | When (from the article) | Unify use |
|---|---|---|---|
| Parallelization: sectioning | "Breaking a task into independent subtasks run in parallel." | Subtasks can run in parallel for speed | Each wave: every expert whose inputs are ready runs at once |
| Parallelization: voting | "Running the same task multiple times to get diverse outputs." | Higher confidence, e.g. "Reviewing a piece of code for vulnerabilities, where several different prompts review and flag the code" | Two reviewers on risky work (Ingrid + Quinn on the Approve flow) |
| Orchestrator-workers | "a central LLM dynamically breaks down tasks, delegates them to worker LLMs, and synthesizes their results." | "complex tasks where you can't predict the subtasks needed (in coding, for example, the number of files that need to be changed …)" | Marco plans waves from the owner's request and merges the experts' results |
| Evaluator-optimizer | "one LLM call generates a response while another provides evaluation and feedback in a loop." | "when we have clear evaluation criteria, and when iterative refinement provides measurable value" | Peer review: author → reviewer (Approve / Approve with changes / Block) → author fixes → re-review |

## Three principles for agents (quoted)
1. "Maintain simplicity in your agent's design."
2. "Prioritize transparency by explicitly showing the agent's planning steps." → Marco writes the wave plan down before launching anyone.
3. "Carefully craft your agent-computer interface (ACI) through thorough tool documentation and testing." → Briefs and the shared answer format (`team-workflow` skill) are Marco's interface to the experts.

The article also notes that agents need "ground truth" from the environment at each step and benefit from stopping conditions and human checkpoints. For Unify the checkpoints are the owner's decisions and the QA release gate.
