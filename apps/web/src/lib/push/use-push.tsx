'use client';

import { useAppConfig, useSaveDeviceToken } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { useCallback, useEffect, useState } from 'react';

import type { PushConfig } from '@/config';

import { useSession } from '@/lib/session';
import { useBrowserValue } from '@/lib/use-browser-value';

import { usePushConfig } from './config';
import { type PushPermission, needsSaving, pushPermission, pushToken, rememberPush, savedPush } from './push';

export type EnableResult = 'done' | 'refused' | 'unsupported' | 'failed';

export interface PushOnDevice {
  /** `unsupported` too when push is off for the site. Read after the page is in the browser. */
  readonly permission: PushPermission;
  /** Allowed, and this account's token handed over from this device. */
  readonly on: boolean;
  readonly working: boolean;
  readonly enable: () => Promise<EnableResult>;
}

const off: PushConfig = { mode: 'off' };

/**
 * Push as this site has it: the image's settings (Firebase's web keys), and only while the API
 * says notifications reach phones (`app/config`'s `push`; `false` until the backend has
 * Firebase). Off too until that answer is in: nobody is asked for a permission that would
 * bring nothing.
 */
export function useSitePush(): PushConfig {
  const config = usePushConfig();
  const { locale } = useI18n();
  const sends = useAppConfig(locale).data?.push === true;

  return sends ? config : off;
}

/** Push on this device for the signed-in account: whether it is on, and turning it on. */
export function usePush(): PushOnDevice {
  const config = useSitePush();
  const account = useSession().data?.user?.id ?? null;
  const save = useSaveDeviceToken();
  // Known only in the browser ("unsupported" on the server), read again at each draw.
  const permission = useBrowserValue<PushPermission>(() => pushPermission(config), 'unsupported');
  const saved = useBrowserValue(() => account !== null && savedPush(account) !== null, false);
  const [working, setWorking] = useState(false);

  const enable = useCallback(async (): Promise<EnableResult> => {
    if (account === null || pushPermission(config) === 'unsupported') {
      return 'unsupported';
    }

    setWorking(true);

    try {
      const answer = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();

      if (answer !== 'granted') {
        return 'refused';
      }

      const token = await pushToken(config, savedPush(account)?.token ?? null);

      await save.mutateAsync({ token, platform: 'web' });
      rememberPush({ account, token, savedAt: Date.now() });

      return 'done';
    } catch {
      return 'failed';
    } finally {
      setWorking(false);
    }
  }, [account, config, save]);

  return { permission, on: permission === 'granted' && saved, working, enable };
}

/**
 * On the signed-in screens: when the browser already allows notifications, the token is handed
 * over again once a day, and after signing in again (the API dropped it at sign-out), with no
 * question asked.
 */
export function useKeepPushToken(): void {
  const config = useSitePush();
  const account = useSession().data?.user?.id ?? null;
  const { mutateAsync } = useSaveDeviceToken();

  useEffect(() => {
    if (account === null || pushPermission(config) !== 'granted') {
      return;
    }

    const record = savedPush(account);

    if (!needsSaving(record, Date.now())) {
      return;
    }

    void (async () => {
      try {
        const token = await pushToken(config, record?.token ?? null);

        await mutateAsync({ token, platform: 'web' });
        rememberPush({ account, token, savedAt: Date.now() });
      } catch {
        // Tried again on the next signed-in screen.
      }
    })();
  }, [account, config, mutateAsync]);
}
