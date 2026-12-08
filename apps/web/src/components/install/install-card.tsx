'use client';

import { useI18n } from '@awez/i18n/react';
import { MonitorSmartphone } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useBrowserValue } from '@/lib/use-browser-value';

/** Chrome's `beforeinstallprompt`: not in the DOM's types. */
interface InstallOffer extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function installed(): boolean {
  const standalone = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;

  // Safari on iOS says it its own way.
  return standalone || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * "Install the app" on the account screen: the browser's own question where it has one (Chrome,
 * Edge, Android), the steps on an iPhone (Safari has no button for it), nothing inside the
 * installed app or where the browser cannot install.
 */
export function InstallCard(): ReactNode {
  const { t } = useI18n();
  const [offer, setOffer] = useState<InstallOffer | null>(null);
  const ios = useBrowserValue(() => isIos() && !installed(), false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (installed()) {
      return;
    }

    const onOffer = (event: Event) => {
      // Kept for the button, instead of the browser's own mini bar.
      event.preventDefault();
      setOffer(event as InstallOffer);
    };
    const onInstalled = () => setDone(true);

    window.addEventListener('beforeinstallprompt', onOffer);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onOffer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (done || (offer === null && !ios)) {
    return null;
  }

  return (
    <section aria-labelledby="install-title" className="flex items-start gap-3 rounded-lg bg-card p-4">
      <MonitorSmartphone aria-hidden="true" className="size-7 shrink-0 text-green" />
      <div className="flex flex-1 flex-col gap-2">
        <h2 id="install-title" className="font-bold">
          {t('install.title')}
        </h2>
        <p className="text-sm text-muted">{t('install.body')}</p>
        {offer === null ? (
          <p className="text-sm">{t('install.iosSteps')}</p>
        ) : (
          <Button
            className="self-start"
            onClick={() => {
              void offer.prompt();
              setDone(true);
            }}
          >
            {t('install.action')}
          </Button>
        )}
      </div>
    </section>
  );
}
