import type { FastifyReply, FastifyRequest } from 'fastify';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: unknown;

  constructor(statusCode: number, code: string, message: string, details: unknown = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function throwNotFound(message = 'Not found', details: unknown = null): never {
  throw new AppError(404, 'NOT_FOUND', message, details);
}

export function throwForbidden(message = 'Forbidden', details: unknown = null): never {
  throw new AppError(403, 'FORBIDDEN', message, details);
}

export function throwBadRequest(message = 'Bad request', details: unknown = null): never {
  throw new AppError(400, 'BAD_REQUEST', message, details);
}

export function throwUnauthorized(message = 'Unauthorized', details: unknown = null): never {
  throw new AppError(401, 'UNAUTHORIZED', message, details);
}

export function sendError(reply: FastifyReply, error: AppError): void {
  reply.status(error.statusCode).send({
    error: {
      code: error.code,
      message: error.message,
      details: error.details,
    },
  });
}

export function setGlobalErrorHandler(app: {
  setErrorHandler: (
    handler: (error: Error, request: FastifyRequest, reply: FastifyReply) => void,
  ) => void;
}): void {
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      sendError(reply, error);
      return;
    }

    reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: null,
      },
    });
  });
}
