import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { districts } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { refusedTitle } from '@/test/publish-handlers';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { router } from '../../../vitest.setup';
import { AddProperty } from './property-form';

type User = ReturnType<typeof userEvent.setup>;

/** Fills every field the API needs for a flat for sale. */
async function fill(user: User, title = 'شقة 3 غرف للبيع في المنطقة السابعة'): Promise<void> {
  await user.click(await screen.findByRole('button', { name: 'شقة' }));
  await user.type(screen.getByRole('textbox', { name: 'العنوان' }), title);
  await user.type(screen.getByRole('textbox', { name: 'السعر (ج.م)' }), '١٬٨٠٠٬٠٠٠');
  await user.type(screen.getByRole('textbox', { name: 'المساحة (م²)' }), '١٢٠');
  await user.type(screen.getByRole('textbox', { name: 'الوصف' }), 'الدور التالت، تشطيب سوبر لوكس، قريبة من الجامعة.');
  await user.click(screen.getByRole('button', { name: districts[0]?.name_ar ?? '' }));
  await user.click(screen.getByRole('button', { name: 'استخدم مكاني' }));
}

describe('adding a property', () => {
  beforeEach(() => {
    localStorage.clear();
    browser.signedIn = true;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (found: (position: { coords: { latitude: number; longitude: number } }) => void) =>
          found({ coords: { latitude: 30.38, longitude: 30.52 } }),
      },
    });
  });

  it('asks an account without a confirmed phone to confirm it first', async () => {
    renderScreen(<AddProperty purpose="sale" />);

    expect(await screen.findByRole('heading', { name: 'أكّد رقمك الأول' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'العنوان' })).not.toBeInTheDocument();
  });

  it('says what is missing before anything is sent', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<AddProperty purpose="sale" />);
    await user.click(await screen.findByRole('button', { name: 'انشر الإعلان' }));

    expect(await screen.findByText('العنوان من 5 لـ 120 حرف.')).toBeInTheDocument();
    expect(screen.getByText('اختار المنطقة.')).toBeInTheDocument();
    expect(screen.getByText('حدّد المكان على الخريطة.')).toBeInTheDocument();
    expect(browser.world.publish.sent).toHaveLength(0);
  });

  it('sends the property to review, the way the API reads it, then opens My listings', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<AddProperty purpose="sale" />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'انشر الإعلان' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/me/listings?kind=properties'));

    const body = browser.world.publish.sent.at(-1)?.body as Record<string, unknown>;

    expect(body).toMatchObject({
      purpose: 'sale',
      type: 'apartment',
      price: '1800000',
      area_m2: 120,
      district_id: districts[0]?.id,
      lat: 30.38,
      lng: 30.52,
      photos: [],
      submit: true,
    });
    expect(body).not.toHaveProperty('rent_period');
    expect(browser.world.publish.properties[0]?.status).toBe('pending_review');
  });

  it('keeps a draft on the API when asked', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<AddProperty purpose="sale" />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'احفظه مسودة' }));

    await waitFor(() => expect(browser.world.publish.properties[0]?.status).toBe('draft'));
  });

  it("puts the API's refusal of a field under that field", async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<AddProperty purpose="sale" />);
    await fill(user, refusedTitle);
    await user.click(screen.getByRole('button', { name: 'انشر الإعلان' }));

    const title = screen.getByRole('textbox', { name: 'العنوان' });

    await waitFor(() => expect(title).toHaveAccessibleDescription('الكلام ده مش مسموح في العنوان.'));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('asks for the rent period of a property for rent', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<AddProperty purpose="rent" />);

    const period = await screen.findByRole('group', { name: 'الإيجار' });

    await user.click(screen.getByRole('button', { name: 'انشر الإعلان' }));

    expect(await within(period).findByText('اختار واحدة.')).toBeInTheDocument();
  });

  it('brings back what was being written, on this device', async () => {
    confirmPhone(browser.world);
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const first = renderScreen(<AddProperty purpose="sale" />);

    await user.type(await screen.findByRole('textbox', { name: 'العنوان' }), 'شقة على النيل');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    first.unmount();
    vi.useRealTimers();

    renderScreen(<AddProperty purpose="sale" />);

    expect(await screen.findByText('رجّعنالك اللي كنت كاتبه.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'العنوان' })).toHaveValue('شقة على النيل');

    await userEvent.setup().click(screen.getByRole('button', { name: 'ابدأ من جديد' }));

    expect(screen.getByRole('textbox', { name: 'العنوان' })).toHaveValue('');
  });
});
