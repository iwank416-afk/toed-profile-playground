import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Toed-Bypass', 'X-Toed-Mode', 'X-Toed-Hits'],
  credentials: false, // tetap false karena auth memakai Bearer JWT, bukan cookie
    });
  await app.listen(3000);
}
bootstrap();