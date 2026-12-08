import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { searchingUrgent, urgentId, urgentOffer } from '@/test/booking-fixtures';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { router } from '../../../vitest.setup';
import { UrgentScreen } from './urgent-page';

function waiting(stage: string, offers: unknown[] = []): void {
  browser.world.bookings.urgent = { ...structuredClone(searchingUrgent), stage, offers } as never;
  // The mocked API brings the offer on the second read; these tests start where they need.
  browser.world.bookings.urgentReads = -100;
}

describe('an urgent request', () => {
  beforeEach(() => {
    browser.signedIn = true;
    confirmPhone(browser.world);
  });

  it('says it is looking, how many were asked and until when, with a way to cancel', async () => {
    waiting('searching');
    renderScreen(<UrgentScreen id={urgentId} />);

    expect(await screen.findByRole('heading', { name: 'بندوّر…' })).toBeInTheDocument();
    expect(screen.getByText('طلبك وصل لـ 4 صنايعية')).toBeInTheDocument();
    expect(screen.getByText('المحاولة 1 من 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ألغي الطلب' })).toBeInTheDocument();
  });

  it('shows the offers and books the one chosen', async () => {
    const user = userEvent.setup();

    waiting('choosing', [structuredClone(urgentOffer)]);
    renderScreen(<UrgentScreen id={urgentId} />);

    const offer = (await screen.findByText(urgentOffer.provider.display_name)).closest('article') as HTMLElement;

    expect(within(offer).getByText('هيوصل خلال 20 دقيقة')).toBeInTheDocument();
    expect(within(offer).getByText('السعر 200 ج.م')).toBeInTheDocument();
    expect(within(offer).getByText('رد سريع')).toBeInTheDocument();
    expect(within(offer).getByRole('link', { name: 'البروفايل' })).toHaveAttribute(
      'href',
      `/services/${urgentOffer.provider.id}`,
    );

    await user.click(within(offer).getByRole('button', { name: 'اختاره' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/bookings/${urgentId}`));
    expect(browser.world.bookings.mine[0]?.id).toBe(urgentId);
  });

  it('cancels after asking', async () => {
    const user = userEvent.setup();

    waiting('searching');
    renderScreen(<UrgentScreen id={urgentId} />);
    await user.click(await screen.findByRole('button', { name: 'ألغي الطلب' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'ألغي' }));

    expect(await screen.findByRole('heading', { name: 'الطلب اتلغى' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'اطلب تاني' })).toHaveAttribute('href', '/urgent');
  });

  it('says nobody answered, with the next steps', async () => {
    waiting('unanswered');
    renderScreen(<UrgentScreen id={urgentId} />);

    expect(await screen.findByRole('heading', { name: 'محدش ردّ المرة دي' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'دوّر على صنايعي' })).toHaveAttribute('href', '/services');
  });
});
