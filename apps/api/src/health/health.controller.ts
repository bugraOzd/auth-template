import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  /** Liveness only: the process is up and serving. It does not check the database or mail. */
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
