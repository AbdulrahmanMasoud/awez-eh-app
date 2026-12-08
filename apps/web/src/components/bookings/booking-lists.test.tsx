import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { doneVisit, incomingVisit, myViewing, myVisit } from '@/test/booking-fixtures';
import { asker } from '@/test/request-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { BookingList, BookingTabs } from './booking-lists';

describe('the bookings lists', () => {
  beforeEach(() => {
    browser.signedIn = true;
  });

  it('lists the account’s own bookings, each to its page, the finished one waiting for a rating', async () => {
    renderScreen(<BookingList kind="mine" />);

    await screen.findByText(myViewing.subject.title);

    const card = (id: string) =>
      screen.getAllByRole('link').find((link) => link.getAttribute('href') === `/bookings/${id}`) as HTMLElement;
    const visit = card(myVisit.id);

    expect(within(visit).getByText(myVisit.subject.title)).toBeInTheDocument();
    expect(within(visit).getByText('اتأكد')).toBeInTheDocument();

    const viewing = card(myViewing.id);

    expect(within(viewing).getByText('مع فريق عاوز إيه')).toBeInTheDocument();
    expect(within(viewing).getByText('معاينة عقار')).toBeInTheDocument();

    expect(within(card(doneVisit.id)).getByText('مستني تقييمك')).toBeInTheDocument();
  });

  it('lists the bookings asked of the account with who asked', async () => {
    renderScreen(<BookingList kind="incoming" />);

    const card = (await screen.findByText(`مع ${asker.name}`)).closest('a') as HTMLElement;

    expect(card).toHaveAttribute('href', `/bookings/${incomingVisit.id}`);
    expect(within(card).getByText('مستني تأكيد')).toBeInTheDocument();
  });

  it('says what to do when there is nothing yet', async () => {
    browser.world.bookings.incoming = [];
    renderScreen(<BookingList kind="incoming" />);

    expect(await screen.findByText(/مفيش حجوزات واردة لسه/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'بروفايل الصنايعي' })).toHaveAttribute('href', '/me/provider');
  });

  it('shows the API’s error with a retry', async () => {
    browser.world.bookings.listsFail = true;
    renderScreen(<BookingList kind="mine" />);

    // A server fault is asked twice more before the error shows.
    expect(await screen.findByRole('button', { name: /حاول تاني|جرّب تاني/ }, { timeout: 8000 })).toBeInTheDocument();
  }, 10000);

  it('marks the open tab', () => {
    renderScreen(<BookingTabs current="incoming" />);

    expect(screen.getByRole('link', { name: 'الواردة' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'حجوزاتي' })).toHaveAttribute('href', '/bookings');
  });
});
