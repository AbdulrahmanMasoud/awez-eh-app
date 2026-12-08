import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { apiError } from '@/test/fixtures';
import { renderScreen } from '@/test/render';
import { browser, server } from '@/test/server';

import { AccountPanel } from './account-panel';

describe('the account panel', () => {
  it('asks a guest to sign in, with no local form when the fake driver is off', async () => {
    renderScreen(<AccountPanel fakeSignIn={false} />);

    expect(await screen.findByRole('heading', { name: 'سجّل دخولك' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('signs in through the local form, shows the account, and signs out', async () => {
    const user = userEvent.setup();

    renderScreen(<AccountPanel fakeSignIn />);

    await user.type(await screen.findByRole('textbox', { name: 'البريد الإلكتروني' }), 'mona@example.com');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByText('داخل باسم منى السيد')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));

    expect(await screen.findByRole('heading', { name: 'سجّل دخولك' })).toBeInTheDocument();
  });

  it('shows the account of a resident who is already signed in', async () => {
    browser.signedIn = true;
    renderScreen(<AccountPanel fakeSignIn={false} />);

    expect(await screen.findByText('داخل باسم منى السيد')).toBeInTheDocument();
  });

  it('shows the refusal of the API on the field', async () => {
    server.use(
      http.post('*/api/auth/fake', () =>
        HttpResponse.json(apiError('account_suspended', 'الحساب موقوف.'), { status: 403 }),
      ),
    );

    const user = userEvent.setup();

    renderScreen(<AccountPanel fakeSignIn />);

    await user.type(await screen.findByRole('textbox', { name: 'البريد الإلكتروني' }), 'mona@example.com');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('الحساب موقوف.');
    expect(screen.getByRole('textbox', { name: 'البريد الإلكتروني' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('offers a retry when the session cannot be read', async () => {
    server.use(
      http.get('*/api/auth/session', () =>
        HttpResponse.json(apiError('api_unreachable', 'مقدرناش نوصل.'), { status: 502 }),
      ),
    );

    renderScreen(<AccountPanel fakeSignIn={false} />);

    // A fault of the server is asked twice more before the screen gives up.
    expect(await screen.findByRole('alert', {}, { timeout: 8000 })).toHaveTextContent('مقدرناش نوصل.');
    expect(screen.getByRole('button', { name: 'حاول تاني' })).toBeInTheDocument();
  }, 10_000);
});
