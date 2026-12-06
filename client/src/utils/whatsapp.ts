/** Enlace de WhatsApp con un mensaje ya escrito (el usuario decide si lo envía). */
export function enlaceWhatsApp(numero: string | null | undefined, mensaje: string): string | null {
  const limpio = (numero ?? '').replace(/\D/g, '');
  if (limpio.length < 10) return null;
  return `https://wa.me/${limpio}?text=${encodeURIComponent(mensaje)}`;
}

export function mensajeRenovacion(barberia: string, email: string, accion: 'activar' | 'renovar' | 'recuperar'): string {
  if (accion === 'recuperar') return `Hola, olvidé mi contraseña de la app de la barbería. Mi correo es ${email || '(escribe tu correo)'}.`;
  const verbo = accion === 'activar' ? 'activar' : 'renovar';
  return `Hola, quiero ${verbo} mi cuenta de la app para "${barberia}" (${email}).`;
}
