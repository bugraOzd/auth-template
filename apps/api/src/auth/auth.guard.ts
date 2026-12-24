import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccessTokenService } from './access-token.service.js';
import { ACCESS_COOKIE, readCookie } from './auth-cookies.js';
import { type AuthenticatedRequest, IS_PUBLIC } from './auth.decorators.js';

/** Registered globally: a route without @Public() needs a valid access token. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readCookie(request, ACCESS_COOKIE);
    const session = token && (await this.accessTokens.verify(token));
    if (!session) throw new UnauthorizedException();
    request.session = session;
    return true;
  }
}
