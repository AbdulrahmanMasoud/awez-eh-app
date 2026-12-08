import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, phone } from '@/test/fixtures';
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

/** The ways in `app/config` turned on, as the sign-in page hands them over. */
const googleOnly = { methods: { google: true, phone: false }, phoneMethod: 'code' } as const;
const phoneOnly = { methods: { google: false, phone: true }, phoneMethod: 'code' } as const;
const both = { methods: { google: true, phone: true }, phoneMethod: 'code' } as const;

beforeEach(() => {
  google.credential = 'google-id-token';
  google.fails = false;
  google.loads = 0;
});

describe('the sign-in panel', () => {
  it('signs in with Google and goes back to where the resident was', async () => {
    browser.world.account.needs_phone = false;

    const user = userEvent.setup();

    renderApp(<SignInPanel {...googleOnly} googleClientId="web-client" fakeSignIn={false} next="/add" />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/add'));
    expect(screen.getByRole('status')).toHaveTextContent('بندخّلك…');
  });

  it('shows a new account the onboarding first', async () => {
    google.credential = 'new-google-id-token';

    const user = userEvent.setup();

    renderApp(<SignInPanel {...googleOnly} googleClientId="web-client" fakeSignIn={false} next={null} />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/welcome'));
  });

  it('offers the phone confirmation to an account without a number', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...googleOnly} googleClientId="web-client" fakeSignIn={false} next="/add" />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/me/phone?next=%2Fadd'));
  });

  it('shows the API’s refusal and lets the resident try again', async () => {
    google.credential = 'invalid-google-id-token';

    const user = userEvent.setup();

    renderApp(<SignInPanel {...googleOnly} googleClientId="web-client" fakeSignIn={false} next={null} />);

    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('تعذّر التحقق من تسجيل الدخول. حاول مرة أخرى.');
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('says so when Google’s script cannot load, and tries again', async () => {
    google.fails = true;

    const user = userEvent.setup();

    renderApp(<SignInPanel {...googleOnly} googleClientId="web-client" fakeSignIn={false} next={null} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('مقدرناش نفتح تسجيل جوجل');

    google.fails = false;
    await user.click(screen.getByRole('button', { name: 'حاول تاني' }));

    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(google.loads).toBe(2);
  });

  it('never loads Google’s script without a client id', async () => {
    renderApp(<SignInPanel {...googleOnly} googleClientId="" fakeSignIn={false} next={null} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('تسجيل الدخول لسه مش متفعّل هنا.');
    expect(google.loads).toBe(0);
  });

  it('signs in through the local form where the server allows it', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...googleOnly} googleClientId="" fakeSignIn next={null} />);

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

    renderApp(<SignInPanel {...googleOnly} googleClientId="" fakeSignIn next={null} />);

    await user.type(await screen.findByRole('textbox', { name: 'البريد الإلكتروني' }), 'mona@example.com');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('الحساب موقوف.');
    expect(screen.getByRole('textbox', { name: 'البريد الإلكتروني' })).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('signing in with a mobile number', () => {
  async function typeNumber(user: ReturnType<typeof userEvent.setup>, number = '01012345678'): Promise<void> {
    await user.type(await screen.findByRole('textbox', { name: 'رقم الموبايل' }), number);
  }

  it('shows only the phone form when Google is off, and never loads Google’s script', async () => {
    renderApp(<SignInPanel {...phoneOnly} googleClientId="web-client" fakeSignIn={false} next={null} />);

    expect(await screen.findByRole('heading', { name: 'ادخل برقم موبايلك' })).toBeInTheDocument();
    expect(screen.getByText('اكتب رقمك، وبعدها كود الدخول.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument();
    expect(screen.queryByText('أو')).not.toBeInTheDocument();
    expect(google.loads).toBe(0);
  });

  it('offers both, the number first, when both are on', async () => {
    renderApp(<SignInPanel {...both} googleClientId="web-client" fakeSignIn={false} next={null} />);

    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'رقم الموبايل' })).toBeInTheDocument();
    expect(screen.getByText('أو')).toBeInTheDocument();
  });

  it('says sign-in is not on when the API turned every way off', async () => {
    renderApp(
      <SignInPanel
        methods={{ google: false, phone: false }}
        phoneMethod="code"
        googleClientId="web-client"
        fakeSignIn={false}
        next={null}
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('تسجيل الدخول لسه مش متفعّل هنا.');
    expect(google.loads).toBe(0);
  });

  it('signs in with the number and the code, and goes back to where the resident was', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} googleClientId="" fakeSignIn={false} next="/add" />);

    await typeNumber(user);
    await user.click(screen.getByRole('button', { name: 'ابعت الكود' }));

    expect(await screen.findByRole('heading', { name: 'اكتب الكود' })).toBeInTheDocument();
    expect(screen.getByText(/اكتب كود الدخول \(6 أرقام\) للرقم/)).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'كود التأكيد' }), phone.code);
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/add'));
    expect(browser.signedIn).toBe(true);
    expect(browser.world.account.phone).toBe(phone.confirmed);
  });

  it('checks the number and the code before asking the API', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} googleClientId="" fakeSignIn={false} next={null} />);

    await typeNumber(user, '123');
    await user.click(screen.getByRole('button', { name: 'ابعت الكود' }));

    expect(await screen.findByRole('textbox', { name: 'رقم الموبايل' })).toHaveAttribute('aria-invalid', 'true');
    expect(browser.world.signInPhone).toBeNull();
  });

  it('shows a wrong code with the tries left, then lets the resident try again', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} googleClientId="" fakeSignIn={false} next={null} />);

    await typeNumber(user);
    await user.click(screen.getByRole('button', { name: 'ابعت الكود' }));
    await user.type(await screen.findByRole('textbox', { name: 'كود التأكيد' }), '111111');
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('كود التأكيد غير صحيح. فاضل 4 محاولات');
    expect(router.replace).not.toHaveBeenCalled();

    await user.clear(screen.getByRole('textbox', { name: 'كود التأكيد' }));
    await user.type(screen.getByRole('textbox', { name: 'كود التأكيد' }), phone.code);
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/me'));
  });

  it('shows the API’s refusal of a number it does not let in, and keeps the form', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} googleClientId="" fakeSignIn={false} next={null} />);

    await typeNumber(user, phone.notAllowed);
    await user.click(screen.getByRole('button', { name: 'ابعت الكود' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('هذا الرقم غير مسموح له بالدخول الآن.');
    expect(screen.getByRole('textbox', { name: 'رقم الموبايل' })).toHaveValue(phone.notAllowed);
    expect(screen.queryByRole('heading', { name: 'اكتب الكود' })).not.toBeInTheDocument();
  });

  it('goes back to the number from the code', async () => {
    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} googleClientId="" fakeSignIn={false} next={null} />);

    await typeNumber(user);
    await user.click(screen.getByRole('button', { name: 'ابعت الكود' }));
    await user.click(await screen.findByRole('button', { name: 'غيّر الرقم' }));

    expect(await screen.findByRole('textbox', { name: 'رقم الموبايل' })).toBeInTheDocument();
  });

  it('opens the WhatsApp link and signs in once the message arrives', async () => {
    browser.world.phoneMethod = 'whatsapp';

    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} phoneMethod="whatsapp" googleClientId="" fakeSignIn={false} next="/add" />);

    expect(await screen.findByText('هتبعت لنا رسالة جاهزة على واتساب وندخّلك على طول.')).toBeInTheDocument();
    await typeNumber(user);
    await user.click(screen.getByRole('button', { name: 'كمّل على واتساب' }));

    const link = await screen.findByRole('link', { name: 'افتح واتساب' });

    expect(link).toHaveAttribute('href', 'https://wa.me/201000000001?text=483920');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('status')).toHaveTextContent('مستنيين رسالتك…');
    expect(router.replace).not.toHaveBeenCalled();

    // The resident sent the message: the next ask for the challenge answers the session.
    browser.world.signInAnswered = true;

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/add'), { timeout: 6000 });
  }, 10000);

  it('stops waiting when the WhatsApp sign-in expires', async () => {
    browser.world.phoneMethod = 'whatsapp';
    browser.world.confirmationSeconds = 1;

    const user = userEvent.setup();

    renderApp(<SignInPanel {...phoneOnly} phoneMethod="whatsapp" googleClientId="" fakeSignIn={false} next={null} />);

    await typeNumber(user);
    await user.click(screen.getByRole('button', { name: 'كمّل على واتساب' }));
    await screen.findByRole('link', { name: 'افتح واتساب' });

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('الوقت خلص. ابدأ من الأول.'), {
      timeout: 3000,
    });

    await user.click(screen.getByRole('button', { name: 'ابدأ من الأول' }));

    expect(await screen.findByRole('textbox', { name: 'رقم الموبايل' })).toBeInTheDocument();
  });
});
