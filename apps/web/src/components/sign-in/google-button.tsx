'use client';

import { useI18n } from '@awez/i18n/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { loadGoogleIdentity } from '@/lib/google';

type Stage = 'loading' | 'ready' | 'failed';

/**
 * Google's own sign-in button (Google Identity Services draws it, in the page's language).
 * The ID token it gives goes to `onCredential`; a script that cannot load says so and can be
 * tried again.
 */
export function GoogleButton({
  clientId,
  onCredential,
}: {
  clientId: string;
  onCredential: (credential: string) => void;
}): ReactNode {
  const { locale, t } = useI18n();
  const holder = useRef<HTMLDivElement>(null);
  const handler = useRef(onCredential);
  const [stage, setStage] = useState<Stage>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    handler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let current = true;

    loadGoogleIdentity()
      .then((identity) => {
        if (!current || holder.current === null) {
          return;
        }

        identity.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          auto_select: false,
          callback: ({ credential }) => {
            if (credential) {
              handler.current(credential);
            }
          },
        });
        identity.renderButton(holder.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          logo_alignment: 'center',
          locale,
          width: Math.min(360, Math.max(240, holder.current.clientWidth)),
        });
        setStage('ready');
      })
      .catch(() => {
        if (current) {
          setStage('failed');
        }
      });

    return () => {
      current = false;
    };
  }, [clientId, locale, attempt]);

  return (
    <div className="flex flex-col gap-3">
      {stage === 'loading' ? (
        <p role="status" className="flex min-h-11 items-center justify-center rounded-full bg-card text-muted">
          {t('signIn.googleLoading')}
        </p>
      ) : null}
      {stage === 'failed' ? (
        <>
          <ErrorNote>{t('signIn.googleFailed')}</ErrorNote>
          <Button
            look="outline"
            onClick={() => {
              setStage('loading');
              setAttempt((count) => count + 1);
            }}
          >
            {t('state.retry')}
          </Button>
        </>
      ) : null}
      {/* Google fills this; it stays in the page while loading so the button has its width. */}
      <div ref={holder} data-testid="google-button" className="flex min-h-11 justify-center empty:hidden" />
    </div>
  );
}
