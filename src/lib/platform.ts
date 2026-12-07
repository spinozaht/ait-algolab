/** Fonctions dépendantes de la plateforme : navigateur ou application Android (Capacitor). */
import { Capacitor } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();

/** Enregistre / partage un fichier texte (.algo). Sur Android, ouvre le menu de partage (WhatsApp, Drive, Fichiers…). */
export async function exportTextFile(filename: string, content: string): Promise<'saved' | 'shared' | 'cancelled'> {
  if (isNative()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const res = await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: filename, files: [res.uri], dialogTitle: 'Exporter le programme' });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}

/** Ouvre le sélecteur de fichiers et renvoie le contenu texte d'un fichier .algo (ou .txt). */
export function importTextFile(): Promise<{ name: string; content: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.algo,.txt,text/plain';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      if (f.size > 512 * 1024) return resolve(null);
      resolve({ name: f.name.replace(/\.(algo|txt)$/i, ''), content: await f.text() });
    };
    input.click();
  });
}

export function safeFileName(name: string): string {
  return (name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'programme') + '.algo';
}
