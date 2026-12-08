import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { districts } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { newProvider } from '@/test/publish-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { ProviderScreen } from './provider-screen';

const idPhoto = (name: string) => new File(['pixels'], name, { type: 'image/jpeg' });

describe('the craftsman profile', () => {
  beforeEach(() => {
    browser.signedIn = true;
    confirmPhone(browser.world);
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (found: (position: { coords: { latitude: number; longitude: number } }) => void) =>
          found({ coords: { latitude: 30.38, longitude: 30.52 } }),
      },
    });
  });

  it('makes a profile with its trades, the first chosen as the main one', async () => {
    const user = userEvent.setup();

    renderScreen(<ProviderScreen />);

    expect(await screen.findByRole('heading', { name: 'اشتغل معانا كصنايعي' })).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'الاسم اللي الناس هتشوفه' }), 'الأسطى محمود السباك');
    await user.click(screen.getByRole('button', { name: 'سباك' }));
    await user.click(screen.getByRole('button', { name: districts[0]?.name_ar ?? '' }));
    await user.click(screen.getByRole('button', { name: 'استخدم مكاني' }));
    await user.click(screen.getByRole('button', { name: 'ابعت البروفايل للمراجعة' }));

    expect(await screen.findByText('قيد المراجعة')).toBeInTheDocument();
    expect(browser.world.publish.sent.at(-1)?.body).toMatchObject({
      display_name: 'الأسطى محمود السباك',
      trade_ids: ['01a21316-8a29-777c-bb96-3b1d25795c32'],
      primary_trade_id: '01a21316-8a29-777c-bb96-3b1d25795c32',
      district_id: districts[0]?.id,
      service_radius_km: 5,
    });
  });

  it('asks for both sides of the ID card, then shows the request in review', async () => {
    browser.world.publish.provider = { ...newProvider, display_name: 'الأسطى محمود' };

    const user = userEvent.setup();

    renderScreen(<ProviderScreen />);
    await user.click(await screen.findByRole('button', { name: 'ابعت للتوثيق' }));

    expect(await screen.findByText('ضيف صورة وش البطاقة وضهرها.')).toBeInTheDocument();

    await user.upload(screen.getByLabelText('وش البطاقة', { selector: 'input' }), idPhoto('front.jpg'));
    await user.upload(screen.getByLabelText('ضهر البطاقة', { selector: 'input' }), idPhoto('back.jpg'));
    await user.click(screen.getByRole('button', { name: 'ابعت للتوثيق' }));

    expect(await screen.findByText(/طلب التوثيق قيد المراجعة من/)).toBeInTheDocument();
    expect(browser.world.publish.sent.at(-1)?.body).toEqual({ sides: ['id_front', 'id_back'] });
  });

  it('shows no form once the profile is closed', async () => {
    browser.world.publish.provider = { ...newProvider, status: 'archived', editable: false, allowed_actions: [] };
    renderScreen(<ProviderScreen />);

    expect(await screen.findByText('مقفول')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'الاسم اللي الناس هتشوفه' })).not.toBeInTheDocument(),
    );
  });
});
