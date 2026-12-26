import { Injectable } from '@nestjs/common';
import type { OAuthAccount, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isUniqueViolation } from '../prisma/unique-violation.js';

export interface NewUser {
  email: string;
  displayName: string;
  passwordHash: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findActiveById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id, isActive: true } });
  }

  findActiveWithProviders(id: string): Promise<(User & { oauthAccounts: OAuthAccount[] }) | null> {
    return this.prisma.user.findUnique({
      where: { id, isActive: true },
      include: { oauthAccounts: { orderBy: { provider: 'asc' } } },
    });
  }

  /** Returns false and changes nothing when the email is taken. */
  async createIfEmailIsFree(user: NewUser): Promise<boolean> {
    try {
      await this.prisma.user.create({ data: user });
      return true;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return false;
    }
  }
}
