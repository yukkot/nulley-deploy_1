import { Module, Global } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtAuthGuard, JWT_ISSUER } from './guards/jwt.auth.guard';
import { TurnstileService } from './turnstile.service';

/**
 * @Global hace que los providers exportados (JwtService vía JwtModule, y el
 * JwtAuthGuard) estén disponibles en TODOS los módulos sin tener que importar
 * AuthModule en cada uno. Esto resuelve el error "Nest can't resolve JwtService"
 * cuando un módulo (UploadModule, ResearchersModule) usa @UseGuards(JwtAuthGuard).
 */
@Global()
@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        // Sin esta comprobación la app arranca igual con JWT_SECRET vacío y
        // solo revienta con un 500 opaco al primer login.
        const secret = config.get<string>('JWT_SECRET');
        if (!secret || secret.length < 32) {
          throw new Error('JWT_SECRET is required and must be at least 32 characters');
        }
        return {
          secret,
          signOptions: {
            expiresIn: config.get<string>('JWT_EXPIRES_IN') || '8h',
            algorithm: 'HS256' as const,
            issuer: JWT_ISSUER,
          },
        };
      },
    } as any),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, TurnstileService],
  exports: [JwtAuthGuard, JwtModule],
})
export class AuthModule {}