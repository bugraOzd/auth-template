import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Client, type ClientInfo } from '../common/client-info.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { Session } from './access-token.service.js';
import { ACCESS_COOKIE, AuthCookies, readCookie, REFRESH_COOKIE } from './auth-cookies.js';
import { CurrentSession, Public } from './auth.decorators.js';
import {
  type LoginDto,
  loginSchema,
  type RegisterDto,
  registerSchema,
  type UserResponse,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';

/** Per client IP and route. The default for all other routes is set in AppModule. */
const CREDENTIALS_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: AuthCookies,
  ) {}

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterDto,
  ): Promise<{ message: string }> {
    await this.auth.register(body);
    return { message: 'Registration received. If the email address is new, you can now log in.' };
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginDto,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponse> {
    const { user, tokens } = await this.auth.login(body, client);
    this.cookies.set(response, tokens);
    return user;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.NO_CONTENT)
  async refresh(
    @Req() request: Request,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = readCookie(request, REFRESH_COOKIE);
    const tokens = token && (await this.auth.refresh(token, client));
    if (!tokens) {
      this.cookies.clear(response);
      throw new UnauthorizedException();
    }
    this.cookies.set(response, tokens);
  }

  /** Public, because logging out must also work after the access token has expired. */
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    // Clear first, so the cookies are gone even if revoking the family fails.
    this.cookies.clear(response);
    const token = readCookie(request, ACCESS_COOKIE);
    if (token) await this.auth.logout(token);
  }

  @Get('me')
  me(@CurrentSession() session: Session): Promise<UserResponse> {
    return this.auth.me(session);
  }
}
