import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { ClientInfo } from '../common/client-info.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Session } from './access-token.service.js';

const TOKEN_BYTES = 32;
export const REFRESH_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export interface IssuedToken extends Session {
  /** The plain token. It goes into the cookie and nowhere else. */
  token: string;
}

/** SHA-256 is enough here: the input is 32 random bytes, so it cannot be guessed offline. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Starts a new family. Called once per login. */
  async startFamily(userId: string, client: ClientInfo): Promise<IssuedToken> {
    const { issued } = await this.create(this.prisma, { userId, familyId: randomUUID() }, client);
    return issued;
  }

  /**
   * Exchanges a token for its successor. Returns null when the token is not usable. A token that
   * was already exchanged revokes its whole family, because two parties hold it.
   */
  async rotate(token: string, client: ClientInfo): Promise<IssuedToken | null> {
    // The lookup compares SHA-256 hashes, so its timing says nothing useful about a token.
    const tokenHash = hashToken(token);
    const known = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!known) return null;

    // The callback returns null instead of throwing, so that a revocation is committed.
    return this.prisma.$transaction(async (tx) => {
      await this.lockFamily(tx, known.familyId);
      // Read again: another request may have used the token before this one got the lock.
      const current = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { isActive: true } } },
      });
      if (!current) return null;
      const { id, userId, familyId } = current;

      if (current.replacedById) {
        await this.revokeActive(tx, familyId);
        await this.audit.record(
          { event: 'refresh_token_reuse', userId, client, metadata: { familyId } },
          tx,
        );
        return null;
      }
      if (current.revokedAt || current.expiresAt <= new Date()) return null;
      if (!current.user.isActive) {
        await this.revokeActive(tx, familyId);
        return null;
      }

      const next = await this.create(tx, { userId, familyId }, client);
      await tx.refreshToken.update({
        where: { id },
        data: { revokedAt: new Date(), replacedById: next.id },
      });
      return next.issued;
    });
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockFamily(tx, familyId);
      await this.revokeActive(tx, familyId);
    });
  }

  /**
   * Every change to a family takes this lock first. Without it, a revocation could miss a
   * successor that a rotation running at the same time has not committed yet.
   */
  private async lockFamily(tx: Prisma.TransactionClient, familyId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${familyId}, 0))`;
  }

  private async revokeActive(tx: Prisma.TransactionClient, familyId: string): Promise<void> {
    await tx.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async create(
    tx: Prisma.TransactionClient,
    { userId, familyId }: Session,
    client: ClientInfo,
  ): Promise<{ id: string; issued: IssuedToken }> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const { id } = await tx.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + REFRESH_LIFETIME_MS),
        ...client,
      },
    });
    return { id, issued: { token, userId, familyId } };
  }
}
