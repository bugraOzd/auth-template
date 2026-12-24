import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { CSRF_HEADER } from './auth/csrf.guard.js';
import { API_PREFIX } from './common/api-prefix.js';
import { APP_CONFIG, type AppConfig } from './config/config.js';

/** HTTP setup shared by main.ts and the e2e tests, so that the tests cover the real setup. */
export function setupApp(app: INestApplication): void {
  const config = app.get<AppConfig>(APP_CONFIG);
  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.enableCors({
    origin: config.WEB_ORIGIN,
    credentials: true,
    allowedHeaders: ['Content-Type', CSRF_HEADER],
  });
  app.use(cookieParser());
  app.enableShutdownHooks();
}
