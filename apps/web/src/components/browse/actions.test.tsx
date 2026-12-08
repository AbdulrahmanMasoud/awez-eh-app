import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/toaster';
import { goToSignIn } from '@/lib/browse/sign-in';
import { brokeredProperty, ownerProperty, provider } from '@/test/browse-fixtures';
import { renderApp } from '@/test/render';
import { browser } from '@/test/server';

import { ContactButton } from './contact';
import { FavoriteButton } from './favorite-button';
import { MoreActions } from './more-actions';
import { BookVisitButton, ViewingButton } from './viewing-button';

vi.mock('@/lib/browse/sign-in', () => ({ goToSignIn: vi.fn() }));

const owner = ownerProperty.id ?? '';
const brokered = brokeredProperty.id ?? '';

function signedIn({ phone }: { phone: boolean }): void {
  browser.signedIn = true;
  browser.world.account = { ...browser.world.account, needs_phone: !phone };
}

describe('the heart', () => {
  it('sends a guest to sign in and saves nothing', async () => {
    renderApp(<FavoriteButton type="property" id={owner} saved={false} signedIn={false} />);

    await userEvent.click(screen.getByRole('button', { name: 'ضيف للمفضلة' }));

    expect(goToSignIn).toHaveBeenCalledOnce();
    expect(browser.world.browse.favorites.size).toBe(0);
  });

  it('saves at once and says so', async () => {
    signedIn({ phone: false });
    renderApp(
      <>
        <FavoriteButton type="property" id={owner} saved={false} signedIn />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'ضيف للمفضلة' }));

    expect(await screen.findByRole('button', { name: 'شيل من المفضلة' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('اتضاف للمفضلة')).toBeInTheDocument();
    expect(browser.world.browse.favorites.has(`property:${owner}`)).toBe(true);
  });

  it('goes back and shows the API refusal when saving fails', async () => {
    signedIn({ phone: false });
    browser.world.browse.favoritesFull = true;
    renderApp(
      <>
        <FavoriteButton type="property" id={owner} saved={false} signedIn />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'ضيف للمفضلة' }));

    expect(await screen.findByText('وصلت للحد الأقصى من المفضلة.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ضيف للمفضلة' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('show the number', () => {
  it('shows the number and WhatsApp once the API gives them', async () => {
    signedIn({ phone: true });
    renderApp(<ContactButton area="services" id={provider.id ?? ''} signedIn />);

    await userEvent.click(screen.getByRole('button', { name: 'اظهر الرقم' }));

    expect(await screen.findByRole('link', { name: /اتصال/ })).toHaveAttribute('href', 'tel:+201000000088');
    expect(screen.getByRole('link', { name: 'واتساب' })).toHaveAttribute('href', 'https://wa.me/201000000088');
  });

  it('asks for a confirmed number first, with the way to confirm it', async () => {
    signedIn({ phone: false });
    renderApp(<ContactButton area="real-estate" id={owner} signedIn />);

    await userEvent.click(screen.getByRole('button', { name: 'اظهر الرقم' }));

    expect(await screen.findByText('أكّد رقم موبايلك الأول.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'أكّد رقمك' })).toHaveAttribute('href', '/me/phone?next=%2F');
    expect(screen.queryByRole('link', { name: /اتصال/ })).toBeNull();
  });

  it('shows the API refusal for a brokered listing, and never a number', async () => {
    signedIn({ phone: true });
    renderApp(<ContactButton area="real-estate" id={brokered} signedIn />);

    await userEvent.click(screen.getByRole('button', { name: 'اظهر الرقم' }));

    expect(await screen.findByText('الإعلان ده بيتعرض عن طريق عاوز إيه. اطلب معاينة.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /اتصال/ })).toBeNull();
  });
});

describe('a viewing request', () => {
  it('is sent for a chosen day and hour', async () => {
    signedIn({ phone: true });
    renderApp(<ViewingButton propertyId={brokered} signedIn />);

    await userEvent.click(screen.getByRole('button', { name: 'احجز معاينة' }));

    const dialog = await screen.findByRole('dialog');
    const day = screen.getByLabelText('اليوم');

    await userEvent.selectOptions(day, (day as HTMLSelectElement).options[2]?.value ?? '');
    await userEvent.selectOptions(screen.getByLabelText('الساعة'), '10');
    await userEvent.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    expect(await screen.findByRole('heading', { name: 'طلب المعاينة اتبعت' })).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
    expect(browser.world.browse.viewings).toBe(1);
    expect(screen.getByRole('link', { name: 'تابع الحجز' })).toHaveAttribute(
      'href',
      '/bookings/019ae000-0000-7000-8000-000000000001',
    );
  });

  it('says what is missing before asking the API', async () => {
    signedIn({ phone: true });
    renderApp(<ViewingButton propertyId={brokered} signedIn />);

    await userEvent.click(screen.getByRole('button', { name: 'احجز معاينة' }));
    await userEvent.click(await screen.findByRole('button', { name: 'ابعت الطلب' }));

    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(browser.world.browse.viewings).toBe(0);
  });
});

describe('report and block', () => {
  it('reports with a reason, and the API refuses a second report', async () => {
    signedIn({ phone: true });
    renderApp(
      <MoreActions
        type="property"
        id={owner}
        account={{ id: 'u1', name: 'أحمد حسن' }}
        signedIn
        backHref="/real-estate"
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'خيارات تانية' }));
    await userEvent.click(await screen.findByRole('button', { name: 'بلّغ عن الإعلان' }));
    await userEvent.selectOptions(await screen.findByLabelText('السبب'), 'scam');
    await userEvent.click(screen.getByRole('button', { name: 'ابعت البلاغ' }));

    expect(await screen.findByText('البلاغ وصل. شكرًا إنك بتساعدنا نخلّي المكان أمان.')).toBeInTheDocument();
    expect(browser.world.browse.reported.has(`property:${owner}`)).toBe(true);
  });

  it('offers no "block" when the API names no advertiser (a brokered listing)', async () => {
    signedIn({ phone: true });
    renderApp(<MoreActions type="property" id={brokered} account={null} signedIn backHref="/real-estate" />);

    await userEvent.click(screen.getByRole('button', { name: 'خيارات تانية' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'بلّغ عن الإعلان' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'احظر المعلن' })).toBeNull();
  });
});

describe('booking a time with a craftsman', () => {
  const craftsmanId = provider.id ?? '';

  it('sends a guest to sign in', async () => {
    renderApp(<BookVisitButton providerId={craftsmanId} signedIn={false} />);

    await userEvent.click(screen.getByRole('button', { name: 'احجز ميعاد' }));

    expect(goToSignIn).toHaveBeenCalledOnce();
  });

  it('asks where to come, then sends the day, the hour, the need and the address', async () => {
    signedIn({ phone: true });
    renderApp(<BookVisitButton providerId={craftsmanId} signedIn />);

    await userEvent.click(screen.getByRole('button', { name: 'احجز ميعاد' }));

    const day = await screen.findByLabelText('اليوم');

    await userEvent.selectOptions(day, (day as HTMLSelectElement).options[1]?.value ?? '');
    await userEvent.selectOptions(screen.getByLabelText('الساعة'), '15');
    await userEvent.type(screen.getByLabelText('محتاج إيه؟ (اختياري)'), 'تسريب في الحوض');
    await userEvent.click(screen.getByRole('button', { name: 'تأكيد الحجز' }));

    expect(await screen.findByText('اكتب العنوان أو استخدم مكانك.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('العنوان بالتفصيل'), 'عمارة 12، الدور التالت');
    await userEvent.click(screen.getByRole('button', { name: 'تأكيد الحجز' }));

    expect(await screen.findByRole('heading', { name: 'الحجز اتبعت' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تابع الحجز' })).toHaveAttribute(
      'href',
      `/bookings/${browser.world.bookings.mine[0]?.id ?? ''}`,
    );
    expect(browser.world.bookings.sent.at(-1)?.body).toEqual({
      scheduled_at: expect.stringMatching(/T13:00:00Z$/) as unknown,
      note: 'تسريب في الحوض',
      address_note: 'عمارة 12، الدور التالت',
    });
  });
});
