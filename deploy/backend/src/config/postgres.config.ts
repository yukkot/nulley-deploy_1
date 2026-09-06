import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

/**
 * Lee una variable obligatoria. Falla al arrancar si falta o viene vacía, en
 * vez de caer a un valor por defecto: un fallback como postgres/postgres
 * convierte un error de configuración ruidoso en una conexión silenciosa con
 * la cuenta superusuario más conocida del ecosistema.
 */
const required = (configService: ConfigService, key: string): string => {
  const value = configService.get<string>(key);
  if (!value) {
    throw new Error(`${key} is required and must not be empty`);
  }
  return value;
};

export const postgresConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  const explicitSync = configService.get<string>('DB_SYNCHRONIZE');
  const synchronize =
    explicitSync !== undefined
      ? explicitSync.toLowerCase() === 'true'
      : configService.get<string>('NODE_ENV') !== 'production';

  return {
    type: 'postgres',
    host: configService.get<string>('POSTGRES_HOST', 'localhost'),
    port: configService.get<number>('POSTGRES_PORT', 5432),
    username: required(configService, 'POSTGRES_USER'),
    password: required(configService, 'POSTGRES_PASSWORD'),
    database: required(configService, 'POSTGRES_DB'),
    autoLoadEntities: true,
    synchronize,
    logging: false,
  };
};
