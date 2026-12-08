import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { publishedProvider, reviewWithoutReply, urgentJob } from '@/test/booking-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { ProviderReviewsScreen } from './provider-reviews';
import { ProviderUrgentScreen } from './provider-urgent';

function located(): void {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: vi.fn((done: PositionCallback) =>
        done({ coords: { latitude: 30.37, longitude: 30.51 } } as GeolocationPosition),
      ),
    },
  });
}

describe('craftsman mode', () => {
  beforeEach(() => {
    browser.signedIn = true;
    browser.world.publish.provider = structuredClone(publishedProvider);
  });

  it('asks for a published profile first', async () => {
    browser.world.publish.provider = null;
    renderScreen(<ProviderUrgentScreen />);

    expect(await screen.findByText('وضع الصنايعي محتاج بروفايل صنايعي منشور.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'اعمل بروفايل صنايعي' })).toHaveAttribute('href', '/me/provider');
  });

  it('turns availability on with the place the browser gives, and shows the record', async () => {
    const user = userEvent.setup();

    located();
    renderScreen(<ProviderUrgentScreen />);

    expect(await screen.findByRole('heading', { name: 'انت مش متاح' })).toBeInTheDocument();
    expect(await screen.findByText('12')).toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'متاح للطوارئ' }));

    expect(await screen.findByRole('heading', { name: 'انت متاح دلوقتي' })).toBeInTheDocument();
    expect(browser.world.bookings.sent.at(-1)?.body).toEqual({ available: true, located: true });
  });

  it('offers on a job with minutes and a price, the API saying the minutes it takes', async () => {
    const user = userEvent.setup();

    renderScreen(<ProviderUrgentScreen />);

    const job = (await screen.findByText(urgentJob.note)).closest('article') as HTMLElement;

    expect(within(job).getByText(/فاضل .* ثانية للرد/)).toBeInTheDocument();

    await user.type(within(job).getByRole('textbox', { name: 'هتوصل خلال كام دقيقة؟' }), '5');
    await user.click(within(job).getByRole('button', { name: 'قدّم عرض' }));

    expect(await within(job).findByText('الوقت لازم يكون من 10 لـ 60 دقيقة.')).toBeInTheDocument();

    await user.clear(within(job).getByRole('textbox', { name: 'هتوصل خلال كام دقيقة؟' }));
    await user.type(within(job).getByRole('textbox', { name: 'هتوصل خلال كام دقيقة؟' }), '٢٠');
    await user.type(within(job).getByRole('textbox', { name: 'السعر (اختياري)' }), '150');
    await user.click(within(job).getByRole('button', { name: 'قدّم عرض' }));

    expect(await screen.findByText('عرضك: 20 دقيقة · 150 ج.م')).toBeInTheDocument();
    expect(browser.world.bookings.sent.at(-1)?.body).toEqual({ eta_minutes: 20, price: '150' });
  });

  it('declines a job', async () => {
    const user = userEvent.setup();

    renderScreen(<ProviderUrgentScreen />);
    await user.click(await screen.findByRole('button', { name: 'رفض' }));

    expect(await screen.findByText('رفضته')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'رفض' })).not.toBeInTheDocument());
  });
});

describe("a craftsman's reviews", () => {
  beforeEach(() => {
    browser.signedIn = true;
    browser.world.publish.provider = structuredClone(publishedProvider);
  });

  it('replies to a review without one', async () => {
    const user = userEvent.setup();

    renderScreen(<ProviderReviewsScreen />);

    const review = (await screen.findByText(reviewWithoutReply.comment)).closest('article') as HTMLElement;

    expect(screen.getByText('آسف على التأخير، شكرًا ليك.')).toBeInTheDocument();

    await user.click(within(review).getByRole('button', { name: 'رد' }));
    await user.type(within(review).getByRole('textbox', { name: 'ردّك' }), 'شكرًا يا فندم');
    await user.click(within(review).getByRole('button', { name: 'ابعت الرد' }));

    expect(await within(review).findByText('شكرًا يا فندم')).toBeInTheDocument();
    expect(within(review).queryByRole('button', { name: 'رد' })).not.toBeInTheDocument();
  });
});
