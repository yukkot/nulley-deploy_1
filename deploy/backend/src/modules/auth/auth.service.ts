import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    const adminUser = this.configService.get<string>('ADMIN_USER');
    const adminHash = this.configService.get<string>('ADMIN_PASSWORD_HASH');

    if (!adminUser || !adminHash) {
      throw new UnauthorizedException('Authentication is not configured');
    }

    // Comparar usuario (constante) y contraseña (bcrypt).
    const userMatches = dto.username === adminUser;
    const passwordMatches = await bcrypt.compare(dto.password, adminHash);

    if (!userMatches || !passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // El payload identifica al portador como admin. Sin datos sensibles.
    const payload = { sub: adminUser, role: 'admin' };
    const accessToken = await this.jwtService.signAsync(payload);
    return { accessToken };
  }
}