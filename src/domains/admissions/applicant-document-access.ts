import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac } from 'node:crypto';
import type { Request } from 'express';

export interface ApplicantDocumentRequest extends Request {
  documentApplicationId: string;
}

@Injectable()
export class ApplicantDocumentAccess implements CanActivate {
  private readonly key: Buffer;

  constructor(private readonly jwt: JwtService, config: ConfigService) {
    this.key = createHmac('sha256', config.getOrThrow<string>('JWT_ACCESS_SECRET'))
      .update('msnm:applicant-document-access:v1')
      .digest();
  }

  issue(applicationId: string) {
    return this.jwt.sign({ sub: applicationId }, {
      secret: this.key, algorithm: 'HS256', audience: 'applicant-documents', expiresIn: '1h',
    });
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ApplicantDocumentRequest>();
    const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (token) {
      try {
        const { sub } = this.jwt.verify<{ sub: string }>(token, {
          secret: this.key, algorithms: ['HS256'], audience: 'applicant-documents',
        });
        if (typeof sub === 'string' && sub.length > 0) {
          request.documentApplicationId = sub;
          return true;
        }
      } catch {
        // Expired and invalid sessions have the same public response.
      }
    }
    throw new UnauthorizedException('Your document upload session is unavailable or has expired');
  }
}
