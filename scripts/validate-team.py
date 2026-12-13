#!/usr/bin/env python3
"""Validate the Unify agent team structure.

Checks (based on the official Claude Code docs for subagents and skills,
https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/skills):
  * every .claude/agents/*.md starts with '---' on line 1 and has parseable YAML
  * required fields `name` and `description` exist; `name` has no ':' and does not start with '-'
  * only documented frontmatter fields are used (unknown fields are silently ignored by Claude Code)
  * `model` is a documented alias and matches docs/agent-brains.md
  * every skill listed in `skills:` exists as .claude/skills/<skill>/SKILL.md with a description
  * every agent has knowledge/<name>/ with README.md, a non-empty docs/ and a non-empty examples/
  * every agent body contains a "Before you answer" section
  * no empty files under .claude/ or knowledge/
  * no obvious credential patterns anywhere in those folders

Run from the repository root:  python3 scripts/validate-team.py
Exit code 0 = all checks passed, 1 = at least one problem.
"""
import pathlib
import re
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
AGENTS = ROOT / ".claude" / "agents"
SKILLS = ROOT / ".claude" / "skills"
KNOWLEDGE = ROOT / "knowledge"
BRAINS = ROOT / "docs" / "agent-brains.md"

AGENT_FIELDS = {
    "name", "description", "tools", "disallowedTools", "model", "permissionMode",
    "maxTurns", "autoCompactWindow", "skills", "mcpServers", "hooks", "memory",
    "background", "omitClaudeMd", "effort", "isolation", "color", "initialPrompt",
    "experimental",
}
SKILL_FIELDS = {
    "name", "description", "when_to_use", "argument-hint", "arguments",
    "disable-model-invocation", "user-invocable", "allowed-tools", "disallowed-tools",
    "model", "effort", "context", "agent", "background", "hooks", "paths", "shell",
    "metadata", "license", "compatibility",
}
MODEL_ALIASES = {"opus", "sonnet", "haiku", "fable", "inherit"}
SECRET_PATTERNS = [
    re.compile(r"sk-ant-[A-Za-z0-9_-]{16,}"),
    re.compile(r"github_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"ghp_[A-Za-z0-9]{30,}"),
    re.compile(r"sb_secret_[A-Za-z0-9_-]{10,}"),
    re.compile(r"eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}"),
]

problems: list[str] = []


def split_frontmatter(path: pathlib.Path):
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        problems.append(f"{path.relative_to(ROOT)}: opening '---' is not the first line")
        return None, text
    end = text.find("\n---", 4)
    if end == -1:
        problems.append(f"{path.relative_to(ROOT)}: no closing '---'")
        return None, text
    try:
        data = yaml.safe_load(text[4:end]) or {}
    except yaml.YAMLError as exc:
        problems.append(f"{path.relative_to(ROOT)}: YAML does not parse: {exc}")
        return None, text
    return data, text[end + 4:]


def brains_models() -> dict[str, str]:
    models = {}
    if not BRAINS.exists():
        problems.append("docs/agent-brains.md is missing")
        return models
    for line in BRAINS.read_text(encoding="utf-8").splitlines():
        m = re.match(r"\|\s*`([a-z0-9-]+)`\s*\|[^|]*\|\s*(opus|sonnet|haiku|fable)\b", line)
        if m:
            models[m.group(1)] = m.group(2)
    return models


def check_skills() -> set[str]:
    names = set()
    if not SKILLS.is_dir():
        problems.append(".claude/skills/ is missing")
        return names
    for skill_dir in sorted(p for p in SKILLS.iterdir() if p.is_dir()):
        skill_md = skill_dir / "SKILL.md"
        if not skill_md.exists():
            problems.append(f"{skill_dir.relative_to(ROOT)}: SKILL.md missing")
            continue
        data, body = split_frontmatter(skill_md)
        if data is None:
            continue
        unknown = set(data) - SKILL_FIELDS
        if unknown:
            problems.append(f"{skill_md.relative_to(ROOT)}: unknown fields {sorted(unknown)}")
        if not data.get("description"):
            problems.append(f"{skill_md.relative_to(ROOT)}: no description")
        if data.get("disable-model-invocation") is True:
            problems.append(f"{skill_md.relative_to(ROOT)}: disable-model-invocation prevents preloading into agents")
        if len(body.splitlines()) > 500:
            problems.append(f"{skill_md.relative_to(ROOT)}: body over 500 lines")
        names.add(data.get("name") or skill_dir.name)
        names.add(skill_dir.name)
    return names


def main() -> int:
    skill_names = check_skills()
    expected_models = brains_models()
    agents = sorted(AGENTS.glob("*.md")) if AGENTS.is_dir() else []
    if not agents:
        problems.append(".claude/agents/ has no agent files")
    seen = set()
    rows = []
    for path in agents:
        data, body = split_frontmatter(path)
        if data is None:
            continue
        rel = path.relative_to(ROOT)
        name = data.get("name")
        if not name or not data.get("description"):
            problems.append(f"{rel}: missing name or description")
            continue
        if ":" in name or name.startswith("-") or len(name) > 256:
            problems.append(f"{rel}: invalid name {name!r}")
        if name in seen:
            problems.append(f"{rel}: duplicate name {name}")
        seen.add(name)
        unknown = set(data) - AGENT_FIELDS
        if unknown:
            problems.append(f"{rel}: unknown fields {sorted(unknown)} (Claude Code ignores them)")
        model = data.get("model")
        if model not in MODEL_ALIASES and not str(model).startswith("claude-"):
            problems.append(f"{rel}: model {model!r} is not a documented alias or model ID")
        if name in expected_models and expected_models[name] != model:
            problems.append(f"{rel}: model {model} != {expected_models[name]} in docs/agent-brains.md")
        if name not in expected_models:
            problems.append(f"{rel}: {name} is not listed in docs/agent-brains.md")
        skills = data.get("skills") or []
        for s in skills:
            if s not in skill_names:
                problems.append(f"{rel}: skill {s!r} not found in .claude/skills/")
        if "before you answer" not in body.lower():
            problems.append(f"{rel}: no 'Before you answer' section")
        kdir = KNOWLEDGE / name
        for sub in ("docs", "examples"):
            d = kdir / sub
            if not d.is_dir() or not any(f.is_file() for f in d.rglob("*")):
                problems.append(f"knowledge/{name}/{sub}/ missing or empty")
        if not (kdir / "README.md").exists():
            problems.append(f"knowledge/{name}/README.md missing")
        rows.append((name, model, len(skills)))
    for name in expected_models:
        if name not in seen:
            problems.append(f"docs/agent-brains.md lists {name} but no agent file defines it")

    for base in (ROOT / ".claude", KNOWLEDGE):
        if not base.exists():
            continue
        for f in base.rglob("*"):
            if f.is_file():
                if f.stat().st_size == 0:
                    problems.append(f"{f.relative_to(ROOT)}: empty file")
                try:
                    text = f.read_text(encoding="utf-8")
                except UnicodeDecodeError:
                    continue
                for pat in SECRET_PATTERNS:
                    if pat.search(text):
                        problems.append(f"{f.relative_to(ROOT)}: looks like a credential ({pat.pattern})")

    print(f"Agents: {len(rows)}  Skills: {len([p for p in SKILLS.iterdir() if p.is_dir()]) if SKILLS.is_dir() else 0}")
    for name, model, n in rows:
        print(f"  {name:38s} model={model:7s} skills={n}")
    if problems:
        print(f"\n{len(problems)} problem(s):")
        for p in problems:
            print("  -", p)
        return 1
    print("\nAll checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
