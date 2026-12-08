import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { confirmPhone } from '@/test/handlers';
import { myProperty, rejectedUsedItem } from '@/test/publish-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { ListTabs, MyListings } from './my-listings';

describe('my listings', () => {
  it('shows each listing with its status, and only the moves the API allows', async () => {
    browser.signedIn = true;
    renderScreen(<MyListings tab="properties" />);

    // The title shows once, and once more for screen readers in the edit link.
    const row = (await screen.findAllByText(myProperty.title))[0]?.closest('li');

    expect(row).not.toBeNull();

    const listing = within(row as HTMLElement);

    expect(listing.getByText('منشور')).toBeInTheDocument();
    expect(listing.getByRole('link', { name: /^تعديل/ })).toHaveAttribute(
      'href',
      `/me/listings/properties/${myProperty.id}`,
    );
    expect(listing.getByRole('button', { name: 'وقّفه مؤقتًا' })).toBeInTheDocument();
    expect(listing.getByRole('button', { name: 'اتأجر' })).toBeInTheDocument();
    expect(listing.queryByRole('button', { name: 'اتباع' })).not.toBeInTheDocument();
    expect(listing.queryByRole('button', { name: 'ابعته للمراجعة' })).not.toBeInTheDocument();
  });

  it('pauses a listing, then shows what the API answers', async () => {
    browser.signedIn = true;
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<MyListings tab="properties" />);
    await user.click(await screen.findByRole('button', { name: 'وقّفه مؤقتًا' }));

    expect(await screen.findByText('متوقف مؤقتًا')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'رجّعه' })).toBeInTheDocument();
    expect(browser.world.publish.properties[0]?.status).toBe('paused');
  });

  it('asks before closing a listing for good', async () => {
    browser.signedIn = true;
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<MyListings tab="properties" />);
    await user.click(await screen.findByRole('button', { name: 'اقفله' }));

    const dialog = await screen.findByRole('dialog', { name: 'تقفل الإعلان ده؟' });

    await user.click(within(dialog).getByRole('button', { name: 'لأ' }));
    expect(browser.world.publish.properties[0]?.status).toBe('published');

    await user.click(screen.getByRole('button', { name: 'اقفله' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'اقفله' }));

    expect(await screen.findByText('مقفول')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^تعديل/ })).not.toBeInTheDocument();
  });

  it('shows why a listing was rejected, with the way to send it again', async () => {
    browser.signedIn = true;
    renderScreen(<MyListings tab="used-items" />);

    expect(await screen.findByText(`سبب الرفض: ${rejectedUsedItem.rejection_reason}`)).toBeInTheDocument();
    expect(screen.getByText('مرفوض')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ابعته للمراجعة' })).toBeInTheDocument();
  });

  it('leads an empty list to adding the first listing', async () => {
    browser.signedIn = true;
    renderScreen(<MyListings tab="places" />);

    expect(await screen.findByText('معندكش إعلانات لسه.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'أضف أول إعلان' })).toHaveAttribute('href', '/add');
  });

  it('leads an empty claims tab to finding the shop', async () => {
    browser.signedIn = true;
    renderScreen(<MyListings tab="place-claims" />);

    expect(await screen.findByText('مطلبتش ملكية أي محل لسه.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'دوّر على محلك' })).toHaveAttribute('href', '/places');
  });

  it('shows the error with a retry when the list does not load', async () => {
    browser.signedIn = true;
    browser.world.publish.listsFail = true;

    const user = userEvent.setup();

    renderScreen(<MyListings tab="properties" />);

    // A server fault is asked twice more before the error shows.
    const retry = await screen.findByRole('button', { name: 'حاول تاني' }, { timeout: 6000 });

    browser.world.publish.listsFail = false;
    await user.click(retry);

    await waitFor(() => expect(screen.getAllByText(myProperty.title)[0]).toBeInTheDocument());
  }, 10000);

  it('marks the open tab', () => {
    renderScreen(<ListTabs current="used-items" />);

    expect(screen.getByRole('link', { name: 'مستعمل' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'عقارات' })).toHaveAttribute('href', '/me/listings?kind=properties');
  });
});
