import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { BackgroundTasks } from '../common/background-tasks.js';
import { MailModule } from '../mail/mail.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccessTokenService } from './access-token.service.js';
import { AccountMailService } from './account-mail.service.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { AuthCookies } from './auth-cookies.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailTokenService } from './email-token.service.js';
import { PasswordService } from './password.service.js';
import { RefreshTokenService } from './refresh-token.service.js';

@Module({
  imports: [AuditModule, MailModule, UsersModule],
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    AccountService,
    AccountMailService,
    AuthCookies,
    AccessTokenService,
    BackgroundTasks,
    EmailTokenService,
    PasswordService,
    RefreshTokenService,
  ],
  exports: [AccessTokenService],
})
export class AuthModule {}
