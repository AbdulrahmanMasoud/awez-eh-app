import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PushConfig } from '@/config';
import { laterFor, rememberPush } from '@/lib/push/push';
import { useKeepPushToken } from '@/lib/push/use-push';
import { PushConfigProvider } from '@/lib/push/config';
import { account } from '@/test/fixtures';
import { ApiProvider } from '@/components/api-provider';
import { I18nProvider } from '@awez/i18n/react';
import { dictionaries } from '@awez/i18n';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { DevicePush, PushPrompt } from './push-prompt';

type Permission = 'default' | 'granted' | 'denied';

/** The browser's Notification, answering the question as told. */
function stubNotification(permission: Permission, answer: Permission = permission) {
  const stub = {
    permission,
    requestPermission: vi.fn(() => {
      stub.permission = answer;

      return Promise.resolve(answer);
    }),
  };

  vi.stubGlobal('Notification', stub);

  return stub;
}

const fake: PushConfig = { mode: 'fake' };

function withPush(ui: ReactNode, config: PushConfig = fake) {
  return renderScreen(<PushConfigProvider config={config}>{ui}</PushConfigProvider>);
}

describe('the push card', () => {
  beforeEach(() => {
    browser.signedIn = true;
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the browser, hands the token to the API and says it is on', async () => {
    const user = userEvent.setup();
    const notification = stubNotification('default', 'granted');

    withPush(<PushPrompt />);
    await user.click(await screen.findByRole('button', { name: 'فعّل الإشعارات' }));

    expect(await screen.findByText('تمام، الإشعارات اشتغلت على الجهاز ده.')).toBeInTheDocument();
    expect(notification.requestPermission).toHaveBeenCalledOnce();
    expect(browser.world.notifications.deviceTokens).toEqual([
      { token: expect.stringMatching(/^fake-web-/) as unknown, platform: 'web' },
    ]);
  });

  it('says how to allow them when the browser is told no', async () => {
    const user = userEvent.setup();

    stubNotification('default', 'denied');
    withPush(<PushPrompt />);
    await user.click(await screen.findByRole('button', { name: 'فعّل الإشعارات' }));

    expect(await screen.findByText(/المتصفح رافض الإشعارات/)).toBeInTheDocument();
    expect(browser.world.notifications.deviceTokens).toEqual([]);
  });

  it('goes away for fourteen days on "not now"', async () => {
    const user = userEvent.setup();

    stubNotification('default');
    const { unmount } = withPush(<PushPrompt />);

    await user.click(await screen.findByRole('button', { name: 'مش دلوقتي' }));
    expect(screen.queryByRole('button', { name: 'فعّل الإشعارات' })).not.toBeInTheDocument();
    unmount();

    withPush(<PushPrompt />);
    await waitFor(() => expect(screen.queryByText('تحب نبلغك؟')).not.toBeInTheDocument());

    const later = Number(window.localStorage.getItem('awez.push.later'));

    window.localStorage.setItem('awez.push.later', String(later - laterFor - 1));
    withPush(<PushPrompt />);
    expect(await screen.findAllByText('تحب نبلغك؟')).not.toHaveLength(0);
  });

  it('is not shown when push is off for the site, already on, or refused before', async () => {
    stubNotification('default');
    const { unmount } = withPush(<PushPrompt />, { mode: 'off' });

    await waitFor(() => expect(screen.queryByText('تحب نبلغك؟')).not.toBeInTheDocument());
    unmount();

    stubNotification('denied');
    const second = withPush(<PushPrompt />);

    await waitFor(() => expect(screen.queryByText('تحب نبلغك؟')).not.toBeInTheDocument());
    second.unmount();

    stubNotification('granted');
    rememberPush({ account: account.id ?? '', token: 'fake-web-1', savedAt: Date.now() });
    withPush(<PushPrompt />);
    await waitFor(() => expect(screen.queryByText('تحب نبلغك؟')).not.toBeInTheDocument());
  });
});

describe('this device in the notification settings', () => {
  beforeEach(() => {
    browser.signedIn = true;
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('turns push on from settings', async () => {
    const user = userEvent.setup();

    stubNotification('default', 'granted');
    withPush(<DevicePush />);

    expect(await screen.findByText('الإشعارات مش شغالة على الجهاز ده.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'فعّل الإشعارات' }));
    expect(await screen.findByText('الإشعارات شغالة على الجهاز ده.')).toBeInTheDocument();
  });

  it('says how to unblock them, or that the browser cannot', async () => {
    stubNotification('denied');
    const { unmount } = withPush(<DevicePush />);

    expect(await screen.findByText(/المتصفح مانع الإشعارات/)).toBeInTheDocument();
    unmount();

    vi.unstubAllGlobals();
    withPush(<DevicePush />);
    expect(await screen.findByText(/المتصفح ده مش بيدعم الإشعارات/)).toBeInTheDocument();
  });
});

describe('while the API sends nothing to phones (`app/config` says `push: false`)', () => {
  beforeEach(() => {
    browser.signedIn = true;
    browser.world.push = false;
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Long enough for the mocked API to have answered `app/config`. */
  async function settle(): Promise<void> {
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  }

  it('never shows the card nor asks the browser', async () => {
    const notification = stubNotification('default', 'granted');

    withPush(<PushPrompt />);
    await settle();

    expect(screen.queryByText('تحب نبلغك؟')).not.toBeInTheDocument();
    expect(notification.requestPermission).not.toHaveBeenCalled();
  });

  it('leaves "this device" out of the settings', async () => {
    stubNotification('default');

    withPush(<DevicePush />);
    await settle();

    expect(screen.queryByRole('heading', { name: 'الجهاز ده' })).not.toBeInTheDocument();
  });

  it('hands no token over, even where the browser already allows notifications', async () => {
    stubNotification('granted');

    renderHook(() => useKeepPushToken(), {
      wrapper: ({ children }) => (
        <I18nProvider locale="ar" dictionary={dictionaries.ar}>
          <ApiProvider>
            <PushConfigProvider config={fake}>{children}</PushConfigProvider>
          </ApiProvider>
        </I18nProvider>
      ),
    });
    await settle();

    expect(browser.world.notifications.deviceTokens).toEqual([]);
  });

  it('shows the card again once the API sends to phones', async () => {
    browser.world.push = true;
    stubNotification('default');

    withPush(<PushPrompt />);

    expect(await screen.findByText('تحب نبلغك؟')).toBeInTheDocument();
  });
});
