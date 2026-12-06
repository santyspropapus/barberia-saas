import { useEffect, useState, type FormEvent } from 'react';
import { sesionService } from '../../../services/sesionService';
import { mensajeDeError } from '../../../utils/errores';
import { mensajeRenovacion } from '../../../utils/whatsapp';
import { BotonWhatsApp } from '../../components/BotonWhatsApp';

type Modo = 'entrar' | 'registro';

const campo =
  'h-14 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-base text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';

export function PantallaAcceso() {
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [barberia, setBarberia] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [registroAbierto, setRegistroAbierto] = useState(() => sesionService.config()?.registroAbierto ?? true);

  useEffect(() => {
    sesionService
      .actualizarConfig()
      .then((c) => setRegistroAbierto(c.registroAbierto))
      .catch(() => {});
  }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError(null);
    try {
      if (modo === 'entrar') await sesionService.iniciarSesion(email, password);
      else await sesionService.registrarse({ email, password, barberiaNombre: barberia });
    } catch (err) {
      setError(mensajeDeError(err));
      setEnviando(false);
    }
  }

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-8">
      <div className="mb-8 text-center">
        <img src="./icon.svg" alt="" className="mx-auto h-20 w-20 rounded-3xl shadow-lg" />
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Barbería</h1>
        <p className="mt-1 text-zinc-500">Cobros, gastos y cortes de caja</p>
      </div>

      {registroAbierto && (
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-900">
          {(['entrar', 'registro'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => {
                setModo(m);
                setError(null);
              }}
              className={`h-11 rounded-xl text-sm font-semibold ${modo === m ? 'bg-white shadow-sm dark:bg-zinc-700' : 'text-zinc-500'}`}
            >
              {m === 'entrar' ? 'Iniciar sesión' : 'Crear cuenta'}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={(e) => void enviar(e)} className="space-y-3">
        {modo === 'registro' && (
          <input
            value={barberia}
            onChange={(e) => setBarberia(e.target.value)}
            placeholder="Nombre de tu barbería"
            autoComplete="organization"
            maxLength={60}
            required
            className={campo}
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Correo"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          required
          className={campo}
        />
        <div className="relative">
          <input
            type={verPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={modo === 'registro' ? 'Contraseña (mínimo 8)' : 'Contraseña'}
            autoComplete={modo === 'registro' ? 'new-password' : 'current-password'}
            minLength={modo === 'registro' ? 8 : 1}
            maxLength={72}
            required
            className={`${campo} pr-20`}
          />
          <button
            type="button"
            onClick={() => setVerPassword(!verPassword)}
            className="absolute inset-y-0 right-2 my-auto h-10 rounded-xl px-3 text-sm font-semibold text-zinc-500"
          >
            {verPassword ? 'Ocultar' : 'Ver'}
          </button>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="h-14 w-full rounded-2xl bg-brand-500 text-lg font-bold text-zinc-950 active:bg-brand-600 disabled:opacity-60"
        >
          {enviando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Crear mi cuenta'}
        </button>
      </form>

      {modo === 'registro' ? (
        <p className="mt-4 text-center text-sm text-zinc-500">
          Al crear tu cuenta quedará en revisión. Te avisamos por WhatsApp para activarla.
        </p>
      ) : (
        <div className="mt-6 space-y-2 text-center">
          <p className="text-sm text-zinc-500">¿Olvidaste tu contraseña?</p>
          <BotonWhatsApp variante="chico" texto="Pedir ayuda" mensaje={mensajeRenovacion('', email, 'recuperar')} />
        </div>
      )}
    </main>
  );
}
