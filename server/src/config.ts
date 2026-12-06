export interface Config {
  produccion: boolean;
  puerto: number;
  databaseUrl: string;
  databaseSsl: boolean;
  jwtSecreto: string;
  zonaHoraria: string;
  whatsappSoporte: string;
  registroAbierto: boolean;
  /** Carpeta con el build del frontend (client/dist). */
  carpetaCliente: string | null;
}

export const DIAS_PRORROGA = 3;
export const HORAS_CACHE_OFFLINE = 48;
export const DIAS_SESION = 30;

function zonaValida(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function leerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const produccion = env.NODE_ENV === 'production';
  const databaseUrl = env.DATABASE_URL ?? '';
  if (!databaseUrl) throw new Error('Falta la variable DATABASE_URL.');

  const jwtSecreto = env.JWT_SECRET ?? (produccion ? '' : 'solo-para-desarrollo-no-usar-en-produccion-123');
  if (jwtSecreto.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');

  const zonaHoraria = env.TZ_NEGOCIO ?? 'America/Mazatlan';
  if (!zonaValida(zonaHoraria)) throw new Error(`TZ_NEGOCIO no es una zona horaria válida: ${zonaHoraria}`);

  return {
    produccion,
    puerto: Number(env.PORT ?? 3000),
    databaseUrl,
    // Railway: la URL interna (postgres.railway.internal) no usa SSL; la pública sí.
    databaseSsl: env.DATABASE_SSL === 'true',
    jwtSecreto,
    zonaHoraria,
    whatsappSoporte: (env.WHATSAPP_SOPORTE ?? '').replace(/\D/g, ''),
    registroAbierto: env.REGISTRO_ABIERTO !== 'false',
    carpetaCliente: env.CLIENT_DIST ?? null,
  };
}
