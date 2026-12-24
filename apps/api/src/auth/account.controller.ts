import { Body, Controller, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Client, type ClientInfo } from '../common/client-info.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { Session } from './access-token.service.js';
import { AccountMailService } from './account-mail.service.js';
import { AccountService } from './account.service.js';
import { AuthCookies } from './auth-cookies.js';
import { CREDENTIALS_LIMIT, CurrentSession, Public } from './auth.decorators.js';
import {
  type ChangePasswordDto,
  changePasswordSchema,
  type EmailDto,
  emailSchema,
  type MessageResponse,
  type ResetPasswordDto,
  resetPasswordSchema,
  type VerifyEmailDto,
  verifyEmailSchema,
} from './auth.dto.js';

@Controller('auth')
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly mails: AccountMailService,
    private readonly cookies: AuthCookies,
  ) {}

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) { token }: VerifyEmailDto,
    @Client() client: ClientInfo,
  ): Promise<void> {
    return this.account.verifyEmail(token, client);
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  resendVerification(
    @Body(new ZodValidationPipe(emailSchema)) { email }: EmailDto,
  ): MessageResponse {
    this.mails.verification(email);
    return { message: 'If this address has an unverified account, a mail is on its way.' };
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  forgotPassword(@Body(new ZodValidationPipe(emailSchema)) { email }: EmailDto): MessageResponse {
    this.mails.passwordReset(email);
    return { message: 'If this address has an account, a mail is on its way.' };
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto,
    @Client() client: ClientInfo,
  ): Promise<void> {
    return this.account.resetPassword(body, client);
  }

  @Throttle(CREDENTIALS_LIMIT)
  @Post('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentSession() session: Session,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordDto,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.cookies.set(response, await this.account.changePassword(session, body, client));
  }
}
