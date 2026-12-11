import Fastify, { type FastifyRequest } from 'fastify';
import { InvalidEventCode, MissionAlreadyAwarded, type createCodeClaims } from './code-claims.js';

export interface Identity {
  userId: string;
  emailVerified: boolean;
}

interface Dependencies {
  claims: ReturnType<typeof createCodeClaims>;
  verifyToken: (token: string) => Promise<Identity | null>;
  logger?: boolean;
}

class AuthenticationError extends Error {
  constructor(readonly status: 401 | 403, readonly code: string) {
    super(code);
  }
}

export function createApi({ claims, verifyToken, logger = false }: Dependencies) {
  const app = Fastify({
    logger,
    bodyLimit: 1024,
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
  });

  async function identify(request: FastifyRequest): Promise<string> {
    const match = /^Bearer ([^\s]+)$/i.exec(request.headers.authorization ?? '');
    const identity = match ? await verifyToken(match[1]) : null;
    if (!identity) throw new AuthenticationError(401, 'sign_in_required');
    if (!identity.emailVerified) throw new AuthenticationError(403, 'verify_email');
    return identity.userId;
  }

  app.addHook('onRequest', (_request, reply, done) => {
    reply.header('Cache-Control', 'no-store');
    done();
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AuthenticationError) return reply.code(error.status).send({ error: error.code });
    if (error instanceof InvalidEventCode) return reply.code(400).send({ error: 'invalid_event_code' });
    if (error instanceof MissionAlreadyAwarded) return reply.code(409).send({ error: 'mission_already_awarded' });
    if (error instanceof Error) {
      if ('validation' in error && error.validation) return reply.code(400).send({ error: 'invalid_request' });
      const status = 'statusCode' in error ? error.statusCode : undefined;
      if (typeof status === 'number' && status >= 400 && status < 500) {
        return reply.code(status).send({ error: 'invalid_request' });
      }
    }
    request.log.error({ name: error instanceof Error ? error.name : 'UnknownError' }, 'Request failed');
    return reply.code(500).send({ error: 'internal_error' });
  });

  app.get('/health', () => ({ ok: true }));

  app.get('/api/me/points', async (request) => {
    const userId = await identify(request);
    return claims.getPoints(userId);
  });

  app.post<{ Params: { missionId: string }; Body: { code: string } }>('/api/missions/:missionId/claims/code', {
    schema: {
      params: {
        type: 'object', required: ['missionId'],
        properties: { missionId: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,63}$' } },
      },
      body: {
        type: 'object', required: ['code'], additionalProperties: false,
        properties: { code: { type: 'string', minLength: 1, maxLength: 80 } },
      },
    },
  }, async (request) => {
    const userId = await identify(request);
    return claims.claim(userId, request.params.missionId, request.body.code);
  });

  return app;
}
