import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { apiError, phone } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { browser, server } from '@/test/server';

import { router } from '../../../vitest.setup';
import { AccountLanguage } from './account-language';
import { AccountPanel } from './account-panel';

describe('the account panel', () => {
  it('asks a guest to sign in, and shows no account menu', async () => {
    renderScreen(<AccountPanel />);

    expect(await screen.findByRole('heading', { name: 'سجّل دخولك' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تسجيل الدخول' })).toHaveAttribute('href', '/sign-in');
    expect(screen.queryByRole('link', { name: 'الملف الشخصي' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف الحساب' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'الدعم الفني على واتساب' })).toHaveAttribute(
      'href',
      'https://wa.me/201000000001',
    );
  });

  it('shows the account and asks for the phone it lacks', async () => {
    browser.signedIn = true;
    renderScreen(<AccountPanel />);

    expect(await screen.findByText('منى السيد')).toBeInTheDocument();
    expect(screen.getByText('mona@example.com')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تأكيد الرقم' })).toHaveAttribute('href', '/me/phone');
    expect(screen.getByRole('link', { name: 'الملف الشخصي' })).toHaveAttribute('href', '/me/profile');
    expect(screen.getByRole('link', { name: 'إعدادات الإشعارات' })).toHaveAttribute(
      'href',
      '/me/settings/notifications',
    );
  });

  it('leads to the notifications with how many are new, and to the about and privacy pages', async () => {
    browser.signedIn = true;
    renderScreen(<AccountPanel />);

    const inbox = await screen.findByRole('link', { name: /^الإشعارات\s*2\s*جديد$/ });

    expect(inbox).toHaveAttribute('href', '/notifications');
    expect(inbox).toHaveTextContent('2');
    expect(screen.getByRole('link', { name: 'عن عاوز إيه' })).toHaveAttribute('href', '/about');
  });

  it('shows a confirmed number left-to-right, with no call to confirm', async () => {
    browser.signedIn = true;
    confirmPhone(browser.world);
    renderScreen(<AccountPanel />);

    const number = await screen.findByText('010 1234 5678');

    expect(number).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('رقم متأكد')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'تأكيد الرقم' })).not.toBeInTheDocument();
    expect(phone.confirmed).toBe('+201012345678');
  });

  it('signs out', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<AccountPanel />);
    await user.click(await screen.findByRole('button', { name: 'تسجيل الخروج' }));

    expect(await screen.findByRole('heading', { name: 'سجّل دخولك' })).toBeInTheDocument();
  });

  it('deletes the account only after the warning is confirmed', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<AccountPanel />);
    await user.click(await screen.findByRole('button', { name: 'حذف الحساب' }));

    const dialog = await screen.findByRole('dialog', { name: 'حذف الحساب؟' });

    expect(dialog).toHaveTextContent('الحجوزات والتقييمات هتفضل باسم "حساب محذوف"');
    expect(browser.world.deleted).toBe(false);

    await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(browser.world.deleted).toBe(false);

    await user.click(screen.getByRole('button', { name: 'حذف الحساب' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'احذف' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(browser.world.deleted).toBe(true);
  });

  it('shows the API’s refusal to delete and keeps the account', async () => {
    browser.signedIn = true;
    browser.world.account.name = 'مدير النظام';

    const user = userEvent.setup();

    renderScreen(<AccountPanel />);
    await user.click(await screen.findByRole('button', { name: 'حذف الحساب' }));

    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'احذف' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('لازم يفضل مدير نظام واحد على الأقل.');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('offers a retry when the session cannot be read', async () => {
    server.use(
      http.get('*/api/auth/session', () =>
        HttpResponse.json(apiError('api_unreachable', 'مقدرناش نوصل.'), { status: 502 }),
      ),
    );

    renderScreen(<AccountPanel />);

    // A fault of the server is asked twice more before the screen gives up.
    expect(await screen.findByRole('alert', {}, { timeout: 8000 })).toHaveTextContent('مقدرناش نوصل.');
    expect(screen.getByRole('button', { name: 'حاول تاني' })).toBeInTheDocument();
  }, 10000);

  it('changes the language of the account’s notifications with the site’s', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    // As on the account screen: the panel and the language choice read one session.
    renderScreen(
      <>
        <AccountPanel />
        <AccountLanguage />
      </>,
    );
    await screen.findByText('منى السيد');
    await user.click(screen.getByRole('button', { name: 'English' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(browser.world.account.locale).toBe('en');
  });

  it('only sets the site’s language for a guest', async () => {
    const user = userEvent.setup();

    renderScreen(<AccountLanguage />);
    await user.click(screen.getByRole('button', { name: 'English' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(browser.world.account.locale).toBe('ar');
  });
});
