import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';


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
    username: configService.get<string>('POSTGRES_USER', 'postgres'),
    password: configService.get<string>('POSTGRES_PASSWORD', 'postgres'),
    database: configService.get<string>('POSTGRES_DB', 'research_publications'),
    autoLoadEntities: true,
    synchronize,
    logging: false,
  };
};
