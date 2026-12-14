// POST /api/agent-chat (Atlas). super_admin only; streams SSE; Netlify rate-limit rule 2 of 2.
import type { Config } from '@netlify/functions';
import Anthropic from '@anthropic-ai/sdk';
import { guard } from '../lib/guard';
import { errorResponse, HttpError, readJsonBody } from '../lib/http';
import { reserveAgentBudget, runAgentChat, sseStream, validateChatBody, type ClaudeStreamer } from '../lib/agentChat';

export default async (req: Request): Promise<Response> => {
  try {
    const { config, db } = await guard(req, { route: 'agent-chat', methods: ['POST'], access: { kind: 'super_admin' } });
    const input = validateChatBody(await readJsonBody(req, 16 * 1024));
    if (!config.anthropic) throw new HttpError(503, 'ai_not_configured');
    await reserveAgentBudget(db!);
    // Key and base URL are passed as a matched pair so no stray variable can mix them (DR-40).
    const { apiKey, baseURL } = config.anthropic;
    const claude = new Anthropic({ apiKey, authToken: null, baseURL, maxRetries: 1 }) as unknown as ClaudeStreamer;
    const signal = AbortSignal.timeout(50_000); // stay inside Netlify's 60 s streaming limit
    const repo = config.github.token ? { ...config.github, token: config.github.token } : null;
    const events = runAgentChat({ db: db!, claude, fetch, repo, input, signal });
    return new Response(sseStream(events), {
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = {
  path: '/api/agent-chat',
  method: ['POST'],
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
