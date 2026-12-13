Source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview (via docs/04-claude-api.md, retrieved 2026-12-13)

# Claude API: structured outputs and tool use for menu recommendations

## VERIFIED (official docs)
- Two complementary features: **JSON outputs** via `output_config.format` (`type: "json_schema"`, a JSON Schema) and **strict tool use** (`strict: true` on a tool) which guarantees tool names and inputs match the schema. They can be used together.
- Claude returns the JSON in the response's text content block. SDK helpers (`messages.parse()`) can transform and validate a schema.
- The older `output_format` parameter moved to `output_config.format`; beta headers are no longer required (`output_format` is deprecated).
- **Supported schema features:** basic types, `enum`/`const` (strings, numbers, booleans, nulls), `anyOf`, `allOf` (with limits), `$ref`/`$defs`, `default`, `required`, `additionalProperties` (must be `false` for objects), some string formats, array `minItems` of 0 or 1.
- **Not supported:** recursive schemas, `oneOf`, `not`, numeric constraints (`minimum`, `maximum`, `multipleOf`), string length (`minLength`, `maxLength`), array constraints beyond `minItems` 0/1, external `$ref`. Unsupported features return HTTP 400.
- Limits per request: 20 strict tools, 24 optional parameters, 16 union-type parameters; schemas that are too complex return 400 "Schema is too complex for compilation" (180 s compile timeout).
- First use of a schema adds latency while the grammar compiles; compiled grammars are cached 24 hours from last use. Changing `output_config.format` invalidates the prompt cache for that thread.
- **Schema compliance can still fail:** `stop_reason: "refusal"` (200 status, billed, output may not match the schema) and `stop_reason: "max_tokens"` (output may be cut off). A property asking for step-by-step reasoning can cause a `reasoning_extraction` refusal: ask for a short explanation instead.
- **Enum casing is not guaranteed**: a value may differ from the schema only in capitalisation. Compare case-insensitively.
- Incompatible with citations (400) and with message prefilling.
- Data: prompts and outputs are not stored; only the schema is cached (up to 24 h). Don't put personal data in schema names, enum values or patterns.
- From docs/04 (same retrieval date): Claude is called only server-side from Netlify Functions; `tool_choice` forced modes return 400 on Opus 5.5, so use `auto` + `strict: true` for tools; always set `max_tokens`; check `stop_reason` before reading `content`.

## Applied to Unify recommendations (PROPOSED)
- One non-streaming call per "What should I order tonight?" request, from a Netlify Function, with `output_config.format` = `{ recommendations: [{ item_id, reason }] }`. Model per docs/04 decision: Haiku 5.5 (cost) or Sonnet 5.5 (quality), owner to decide.
- Input context: the caller's own order history summary (IDs and counts, no free text), current menu IDs with tags, stated dietary flags, and a weather summary from Open-Meteo (show "Weather data by Open-Meteo.com" next to any weather-based reason, CLAUDE.md rule 5).
- The model never sets prices. The post-processor (`../examples/recommendations.mjs`) keeps only real, available, diet-compatible menu IDs, de-duplicates, caps the count (because `maxItems` is not supported), trims reasons (because `maxLength` is not supported), takes name and price from the menu row, and falls back to non-AI popular items on refusal, `max_tokens`, invalid JSON or an empty result (docs/04 §6 "Provider outage" fallback).
- Treat order notes and any user text as untrusted (prompt injection, docs/04 §3, docs/09).
