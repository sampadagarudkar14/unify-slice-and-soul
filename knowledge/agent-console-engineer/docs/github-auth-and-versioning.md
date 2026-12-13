Source: https://docs.github.com/en/rest/about-the-rest-api/api-versions (retrieved 2026-12-13)
Source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens (retrieved 2026-12-13, via docs/05-github-rest-api.md; not re-opened in this pass)

# GitHub: API version header and the fine-grained token

## 1. API version header (re-checked 2026-12-13)
- Send `X-GitHub-Api-Version: 2026-03-10` on every request. "Requests without the `X-GitHub-Api-Version` header will default to use the `2022-11-28` version."
- Supported versions today: `2026-03-10` (end of support not yet scheduled) and `2022-11-28` (end of support 10 March 2028).
- An unsupported version returns `410 Gone`. Before a version closes, responses carry `Deprecation` and `Sunset` headers.
- After a version closes, unversioned requests move to the next oldest supported version, so behaviour can change silently. Pinning the header avoids that.
- Other headers on every call: `Accept: application/vnd.github+json` and `Authorization: Bearer <token from process.env.GITHUB_TOKEN>`. Never log the token.

## 2. Fine-grained personal access token (DR-06)
Facts from `docs/05-github-rest-api.md` §2.5 (VERIFIED there on 2026-12-13; this page was not re-opened in this pass):
- One resource owner per token; can be limited to **only selected repositories**; fine-grained permissions such as Contents (write).
- Tokens always include read-only access to all public repositories.
- Expiry is chosen at creation; GitHub removes tokens unused for a year; at most 50 fine-grained tokens per user.
- GitHub recommends fine-grained over classic tokens and suggests a GitHub App for automations.

Unify settings (DR-06): repository `sampadagarudkar14/unify-slice-and-soul` only; Contents read/write; no Workflows; 90-day expiry; stored only as the Netlify secret `GITHUB_TOKEN`, entered by the owner.

## 3. Permissions needed by the Approve flow
| Call | Fine-grained permission |
|---|---|
| Get contents / get tree / get ref | Contents (read) |
| Create or update file contents | Contents (write) |
| Create tree, create commit, update ref | Contents (write) |
| Anything under `.github/workflows` | Workflows (write): **deliberately not granted** |
