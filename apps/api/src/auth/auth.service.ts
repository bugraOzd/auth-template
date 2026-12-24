import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { ClientInfo } from '../common/client-info.js';
import type { User } from '../generated/prisma/client.js';
import { UsersService } from '../users/users.service.js';
import { AccessTokenService, type Session } from './access-token.service.js';
import type { LoginDto, RegisterDto, UserResponse } from './auth.dto.js';
import { PasswordService } from './password.service.js';
import { type IssuedToken, RefreshTokenService } from './refresh-token.service.js';

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly accessTokens: AccessTokenService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly audit: AuditService,
  ) {}

  /** Does the same work for a new and a taken email, and does not report which one it was. */
  async register({ email, password, displayName }: RegisterDto): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    await this.users.createIfEmailIsFree({ email, displayName, passwordHash });
  }

  async login(
    { email, password }: LoginDto,
    client: ClientInfo,
  ): Promise<{ user: UserResponse; tokens: SessionTokens }> {
    const user = await this.users.findByEmail(email);
    const passwordMatches = await this.passwords.verify(user?.passwordHash, password);

    if (!user || !passwordMatches || !user.isActive) {
      const reason = !user ? 'unknown_email' : !passwordMatches ? 'wrong_password' : 'inactive';
      await this.audit.record({
        event: 'login_failure',
        userId: user?.id,
        client,
        metadata: { reason },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const issued = await this.refreshTokens.startFamily(user.id, client);
    await this.audit.record({ event: 'login_success', userId: user.id, client });
    return { user: toUserResponse(user), tokens: await this.toTokens(issued) };
  }

  /** Returns null when the refresh token is not usable. */
  async refresh(refreshToken: string, client: ClientInfo): Promise<SessionTokens | null> {
    const issued = await this.refreshTokens.rotate(refreshToken, client);
    return issued && this.toTokens(issued);
  }

  /** Works with an expired access token too, as long as its signature is valid. */
  async logout(accessToken: string): Promise<void> {
    const session = await this.accessTokens.verifyIgnoringExpiry(accessToken);
    if (session) await this.refreshTokens.revokeFamily(session.familyId);
  }

  async me({ userId }: Session): Promise<UserResponse> {
    const user = await this.users.findActiveById(userId);
    if (!user) throw new UnauthorizedException();
    return toUserResponse(user);
  }

  private async toTokens({ token, ...session }: IssuedToken): Promise<SessionTokens> {
    return { accessToken: await this.accessTokens.sign(session), refreshToken: token };
  }
}

function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerifiedAt !== null,
  };
}
