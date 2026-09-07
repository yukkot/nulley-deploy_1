import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Forma de la respuesta de siteverify que nos interesa. */
interface TurnstileVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
}

/**
 * Verificación server-side de Cloudflare Turnstile.
 *
 * El token que produce el widget no prueba nada por sí solo: cualquiera puede
 * mandar una cadena inventada en el JSON del login. La única comprobación que
 * vale es esta llamada a siteverify con la secret key, que además invalida el
 * token para que no se pueda reutilizar en un segundo intento.
 */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);

  private static readonly VERIFY_URL =
    'https://challenges.cloudflare.com/turnstile/v0/siteverify';

  /** Cloudflare responde en decenas de ms; 5 s es un techo generoso. */
  private static readonly TIMEOUT_MS = 5000;

  /** Para no repetir el aviso de "captcha desactivado" en cada intento. */
  private warnedDisabled = false;

  constructor(private readonly configService: ConfigService) {}

  /** Sin secret key configurada el captcha queda desactivado. */
  get enabled(): boolean {
    return Boolean(this.configService.get<string>('TURNSTILE_SECRET_KEY'));
  }

  /**
   * Lanza si el token no corresponde a un desafío resuelto. Se llama ANTES de
   * comparar credenciales: así el bcrypt (que es caro a propósito) no se
   * ejecuta para tráfico automatizado, y el login no sirve de oráculo de
   * usuarios válidos para quien no pase el captcha.
   */
  async assertHuman(token: string | undefined, ip?: string): Promise<void> {
    const secret = this.configService.get<string>('TURNSTILE_SECRET_KEY');

    if (!secret) {
      if (!this.warnedDisabled) {
        this.warnedDisabled = true;
        this.logger.warn(
          'TURNSTILE_SECRET_KEY no está configurada: el login acepta peticiones ' +
            'sin captcha. Configúrala en producción.',
        );
      }
      return;
    }

    if (!token) {
      this.logger.warn(`captcha_missing ip=${JSON.stringify(ip)}`);
      throw new UnauthorizedException('Captcha verification required');
    }

    const body = new URLSearchParams({ secret, response: token });

    // `remoteip` ata el token a la IP que resolvió el desafío, pero si la
    // cadena de proxies está mal contada (ver TRUST_PROXY_HOPS en main.ts) la
    // IP que ve el backend no es la del navegador y Cloudflare rechazaría
    // logins legítimos. Por eso va detrás de un interruptor, apagado por
    // defecto: enciéndelo solo después de comprobar que la IP registrada en el
    // log de login coincide con la real.
    const checkRemoteIp =
      this.configService.get<string>('TURNSTILE_CHECK_REMOTE_IP') === 'true';
    if (checkRemoteIp && ip) {
      body.set('remoteip', ip);
    }

    let data: TurnstileVerifyResponse;
    try {
      const response = await fetch(TurnstileService.VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(TurnstileService.TIMEOUT_MS),
      });

      // Se parsea el cuerpo incluso con status 4xx: ahí es donde Cloudflare
      // explica el problema. Una secret mal pegada devuelve 400 con
      // "invalid-input-secret"; sin leerlo, el error se reportaría como "el
      // captcha no está disponible" y apuntaría al diagnóstico equivocado.
      data = (await response.json()) as TurnstileVerifyResponse;

      if (!response.ok && !Array.isArray(data?.['error-codes'])) {
        throw new Error(`siteverify respondió ${response.status}`);
      }
    } catch (error) {
      // Se falla cerrado: si no se puede verificar, no se entra. Lo contrario
      // convertiría una caída de Cloudflare (o un bloqueo de salida en el
      // firewall) en un bypass del captcha. Para desactivarlo a propósito, se
      // quita TURNSTILE_SECRET_KEY y se reinicia el backend.
      this.logger.error(
        `captcha_verify_unreachable ip=${JSON.stringify(ip)} ` +
          `error=${JSON.stringify(error instanceof Error ? error.message : String(error))}`,
      );
      throw new ServiceUnavailableException(
        'Captcha verification is unavailable. Try again in a moment.',
      );
    }

    if (!data.success) {
      const codes = data['error-codes'] ?? [];

      // Estos dos no son culpa de quien intenta entrar: es el despliegue el
      // que está mal configurado. Se distinguen en el log para no perseguir
      // un ataque inexistente.
      const misconfigured = codes.some((code) =>
        ['invalid-input-secret', 'missing-input-secret', 'bad-request'].includes(code),
      );

      if (misconfigured) {
        this.logger.error(
          `captcha_misconfigured codes=${JSON.stringify(codes)} ` +
            '— revisa TURNSTILE_SECRET_KEY en el .env del backend',
        );
      } else {
        this.logger.warn(
          `captcha_failed ip=${JSON.stringify(ip)} codes=${JSON.stringify(codes)}`,
        );
      }

      throw new UnauthorizedException('Captcha verification failed');
    }
  }
}
