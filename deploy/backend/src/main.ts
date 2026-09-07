import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Sin esto Express no rellena req.ips, y el ThrottlerGuard termina usando la
  // IP del contenedor de nginx como clave: todos los clientes comparten un
  // mismo cupo, así que uno solo puede agotar el límite global o bloquear el
  // login del admin. Se confía en un número acotado de saltos (nginx local +
  // el proxy TLS institucional), nunca en `true`, que dejaría al cliente
  // falsear su propia IP vía X-Forwarded-For.
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 2));

  // Cabeceras de seguridad HTTP estándar (XSS, sniffing, etc.).
  app.use(helmet());

  // CORS restringido: solo el frontend autorizado puede llamar a la API.
  const frontendUrls = (process.env.FRONTEND_URL || 'http://localhost:6000')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  app.enableCors({
    origin: frontendUrls,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });


  const globalPrefix = process.env.API_GLOBAL_PREFIX;
  if (globalPrefix) {
    app.setGlobalPrefix(globalPrefix, {
      exclude: ['health', 'health/ready'],
    });
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}`, 'Bootstrap');
}

bootstrap();