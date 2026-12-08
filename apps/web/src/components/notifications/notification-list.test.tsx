import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  bookingConfirmed,
  listingApproved,
  offerArrived,
  olderNotice,
  reviewReceived,
} from '@/test/notification-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { NotificationList } from './notification-list';

const rowOf = (title: string) => screen.getByText(title).closest('a') as HTMLElement;

describe('the notifications screen', () => {
  beforeEach(() => {
    browser.signedIn = true;
  });

  it('puts the unread ones under "new" and the rest under "earlier", each to its screen on this site', async () => {
    renderScreen(<NotificationList />);

    const fresh = await screen.findByRole('region', { name: 'جديدة' });
    const earlier = screen.getByRole('region', { name: 'قبل كده' });

    expect(within(fresh).getByText(offerArrived.title)).toBeInTheDocument();
    expect(within(fresh).getByText(bookingConfirmed.title)).toBeInTheDocument();
    expect(within(earlier).getByText(reviewReceived.title)).toBeInTheDocument();

    // The API names screens by its paths; the row goes straight to the site's page.
    expect(rowOf(offerArrived.title)).toHaveAttribute('href', offerArrived.route);
    expect(rowOf(reviewReceived.title)).toHaveAttribute('href', '/me/provider/reviews');
    expect(rowOf(listingApproved.title)).toHaveAttribute('href', '/real-estate/019ac5a0-3333-7a77-8b88-2c99d00e1f04');

    expect(within(rowOf(offerArrived.title)).getByText('جديد')).toBeInTheDocument();
    expect(within(rowOf(reviewReceived.title)).queryByText('جديد')).not.toBeInTheDocument();
  });

  it('marks one read when it is opened', async () => {
    const user = userEvent.setup();

    renderScreen(<NotificationList />);
    await screen.findByText(offerArrived.title);

    await user.click(rowOf(offerArrived.title));

    await waitFor(() =>
      expect(browser.world.notifications.rows.find((row) => row.id === offerArrived.id)?.read_at).not.toBeNull(),
    );
    expect(browser.world.notifications.rows.find((row) => row.id === bookingConfirmed.id)?.read_at).toBeNull();
  });

  it('marks all read, and the button goes away', async () => {
    const user = userEvent.setup();

    renderScreen(<NotificationList />);
    await user.click(await screen.findByRole('button', { name: 'علّم الكل كمقروء' }));

    await waitFor(() => expect(screen.queryByRole('region', { name: 'جديدة' })).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'علّم الكل كمقروء' })).not.toBeInTheDocument();
    expect(browser.world.notifications.rows.every((row) => row.read_at !== null)).toBe(true);
  });

  it('reads the older page behind the cursor', async () => {
    const user = userEvent.setup();

    renderScreen(<NotificationList />);
    await user.click(await screen.findByRole('button', { name: 'إشعارات أقدم' }));

    expect(await screen.findByText(olderNotice.title)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إشعارات أقدم' })).not.toBeInTheDocument();
  });

  it('says what will come here when there is nothing yet, with the one next step', async () => {
    browser.world.notifications.rows = [];
    browser.world.notifications.older = [];
    renderScreen(<NotificationList />);

    expect(await screen.findByText('مفيش إشعارات لسه')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'إعدادات الإشعارات' })).toHaveAttribute(
      'href',
      '/me/settings/notifications',
    );
    expect(screen.queryByRole('button', { name: 'علّم الكل كمقروء' })).not.toBeInTheDocument();
  });

  it('shows the API’s error with a retry', async () => {
    browser.world.notifications.listFails = true;
    renderScreen(<NotificationList />);

    // A server fault is asked twice more before the error shows.
    expect(await screen.findByRole('button', { name: /حاول تاني|جرّب تاني/ }, { timeout: 8000 })).toBeInTheDocument();
  }, 10000);

  it('reads in English, left to right', async () => {
    renderScreen(<NotificationList />, 'en');

    expect(await screen.findByRole('region', { name: 'New' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeInTheDocument();
  });
});
