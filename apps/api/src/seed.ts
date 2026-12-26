import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { SeedService } from './roles/seed.service.js';

const app = await NestFactory.createApplicationContext(AppModule);
try {
  await app.get(SeedService).run();
} finally {
  await app.close();
}
