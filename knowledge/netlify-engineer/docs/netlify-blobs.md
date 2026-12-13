Source: https://docs.netlify.com/build/data-and-storage/netlify-blobs/ (retrieved 2026-12-13)

# Netlify Blobs

Re-read on 2026-12-13.

- Key/value store "optimized for frequent reads and infrequent writes", with namespaces called stores. `getStore` is site-wide and persists across deploys; `getDeployStore` is scoped to one deploy.
- In functions, edge functions and build plugins, `siteID`, `deployID` and `token` are set for you.
- **Consistency:** default is **eventual**. "When a blob is added, it becomes globally available immediately. Updates and deletions are guaranteed to be propagated to all edge locations within 60 seconds." Opt into `consistency: "strong"` per store (`getStore({ name, consistency: "strong" })`) or per read (`store.get(key, { consistency: "strong" })`), at the cost of slower reads. The CLI always uses strong consistency.
- "If multiple write calls to the same key are issued, the last write wins."
- Conditional writes: `set(key, value, { metadata, onlyIfMatch, onlyIfNew })`. `onlyIfMatch` succeeds only if the entry exists and its ETag matches, which gives compare-and-set.
- **Region trap:** site-wide stores default to `us-east-2` "regardless of your functions region". Pass `region` explicitly on every `getStore` call. Changing a store's region does not move existing data.
- Size limits (from `docs/03` §1): object 5 GB, metadata 2 KB, key 600 bytes, store name 64 bytes.

## Unify usage
| Use | Fit | Why |
|---|---|---|
| Weather cache keyed by rounded lat/lon | Good, eventual | ≤60 s staleness is fine |
| Cached recommendations per menu version | Good, eventual | Immutable per key |
| Rate-limit or token counters | **No** | No atomic increment, last-write-wins; use Supabase (`docs/09-security.md` §3.4) |
| Audit log of record | **No** | No queries, last-write-wins; use the Supabase audit table |
| Agent proposal state | **No** | Needs transactions; use Supabase |
