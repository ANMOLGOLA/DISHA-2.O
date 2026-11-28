import { useEffect, useState, useCallback } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
}

export function usePWAInstall() {
  const [hasPrompt, setHasPrompt] = useState<boolean>(Boolean(deferredPromptGlobal));
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  useEffect(() => {
    const sync = () => setHasPrompt(Boolean(deferredPromptGlobal));
    listeners.add(sync);

    const onInstalled = () => {
      deferredPromptGlobal = null;
      setHasPrompt(false);
      setIsInstalled(true);
      setShowGuideModal(false);
    };
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      listeners.delete(sync);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const installApp = useCallback(async () => {
    if (deferredPromptGlobal) {
      await deferredPromptGlobal.prompt();
      const choice = await deferredPromptGlobal.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPromptGlobal = null;
        setHasPrompt(false);
        setIsInstalled(true);
      }
      return;
    }
    // Fallback guide for iOS Safari / browsers where native prompt hasn't fired yet
    setShowGuideModal(true);
  }, []);

  return {
    hasPrompt,
    isInstalled,
    installApp,
    showGuideModal,
    closeGuideModal: () => setShowGuideModal(false),
  };
}
