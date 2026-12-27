import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details?: string[];
  path: string;
  timestamp: string;
}

/** One consistent JSON error shape for every failure; internals never leak to clients. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const body = this.toBody(exception, request.originalUrl);
    if (body.statusCode >= 500) {
      this.logger.error(`${request.method} ${request.originalUrl} failed`, exception instanceof Error ? exception.stack : String(exception));
    } else {
      this.logger.warn(`${request.method} ${request.originalUrl} -> ${body.statusCode} ${body.message}`);
    }
    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown, path: string): ErrorBody {
    const timestamp = new Date().toISOString();
    if (!(exception instanceof HttpException)) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'Something went wrong. Please try again.',
        path,
        timestamp,
      };
    }

    const statusCode = exception.getStatus();
    const res = exception.getResponse();
    const raw = typeof res === 'string' ? res : (res as { message?: string | string[] }).message;
    const messages = Array.isArray(raw) ? raw : [raw ?? exception.message];
    const error = typeof res === 'object' && res && 'error' in res ? String((res as { error: unknown }).error) : exception.name;

    return {
      statusCode,
      error,
      message: messages.length > 1 ? 'Validation failed' : messages[0],
      ...(messages.length > 1 ? { details: messages } : {}),
      path,
      timestamp,
    };
  }
}
