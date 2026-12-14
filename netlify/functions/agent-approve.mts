// POST /api/agent-approve (Atlas). super_admin + recent sign-in + daily cap, enforced in SQL.
import type { Config } from '@netlify/functions';
import { guard } from '../lib/guard';
import { errorResponse, json, readJsonBody } from '../lib/http';
import { approveProposal } from '../lib/agentApprove';

export default async (req: Request): Promise<Response> => {
  try {
    const { config, db, claims } = await guard(req, { route: 'agent-approve', methods: ['POST'], access: { kind: 'super_admin' } });
    const body = await readJsonBody<{ proposalId?: unknown }>(req, 1024);
    const result = await approveProposal({
      db: db!, claims: claims!, fetch, proposalId: body.proposalId,
      repo: { ...config.github, token: config.github.token ?? '' },
    });
    return json(200, result);
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = { path: '/api/agent-approve', method: ['POST'] };
