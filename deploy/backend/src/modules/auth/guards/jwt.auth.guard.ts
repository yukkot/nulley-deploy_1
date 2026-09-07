import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

/** Emisor esperado de los tokens. Se firma y se verifica con el mismo valor. */
export const JWT_ISSUER = 'nulley-api';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or malformed Authorization header');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    try {
      // Fijar el algoritmo evita la confusión de claves si algún día se pasa
      // a un par asimétrico; el issuer ata el token a esta API.
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
      });
      request.user = payload;
      return true;
    } catch {
      this.logger.warn(
        `authorization_failed method=${JSON.stringify(request.method)} ` +
          `path=${JSON.stringify(request.originalUrl ?? request.url)} ip=${JSON.stringify(request.ip)}`,
      );
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}