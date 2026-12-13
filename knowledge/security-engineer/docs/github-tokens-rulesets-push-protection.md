Source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens (retrieved 2026-12-13)
Also: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets and https://docs.github.com/en/code-security/concepts/secret-security/push-protection (both retrieved 2026-12-13)

# GitHub: fine-grained token, rulesets and push protection

## Fine-grained personal access tokens (verified)
- GitHub recommends fine-grained tokens over classic tokens "whenever possible". Personal access tokens act on behalf of yourself; "for long-lived integrations, you should use a GitHub App".
- Each fine-grained token is limited to resources owned by **a single user or organization** (the resource owner). Under *Repository access* choose **Only select repositories**; "Tokens always include read-only access to all public repositories on GitHub."
- Choose the minimal permissions. Creating or updating file contents needs **Contents: write**; editing `.github/workflows` additionally needs **Workflows** (from `docs/05-github-rest-api.md`, which cites the REST contents page). A token without Workflows cannot change CI.
- **Expiration:** infinite lifetimes are allowed unless an organization policy blocks them; GitHub "highly recommend[s] adding an expiration". The pre-fill URL parameter `expires_in` accepts 1–366 or `none` and defaults to 30 days. Tokens unused for a year are removed automatically.
- A user can create at most **50** fine-grained tokens. Outside collaborators can only use classic tokens on organization repositories.

**Unify (DR-06):** one fine-grained token, resource owner = the owner's account, only `sampadagarudkar14/unify-slice-and-soul`, Contents: Read and write, no Workflows, 90-day expiry, stored only as the Netlify secret `GITHUB_TOKEN`.

## Rulesets (verified)
- Rulesets are available in **public** repositories on GitHub Free, and in public **and private** repositories on GitHub Pro, Team and Enterprise Cloud.
- **Push rulesets** (restrict file paths, path length, extensions, file size) are available on **GitHub Team** for private and internal repositories. They block pushes by path even if the client is compromised.
- Up to 75 rulesets per repository. Rulesets layer with branch protection; the most restrictive version of a rule wins. Bypass can be granted to roles, teams or GitHub Apps.
- Consequence for Unify: mirroring the agent deny-list as a push ruleset needs the Team plan (or a public repo for branch rulesets). On a private repo under a personal Free account, **neither** is available, so the path policy in the function is the only path guard. The repository's visibility and plan are **Not verified**.
- With DR-05 (Approve commits straight to `main`), a "require pull request" rule on `main` would block the Agents page itself, so it cannot be enabled unless the token's identity is on the bypass list. Exact bypass behaviour for a personal token is **Not verified**.

## Push protection (verified)
- Push protection blocks pushes containing secrets **before** they reach the repository. Requests to the REST API are a listed push surface; which secret types are blocked per surface did not render in the scrape (**Not verified**).
- **Repository** push protection requires GitHub Secret Protection, is **off by default**, and is enabled by a repo admin or org owner. Anyone with write access can bypass it by giving a reason; each bypass creates an alert, an audit-log entry and an email.
- **User** push protection is on by default but only stops you pushing secrets to **public** repositories.
- Because the agent token commits through the REST API, Unify must not rely on push protection alone: the function's own secret scan (`../examples/path-policy/`) runs first.

## Checklist for a security review
1. Token: one repo, Contents only, expiry set, stored as a Netlify secret, rotation date recorded.
2. Nothing in the repo or in a proposal matches a secret pattern.
3. Ruleset availability confirmed against the actual plan and visibility before it is promised to the owner.
