import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NotificationSettings } from '@/components/settings/notification-settings';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { navigation, router } from '../../vitest.setup';
import { SignedIn } from './signed-in';

describe('a screen that belongs to an account', () => {
  it('shows itself to a signed-in resident', async () => {
    browser.signedIn = true;
    renderScreen(
      <SignedIn>
        <p>الشاشة</p>
      </SignedIn>,
    );

    expect(await screen.findByText('الشاشة')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('sends a guest to sign in, to come back to the same screen', async () => {
    navigation.pathname = '/me/profile';
    renderScreen(
      <SignedIn>
        <p>الشاشة</p>
      </SignedIn>,
    );

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in?next=%2Fme%2Fprofile'));
    expect(screen.queryByText('الشاشة')).not.toBeInTheDocument();
  });

  it('notices a session that ended while the screen was open', async () => {
    navigation.pathname = '/me/settings/notifications';
    browser.signedIn = true;
    renderScreen(
      <SignedIn>
        <NotificationSettings />
      </SignedIn>,
    );

    expect(await screen.findByRole('switch', { name: 'الحجوزات' })).toBeInTheDocument();

    // The account was deleted elsewhere: the next call is refused, and the session is asked again.
    browser.world.deleted = true;
    screen.getByRole('switch', { name: 'الحجوزات' }).click();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in?next=%2Fme%2Fsettings%2Fnotifications'));
  });
});
