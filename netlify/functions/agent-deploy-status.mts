// GET /api/agent-deploy-status?id=<proposal> (Atlas, DR-32). super_admin only. No Netlify token.
import type { Config } from '@netlify/functions';
import { guard } from '../lib/guard';
import { errorResponse, json } from '../lib/http';
import { deployStatus } from '../lib/agentApprove';

export default async (req: Request): Promise<Response> => {
  try {
    const { config, db } = await guard(req, { route: 'agent-deploy-status', methods: ['GET'], access: { kind: 'super_admin' } });
    const id = new URL(req.url).searchParams.get('id');
    return json(200, await deployStatus({ db: db!, fetch, siteUrl: config.siteUrl, proposalId: id }));
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = { path: '/api/agent-deploy-status', method: ['GET'] };
