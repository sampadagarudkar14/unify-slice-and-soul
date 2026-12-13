Source: https://vitest.dev/guide/mocking (retrieved 2026-12-13)

# Vitest: mocking for unit tests

- Utilities live on `vi` (import from `vitest`, or global if `globals` is enabled).
- **Always clear or restore mocks** between tests (`mockReset` docs) so state doesn't leak.
- Functions: `vi.fn()`, `vi.spyOn(obj, 'method').mockImplementation(...)`.
- Modules: `vi.mock('./mod.js', () => ({ method: vi.fn() }))`. `vi.mock` is **hoisted** to the top of the file and runs before imports. Partial mocks use `importOriginal`. A module mock only changes *external* access: a function inside the module calling another one keeps the original.
- Globals: assign to `globalThis` or use `vi.stubGlobal(name, value)`. `vi.stubGlobal` does **not** reset automatically unless `unstubGlobals` is enabled or `vi.unstubAllGlobals()` is called. This is how to stub `fetch`.
- Env: `vi.stubEnv` + `unstubEnvs` config (or `vi.unstubAllEnvs()`).
- Dates/timers: `vi.setSystemTime(date)`, `vi.useFakeTimers()`, reset with `vi.useRealTimers()`.
- `vi.spyOn` on module exports doesn't work in Browser Mode.
- Dedicated guides exist for requests, timers, file system, classes (linked from the page; not re-read).

## Unify conventions (PROPOSED)
- Vitest for unit tests of Netlify Function helpers and UI logic once the stack is chosen (DR-08 is OPEN; Vitest fits the recommended Vite stack). Install and config are **Not verified** here because nothing may be installed at this stage.
- Inject `fetch` as a parameter where possible (see `../examples/approve-flow-mock/`); otherwise `vi.stubGlobal('fetch', vi.fn(...))` plus `vi.unstubAllGlobals()` in `afterEach`.
- The worked examples in this folder use Node's built-in `node:test` with the same ideas, because no packages may be installed yet. The tests port to Vitest by replacing `node:test`/`node:assert` with `vitest`'s `test`/`expect`.
