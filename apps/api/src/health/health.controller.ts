import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/auth.decorators.js';

@Controller('health')
export class HealthController {
  /** Liveness only: the process is up and serving. It does not check the database or mail. */
  @Public()
  @SkipThrottle()
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
