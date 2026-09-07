import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { TurnstileService } from './turnstile.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly turnstileService: TurnstileService,
  ) {}

  /**
   * Las credenciales son un único par admin compartido, sin bloqueo por
   * intentos fallidos, así que el log es la única forma de notar una campaña
   * de fuerza bruta. Los valores que vienen del cliente pasan por
   * JSON.stringify, que escapa saltos de línea y evita que alguien inyecte
   * líneas falsas en el log.
   */
  async login(
    dto: LoginDto,
    ip?: string,
    userAgent?: string,
  ): Promise<{ accessToken: string }> {
    // Primero el captcha: frena el tráfico automatizado antes de gastar un
    // bcrypt por intento y antes de que el endpoint pueda usarse como oráculo.
    await this.turnstileService.assertHuman(dto.captchaToken, ip);

    const adminUser = this.configService.get<string>('ADMIN_USER');
    const adminHash = this.configService.get<string>('ADMIN_PASSWORD_HASH');

    if (!adminUser || !adminHash) {
      throw new UnauthorizedException('Authentication is not configured');
    }

    // Comparar usuario (constante) y contraseña (bcrypt).
    const userMatches = dto.username === adminUser;
    const passwordMatches = await bcrypt.compare(dto.password, adminHash);

    if (!userMatches || !passwordMatches) {
      this.logger.warn(
        `authentication_failed user=${JSON.stringify(dto.username)} ` +
          `ip=${JSON.stringify(ip)} ua=${JSON.stringify(userAgent)}`,
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    this.logger.log(
      `authentication_success user=${JSON.stringify(adminUser)} ip=${JSON.stringify(ip)}`,
    );

    // El payload identifica al portador como admin. Sin datos sensibles.
    const payload = { sub: adminUser, role: 'admin' };
    const accessToken = await this.jwtService.signAsync(payload);
    return { accessToken };
  }
}