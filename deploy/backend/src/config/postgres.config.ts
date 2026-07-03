import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

/**
 * Factory that builds the TypeORM connection options for PostgreSQL.
 *
 * Returning a function (instead of a static object) allows NestJS to inject
 * the ConfigService and read the credentials from environment variables.
 *
 * `autoLoadEntities: true` makes every entity registered through
 * `TypeOrmModule.forFeature([...])` in feature modules be loaded automatically,
 * so we don't need to maintain a manual list of entities here.
 *
 * `synchronize` hace que TypeORM cree/actualice las tablas a partir de las
 * entidades al arrancar. Por defecto está activo en desarrollo y apagado en
 * producción (para no alterar el esquema por accidente). Sin embargo, se
 * puede forzar explícitamente con la variable DB_SYNCHRONIZE:
 *
 *   DB_SYNCHRONIZE=true   → crea/actualiza el esquema siempre (útil en un
 *                           despliegue nuevo con base vacía: TypeORM genera
 *                           todas las tablas y luego importas los datos por
 *                           el Excel, sin depender de un dump SQL previo).
 *   DB_SYNCHRONIZE=false  → nunca sincroniza (esquema gestionado a mano).
 *   (sin definir)         → comportamiento por defecto según NODE_ENV.
 */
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
