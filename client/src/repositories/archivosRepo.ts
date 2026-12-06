/** Entrega de archivos al usuario: descarga o menú de compartir del sistema. */
export const archivosRepo = {
  puedeCompartir(): boolean {
    try {
      const prueba = new File(['x'], 'x.txt', { type: 'text/plain' });
      return typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [prueba] });
    } catch {
      return false;
    }
  },

  descargar(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  },

  /** Abre el menú de compartir; devuelve false si el usuario lo cerró. */
  async compartir(blob: Blob, nombre: string, titulo: string): Promise<boolean> {
    const archivo = new File([blob], nombre, { type: blob.type });
    try {
      await navigator.share({ files: [archivo], title: titulo });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
      throw e;
    }
  },

  async leerTexto(archivo: File): Promise<string> {
    return archivo.text();
  },
};
