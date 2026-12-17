import { documentar } from './documentacion';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  app.setGlobalPrefix('api');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  documentar(app);
  await app.listen(Number(process.env.PORT || 3000));
  console.log(`MARYEY API: http://localhost:${process.env.PORT || 3000}/api`);
}
bootstrap();
