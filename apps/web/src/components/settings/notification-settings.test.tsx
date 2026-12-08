import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { apiError } from '@/test/fixtures';
import { renderScreen } from '@/test/render';
import { browser, server } from '@/test/server';

import { NotificationSettings } from './notification-settings';

describe('notification settings', () => {
  it('shows the API’s five groups as switches', async () => {
    browser.signedIn = true;
    renderScreen(<NotificationSettings />);

    expect(await screen.findByRole('switch', { name: 'الحجوزات' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'التقييمات' })).not.toBeChecked();
    expect(screen.getAllByRole('switch')).toHaveLength(5);
  });

  it('sends a change at once, and only that group', async () => {
    browser.signedIn = true;

    const sent: unknown[] = [];

    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PATCH') {
        sent.push(await request.clone().json());
      }
    });

    const user = userEvent.setup();

    renderScreen(<NotificationSettings />);
    await user.click(await screen.findByRole('switch', { name: 'التقييمات' }));

    await waitFor(() => expect(browser.world.preferences.push?.reviews).toBe(true));
    expect(sent).toEqual([{ push: { reviews: true } }]);
    expect(screen.getByRole('switch', { name: 'التقييمات' })).toBeChecked();
    server.events.removeAllListeners();
  });

  it('puts the switch back and says why when the API refuses', async () => {
    browser.signedIn = true;
    server.use(
      http.patch('*/me/notification-preferences', () =>
        HttpResponse.json(apiError('too_many_requests', 'طلبات كثيرة جدًا، حاول مرة أخرى بعد قليل.'), { status: 429 }),
      ),
    );

    const user = userEvent.setup();

    renderScreen(<NotificationSettings />);
    await user.click(await screen.findByRole('switch', { name: 'الحجوزات' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('طلبات كثيرة جدًا، حاول مرة أخرى بعد قليل.');
    expect(screen.getByRole('switch', { name: 'الحجوزات' })).toBeChecked();
  });

  it('offers a retry when the settings cannot be read', async () => {
    browser.signedIn = true;
    server.use(
      http.get('*/me/notification-preferences', () =>
        HttpResponse.json(apiError('forbidden', 'مش مسموح.'), { status: 403 }),
      ),
    );

    renderScreen(<NotificationSettings />);

    expect(await screen.findByRole('alert')).toHaveTextContent('مش مسموح.');
    expect(screen.getByRole('button', { name: 'حاول تاني' })).toBeInTheDocument();
  });
});
