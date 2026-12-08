import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import { browser, server } from '@/test/server';

import { router } from '../../../vitest.setup';
import { SignInPanel } from './sign-in-panel';

/** Google Identity Services, stood in for: its button hands over whatever token the test set. */
const google = vi.hoisted(() => ({ credential: 'google-id-token', fails: false, loads: 0 }));

vi.mock('@/lib/google', () => ({
  loadGoogleIdentity: async () => {
    google.loads += 1;

    if (google.fails) {
      throw new Error('blocked');
    }

    let callback: (response: { credential?: string }) => void = () => undefined;

    return {
      initialize: (options: { callback: typeof callback }) => {
        callback = options.callback;
      },
      renderButton: (parent: HTMLElement) => {
        const button = document.createElement('button');

        button.textContent = 'Sign in with Google';
        button.onclick = () => callback({ credential: google.credential });
        parent.replaceChildren(button);
      },
      cancel: () => undefined,
    };
  },
}));

beforeEach(() => {
  google.credential = 'google-id-token';
  google.fails = false;
  google.loads = 0;
});

describe('the sign-in panel', () => {
  it('signs in with Google and goes back to where the resident was', async () => {
    browser.world.account.needs_phone = false;

    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="web-client" fakeSignIn={false} next="/add" />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/add'));
    expect(screen.getByRole('status')).toHaveTextContent('بندخّلك…');
  });

  it('shows a new account the onboarding first', async () => {
    google.credential = 'new-google-id-token';

    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="web-client" fakeSignIn={false} next={null} />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/welcome'));
  });

  it('offers the phone confirmation to an account without a number', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="web-client" fakeSignIn={false} next="/add" />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/me/phone?next=%2Fadd'));
  });

  it('shows the API’s refusal and lets the resident try again', async () => {
    google.credential = 'invalid-google-id-token';

    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="web-client" fakeSignIn={false} next={null} />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('تعذّر التحقق من تسجيل الدخول. حاول مرة أخرى.');
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('says so when Google’s script cannot load, and tries again', async () => {
    google.fails = true;

    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="web-client" fakeSignIn={false} next={null} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('مقدرناش نفتح تسجيل جوجل');

    google.fails = false;
    await user.click(screen.getByRole('button', { name: 'حاول تاني' }));

    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(google.loads).toBe(2);
  });

  it('never loads Google’s script without a client id', async () => {
    renderApp(<SignInPanel googleClientId="" fakeSignIn={false} next={null} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('تسجيل الدخول لسه مش متفعّل هنا.');
    expect(google.loads).toBe(0);
  });

  it('signs in through the local form where the server allows it', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="" fakeSignIn next={null} />);

    await user.type(await screen.findByRole('textbox', { name: 'البريد الإلكتروني' }), 'mona@example.com');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/me/phone'));
  });

  it('shows the local form’s refusal on its field', async () => {
    server.use(
      http.post('*/api/auth/fake', () =>
        HttpResponse.json(apiError('account_suspended', 'الحساب موقوف.'), { status: 403 }),
      ),
    );

    const user = userEvent.setup();

    renderApp(<SignInPanel googleClientId="" fakeSignIn next={null} />);

    await user.type(await screen.findByRole('textbox', { name: 'البريد الإلكتروني' }), 'mona@example.com');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('الحساب موقوف.');
    expect(screen.getByRole('textbox', { name: 'البريد الإلكتروني' })).toHaveAttribute('aria-invalid', 'true');
  });
});
