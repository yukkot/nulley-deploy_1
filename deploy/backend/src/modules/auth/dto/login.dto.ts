import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  /**
   * Token del widget de Cloudflare Turnstile.
   *
   * Opcional en el DTO para que el login siga funcionando en local sin captcha
   * configurado; si TURNSTILE_SECRET_KEY está seteada, AuthService lo exige.
   * Tiene que estar declarado aquí de todas formas: el ValidationPipe global
   * corre con forbidNonWhitelisted, así que un campo no declarado haría que
   * toda la petición se rechace con 400.
   *
   * El tope de longitud evita que se manden cuerpos enormes a un endpoint que
   * está abierto sin autenticar; los tokens reales rondan los 500 caracteres.
   */
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  captchaToken?: string;
}
