import { existsSync } from 'node:fs';
import { join } from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import { calcularAcceso } from './acceso.js';
import type { Config } from './config.js';
import type { Usuario, UsuariosRepo } from './db.js';
import {
  firmarToken,
  hashPassword,
  leerToken,
  nombreCookie,
  opcionesCookie,
  verificarPassword,
} from './seguridad.js';

export interface Dependencias {
  config: Config;
  usuarios: UsuariosRepo;
  /** Reloj inyectable para pruebas. */
  ahora?: () => Date;
}

const esquemaEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: 'Escribe un correo válido.' }));

const esquemaRegistro = z.object({
  email: esquemaEmail,
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(72, 'La contraseña es demasiado larga.'),
  barberiaNombre: z.string().trim().min(2, 'Escribe el nombre de tu barbería.').max(60, 'El nombre es demasiado largo.'),
});

const esquemaLogin = z.object({
  email: esquemaEmail,
  password: z.string().min(1, 'Escribe tu contraseña.').max(72),
});

function error(res: Response, estado: number, mensaje: string) {
  return res.status(estado).json({ error: mensaje });
}

export function crearApp({ config, usuarios, ahora = () => new Date() }: Dependencias) {
  const app = express();
  const cookie = nombreCookie(config.produccion);

  app.disable('x-powered-by');
  // Railway pone un proxy delante: confiar solo en ese salto para IP y HTTPS.
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"], // script de tema en index.html
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          workerSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          // Railway ya sirve todo por HTTPS; esta directiva rompe el registro del Service Worker
          // cuando se prueba en http://localhost.
          upgradeInsecureRequests: null,
        },
      },
    }),
  );
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  // ---------- API ----------
  const api = express.Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // CSRF: los POST deben ser JSON y venir de nuestro propio origen.
  api.use((req, res, next) => {
    if (req.method !== 'POST') return next();
    if (!req.is('application/json')) return error(res, 415, 'Formato no válido.');
    const origen = req.get('origin');
    if (origen) {
      const host = req.get('host');
      let mismoHost = false;
      try {
        mismoHost = new URL(origen).host === host;
      } catch {
        mismoHost = false;
      }
      if (!mismoHost) return error(res, 403, 'Origen no permitido.');
    }
    next();
  });

  const limitePorIp = rateLimit({
    windowMs: 15 * 60_000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Demasiados intentos. Espera unos minutos.' },
  });
  const limitePorCorreo = rateLimit({
    windowMs: 15 * 60_000,
    limit: 8,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `correo:${String(req.body?.email ?? '').trim().toLowerCase()}`,
    message: { error: 'Demasiados intentos con este correo. Espera unos minutos.' },
  });

  async function respuestaSesion(res: Response, u: Usuario) {
    const { acceso, hoy, revalidarAntesDe } = calcularAcceso(u, ahora(), config.zonaHoraria);
    return res.json({
      usuario: { id: u.id, email: u.email, barberiaNombre: u.barberia_nombre },
      acceso,
      hoy,
      revalidarAntesDe,
      servidorAhora: ahora().toISOString(),
    });
  }

  async function iniciarSesion(res: Response, u: Usuario) {
    const token = await firmarToken({ id: u.id, version: u.sesion_version }, config.jwtSecreto);
    res.cookie(cookie, token, opcionesCookie(config.produccion));
    return respuestaSesion(res, u);
  }

  api.get('/health', (_req, res) => res.json({ ok: true }));

  api.get('/config', (_req, res) => {
    res.json({ whatsapp: config.whatsappSoporte || null, registroAbierto: config.registroAbierto });
  });

  api.post('/auth/registro', limitePorIp, async (req, res) => {
    if (!config.registroAbierto) return error(res, 403, 'El registro está cerrado. Contáctanos para crear tu cuenta.');
    const datos = esquemaRegistro.safeParse(req.body);
    if (!datos.success) return error(res, 400, datos.error.issues[0]?.message ?? 'Datos no válidos.');
    const { email, password, barberiaNombre } = datos.data;
    const usuario = await usuarios.crear({ email, passwordHash: await hashPassword(password), barberiaNombre });
    if (!usuario) return error(res, 409, 'Ya existe una cuenta con ese correo. Inicia sesión.');
    return iniciarSesion(res.status(201), usuario);
  });

  api.post('/auth/login', limitePorIp, limitePorCorreo, async (req, res) => {
    const datos = esquemaLogin.safeParse(req.body);
    if (!datos.success) return error(res, 400, datos.error.issues[0]?.message ?? 'Datos no válidos.');
    const usuario = await usuarios.buscarPorEmail(datos.data.email);
    const ok = await verificarPassword(datos.data.password, usuario?.password_hash ?? null);
    if (!usuario || !ok) return error(res, 401, 'Correo o contraseña incorrectos.');
    // Una cuenta bloqueada sí inicia sesión: la app muestra la pantalla para reactivarla.
    return iniciarSesion(res, usuario);
  });

  api.post('/auth/logout', (_req, res) => {
    const { maxAge: _, ...opciones } = opcionesCookie(config.produccion);
    res.clearCookie(cookie, opciones);
    res.json({ ok: true });
  });

  api.get('/auth/me', async (req, res) => {
    const token = req.cookies?.[cookie];
    const datos = typeof token === 'string' ? await leerToken(token, config.jwtSecreto) : null;
    const usuario = datos ? await usuarios.buscarPorId(datos.id) : null;
    if (!datos || !usuario || usuario.sesion_version !== datos.version) {
      return error(res, 401, 'Tu sesión terminó. Vuelve a iniciar sesión.');
    }
    return respuestaSesion(res, usuario);
  });

  api.use((_req, res) => error(res, 404, 'No encontrado.'));

  api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError) return error(res, 400, 'Datos no válidos.');
    console.error(err);
    return error(res, 500, 'Error del servidor. Intenta de nuevo.');
  });

  app.use('/api', api);

  // ---------- Frontend (client/dist) ----------
  const dist = config.carpetaCliente;
  if (dist && existsSync(join(dist, 'index.html'))) {
    app.use(
      express.static(dist, {
        index: false,
        setHeaders: (res, ruta) => {
          // sw.js, index.html y manifest siempre frescos; los assets con hash se cachean un año.
          if (/[\\/]assets[\\/]/.test(ruta)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
          else res.set('Cache-Control', 'no-cache');
        },
      }),
    );
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(join(dist, 'index.html'));
    });
  }

  return app;
}
