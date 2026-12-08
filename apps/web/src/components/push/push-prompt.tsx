'use client';

import type { MessageKey } from '@awez/i18n';
import { useI18n } from '@awez/i18n/react';
import { BellRing, Smartphone } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { promptPutOff, putOffPrompt } from '@/lib/push/push';
import { usePushConfig } from '@/lib/push/config';
import { type EnableResult, usePush } from '@/lib/push/use-push';
import { useBrowserValue } from '@/lib/use-browser-value';

const answers = {
  done: 'push.done',
  refused: 'push.refused',
  unsupported: 'push.deviceUnsupported',
  failed: 'push.failed',
} as const satisfies Record<EnableResult, MessageKey>;

/**
 * "Shall we tell you?" at the moment it matters (a request waiting for replies, a booking or an
 * urgent request under way, the notifications screen): only when the site has push, the browser
 * has not been asked yet, and "not now" was not chosen in the last fourteen days.
 */
export function PushPrompt(): ReactNode {
  const { t } = useI18n();
  const push = usePush();
  const putOffBefore = useBrowserValue(() => promptPutOff(Date.now()), true);
  const [putOffNow, setPutOff] = useState(false);
  const [answer, setAnswer] = useState<EnableResult | null>(null);
  const putOff = putOffBefore || putOffNow;

  if (answer !== null) {
    return answer === 'done' ? <StatusNote>{t(answers.done)}</StatusNote> : <ErrorNote>{t(answers[answer])}</ErrorNote>;
  }

  if (putOff || push.permission !== 'default') {
    return null;
  }

  return (
    <section
      aria-labelledby="push-prompt-title"
      className="flex flex-col gap-3 rounded-xl border border-green bg-green-light p-4"
    >
      <div className="flex items-start gap-3">
        <BellRing aria-hidden="true" className="size-6 shrink-0 text-green" />
        <div className="flex flex-col gap-1">
          <h2 id="push-prompt-title" className="font-bold">
            {t('push.cardTitle')}
          </h2>
          <p className="text-sm">{t('push.cardBody')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={push.working} onClick={() => void push.enable().then(setAnswer)}>
          {t(push.working ? 'push.working' : 'push.allow')}
        </Button>
        <Button
          look="quiet"
          onClick={() => {
            putOffPrompt(Date.now());
            setPutOff(true);
          }}
        >
          {t('push.later')}
        </Button>
      </div>
    </section>
  );
}

/** "This device" in the notification settings: whether push is on here, and turning it on. */
export function DevicePush(): ReactNode {
  const { t } = useI18n();
  const config = usePushConfig();
  const push = usePush();
  const [answer, setAnswer] = useState<EnableResult | null>(null);

  if (config.mode === 'off') {
    return null;
  }

  const state: MessageKey = push.on
    ? 'push.deviceOn'
    : push.permission === 'denied'
      ? 'push.deviceBlocked'
      : push.permission === 'unsupported'
        ? 'push.deviceUnsupported'
        : 'push.deviceOff';

  return (
    <section aria-labelledby="device-push-title" className="flex flex-col gap-3 rounded-lg bg-card p-4">
      <div className="flex items-start gap-3">
        <Smartphone aria-hidden="true" className="size-6 shrink-0 text-green" />
        <div className="flex flex-col gap-1">
          <h2 id="device-push-title" className="font-bold">
            {t('push.deviceTitle')}
          </h2>
          <p className="text-sm text-muted">{t(state)}</p>
        </div>
      </div>
      {push.on || push.permission === 'denied' || push.permission === 'unsupported' ? null : (
        <Button disabled={push.working} onClick={() => void push.enable().then(setAnswer)}>
          {t(push.working ? 'push.working' : 'push.allow')}
        </Button>
      )}
      {answer !== null && answer !== 'done' ? <ErrorNote>{t(answers[answer])}</ErrorNote> : null}
      <p className="text-xs text-muted">{t('push.groupsNote')}</p>
    </section>
  );
}
