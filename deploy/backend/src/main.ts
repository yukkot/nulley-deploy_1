import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Cabeceras de seguridad HTTP estándar (XSS, sniffing, etc.).
  app.use(helmet());

  // CORS restringido: solo el frontend autorizado puede llamar a la API.
  // En producción, FRONTEND_URL debe ser el dominio real del portal.
  // Acepta una lista separada por comas si necesitas varios orígenes.
  const frontendUrls = (process.env.FRONTEND_URL || 'http://localhost:6000')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  app.enableCors({
    origin: frontendUrls,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Prefijo global de rutas: necesario cuando el backend se sirve bajo una
  // subruta detrás de un reverse proxy (ej. "publicaciones/api" para que
  // https://dominio/publicaciones/api/... llegue a los controllers tal cual,
  // sin que el proxy reescriba el path). Se excluye "health" porque el
  // healthcheck del propio contenedor lo llama sin pasar por el proxy.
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