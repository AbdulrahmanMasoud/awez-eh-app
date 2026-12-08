import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { phone } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { PhoneFlow } from './phone-flow';

async function start(user: ReturnType<typeof userEvent.setup>, number = '٠١٠١٢٣٤٥٦٧٨'): Promise<void> {
  await user.type(await screen.findByRole('textbox', { name: 'رقم الموبايل' }), number);
  await user.click(screen.getByRole('button', { name: /ابعت الكود|كمّل على واتساب/ }));
}

describe('confirming a phone with a typed code', () => {
  it('checks the number before asking the API', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user, '0482601234');

    expect(await screen.findByRole('alert')).toHaveTextContent('اكتب رقم موبايل مصري صحيح');
    expect(browser.world.pendingPhone).toBeNull();
  });

  it('sends the number the way the API reads it, then confirms with the code', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/add" />);
    await start(user);

    expect(await screen.findByRole('heading', { name: 'اكتب الكود' })).toBeInTheDocument();
    expect(browser.world.pendingPhone).toBe('01012345678');
    expect(screen.getByText('010 1234 5678')).toHaveAttribute('dir', 'ltr');

    await user.type(screen.getByRole('textbox', { name: 'كود التأكيد' }), phone.code);
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    expect(await screen.findByRole('heading', { name: 'رقمك اتأكد' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'كمّل' })).toHaveAttribute('href', '/add');
  });

  it('shows the API’s message with the tries left on a wrong code', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user);

    await user.type(await screen.findByRole('textbox', { name: 'كود التأكيد' }), '111111');
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('كود التأكيد غير صحيح. فاضل 4 محاولات');
  });

  it('wants every digit before asking the API', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user);

    await user.type(await screen.findByRole('textbox', { name: 'كود التأكيد' }), '4839');
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('اكتب أرقام الكود كلها.');
    expect(browser.world.attemptsLeft).toBe(5);
  });

  it('offers a new code when this one expired', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user);

    await user.type(await screen.findByRole('textbox', { name: 'كود التأكيد' }), phone.expiredCode);
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('انتهت صلاحية كود التأكيد. اطلب كودًا جديدًا.');
    expect(screen.queryByRole('button', { name: 'تأكيد' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'اطلب كود جديد' }));

    expect(await screen.findByRole('textbox', { name: 'رقم الموبايل' })).toBeInTheDocument();
  });

  it('shows the API’s refusal of a number another account holds', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user, phone.taken);

    expect(await screen.findByRole('alert')).toHaveTextContent('هذا الرقم مؤكَّد على حساب آخر.');
  });

  it('can be left for later', async () => {
    browser.signedIn = true;
    renderScreen(<PhoneFlow onward="/add" />);

    expect(await screen.findByRole('link', { name: 'بعدين' })).toHaveAttribute('href', '/add');
  });

  it('says the number is confirmed when it already is', async () => {
    browser.signedIn = true;
    confirmPhone(browser.world);
    renderScreen(<PhoneFlow onward="/me" />);

    expect(await screen.findByRole('heading', { name: 'رقمك اتأكد' })).toBeInTheDocument();
    expect(screen.getByText('010 1234 5678')).toBeInTheDocument();
  });
});

describe('confirming a phone on WhatsApp', () => {
  it('opens the API’s link and waits for the message to arrive', async () => {
    browser.signedIn = true;
    browser.world.phoneMethod = 'whatsapp';

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user);

    const link = await screen.findByRole('link', { name: 'افتح واتساب' });

    expect(link).toHaveAttribute('href', 'https://wa.me/201000000001?text=483920');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('status')).toHaveTextContent('مستنيين رسالتك…');

    // The resident sent the message: the API confirms, and the next look at `me` shows it.
    confirmPhone(browser.world);

    expect(await screen.findByRole('heading', { name: 'رقمك اتأكد' }, { timeout: 6000 })).toBeInTheDocument();
  }, 10000);

  it('stops waiting when the confirmation expires', async () => {
    browser.signedIn = true;
    browser.world.phoneMethod = 'whatsapp';
    browser.world.confirmationSeconds = 1;

    const user = userEvent.setup();

    renderScreen(<PhoneFlow onward="/me" />);
    await start(user);
    await screen.findByRole('link', { name: 'افتح واتساب' });

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('الوقت خلص. ابدأ من الأول.'), {
      timeout: 3000,
    });
    expect(screen.queryByRole('link', { name: 'افتح واتساب' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ابدأ من الأول' }));

    expect(await screen.findByRole('textbox', { name: 'رقم الموبايل' })).toBeInTheDocument();
  });
});
