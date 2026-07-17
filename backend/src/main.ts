import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Serve uploaded files at /api/uploads/*
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/api/uploads' });

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`CRM API running on http://localhost:${port}/api`);
}
bootstrap();
