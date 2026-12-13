// Example Netlify Function file (modern syntax) for the Approve -> commit step.
// Shows: config.path, config.method, code-based rateLimit (cannot live in netlify.toml),
// and an env guard that fails closed. Auth and the GitHub commit are injected (see
// knowledge/agent-console-engineer/examples/ for those parts).
import { requireEnv, MissingEnvError } from './env-guard.mjs';

// The task brief asks this example to guard both Agents-page secrets. A real approve Function
// needs only GITHUB_TOKEN; list exactly the secrets each Function reads.
export const REQUIRED_ENV = ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN'];

export const config = {
  path: '/api/agent/approve',
  method: ['POST'],
  rateLimit: {
    windowLimit: 5,       // approvals are production deploys (15 credits each on Free)
    windowSize: 60,       // seconds; Netlify maximum is 180
    aggregateBy: ['ip', 'domain'],
  },
};

const SECURITY_HEADERS = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function createApproveHandler({ env, authorize, approve }) {
  return async (req) => {
    let secrets;
    try {
      secrets = requireEnv(REQUIRED_ENV, env);
    } catch (err) {
      if (err instanceof MissingEnvError) {
        console.error(err.message); // names only, for the function log
        return new Response(JSON.stringify({ error: 'server not configured' }), { status: 503, headers: SECURITY_HEADERS });
      }
      throw err;
    }
    const user = await authorize(req); // verifies bearer token and role === 'super_admin'
    if (!user) return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: SECURITY_HEADERS });
    const result = await approve(req, { githubToken: secrets.GITHUB_TOKEN });
    return new Response(JSON.stringify(result), { status: 200, headers: SECURITY_HEADERS });
  };
}

// In a deployed Function this line would be:
// export default createApproveHandler({ env: process.env, authorize: ..., approve: ... });
