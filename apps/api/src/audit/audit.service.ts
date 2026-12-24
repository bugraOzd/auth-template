import { Injectable } from '@nestjs/common';
import type { ClientInfo } from '../common/client-info.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type AuditEvent =
  | 'login_success'
  | 'login_failure'
  | 'refresh_token_reuse'
  | 'email_verified'
  | 'password_reset'
  | 'password_change'
  | 'password_change_failure'
  | 'password_removed'
  | 'oauth_linked'
  | 'oauth_unlinked';

export interface AuditEntry {
  event: AuditEvent;
  client: ClientInfo;
  userId?: string;
  /** Must not contain secrets, tokens or full emails. */
  metadata?: Record<string, string>;
}

/** The part of the Prisma client this service needs, so a transaction can be passed in. */
type AuditWriter = Pick<PrismaService, 'auditLog'>;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry, writer: AuditWriter = this.prisma): Promise<void> {
    const { event, client, userId, metadata } = entry;
    await writer.auditLog.create({ data: { event, userId, metadata, ...client } });
  }
}
