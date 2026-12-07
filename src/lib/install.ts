/** Installation de l'application (PWA) depuis le navigateur. */
import { create } from 'zustand';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  event: BeforeInstallPromptEvent | null;
  installed: boolean;
}

export const useInstall = create<InstallState>()(() => ({ event: null, installed: false }));

export function listenInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ installed: true, event: null }));
}

export async function promptInstall(): Promise<boolean> {
  const ev = useInstall.getState().event;
  if (!ev) return false;
  await ev.prompt();
  const r = await ev.userChoice;
  useInstall.setState({ event: null, installed: r.outcome === 'accepted' });
  return r.outcome === 'accepted';
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
