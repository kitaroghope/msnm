import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './platform/common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Config has already been validated by ConfigModule (platform/config/env.validation),
  // so reads here are concrete values rather than possibly-undefined strings.
  const config = app.get(ConfigService);
  const nodeEnv = config.get<string>('NODE_ENV');
  const corsOrigin = config.get<string>('CORS_ORIGIN');

  // Behind a proxy (Hostinger/Cloudflare/nginx) req.ip is the proxy address
  // unless Express is told how many hops to trust — audit rows need the client IP.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.useStaticAssets(join(process.cwd(), 'public'));
  app.enableCors({
    origin: corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : nodeEnv !== 'production',
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.setGlobalPrefix('api/v1');

  await app.listen(config.get<number>('PORT') ?? 3000);
}
bootstrap();
