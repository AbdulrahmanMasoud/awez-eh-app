import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { servicesOptions } from '@/test/browse-fixtures';
import { districts } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { router } from '../../../vitest.setup';
import { NewRequest } from './request-form';

type User = ReturnType<typeof userEvent.setup>;

const text = 'محتاج سباك ضروري النهاردة، فيه تسريب في الحمام.';

async function fillCraftsman(user: User, body = text): Promise<void> {
  await user.click(await screen.findByRole('button', { name: 'صنايعية' }));
  await user.click(await screen.findByRole('button', { name: servicesOptions.trades[0]?.name_ar ?? '' }));
  await user.type(screen.getByRole('textbox', { name: 'طلبك بالتفصيل' }), body);
  await user.type(screen.getByRole('textbox', { name: 'الميزانية (اختياري)' }), '٥٠٠');
  await user.click(screen.getByRole('button', { name: districts[1]?.name_ar ?? '' }));
}

describe('writing a request', () => {
  beforeEach(() => {
    localStorage.clear();
    browser.signedIn = true;
  });

  it('asks an account without a confirmed phone to confirm it first', async () => {
    renderScreen(<NewRequest />);

    expect(await screen.findByRole('heading', { name: 'أكّد رقمك الأول' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'طلبك بالتفصيل' })).not.toBeInTheDocument();
  });

  it('says what is missing before anything is sent', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<NewRequest />);
    await user.click(await screen.findByRole('button', { name: 'انشر طلبي' }));

    expect(await screen.findByText('اختار واحدة.')).toBeInTheDocument();
    expect(screen.getByText('اكتب طلبك من 10 لـ 1000 حرف.')).toBeInTheDocument();
    expect(screen.getByText('اختار المنطقة.')).toBeInTheDocument();
    expect(browser.world.requests.sent).toHaveLength(0);
  });

  it('asks for the trade of a craftsman request only', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<NewRequest />);
    await user.click(await screen.findByRole('button', { name: 'صنايعية' }));
    expect(screen.getByRole('group', { name: 'الصنعة' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'مستعمل' }));
    expect(screen.queryByRole('group', { name: 'الصنعة' })).not.toBeInTheDocument();
  });

  it('sends a craftsman request the way the API reads it, then opens its page', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<NewRequest />);
    await fillCraftsman(user);
    await user.click(screen.getByRole('button', { name: 'انشر طلبي' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/requests\/01a21316-/)));
    expect(browser.world.requests.sent.at(-1)?.body).toEqual({
      area: 'services',
      trade_id: servicesOptions.trades[0]?.id,
      body: text,
      budget: '500',
      district_id: districts[1]?.id,
      photos: [],
    });
    expect(localStorage.length).toBe(0);
  });

  it("shows the API's contact filter under the text", async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<NewRequest />);
    await fillCraftsman(user, 'كلمني على 01012345678 ضروري');
    await user.click(screen.getByRole('button', { name: 'انشر طلبي' }));

    expect(
      await screen.findByText('متكتبش رقم تليفون أو لينك: التواصل بيكون من خلال الردود.', {
        selector: '[role="alert"], p',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'طلبك بالتفصيل' })).toHaveAttribute('aria-invalid', 'true');
  });

  it("says the API's limit, with the way to the account's requests", async () => {
    confirmPhone(browser.world);
    browser.world.requests.limit = 'too_many_open_requests';

    const user = userEvent.setup();

    renderScreen(<NewRequest />);
    await fillCraftsman(user);
    await user.click(screen.getByRole('button', { name: 'انشر طلبي' }));

    expect(await screen.findByText('عندك أقصى عدد طلبات مفتوحة. اقفل طلب قديم الأول.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'طلباتي' })).toHaveAttribute('href', '/requests?tab=mine');
  });

  it('keeps what was typed on the device until it is sent', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();
    const first = renderScreen(<NewRequest />);

    await user.click(await screen.findByRole('button', { name: 'مستعمل' }));
    await user.type(screen.getByRole('textbox', { name: 'طلبك بالتفصيل' }), 'عاوز غسالة مستعملة');
    await waitFor(() => expect(localStorage.length).toBe(1), { timeout: 2000 });
    first.unmount();

    renderScreen(<NewRequest />);

    expect(await screen.findByText('رجّعنالك اللي كنت كاتبه.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'طلبك بالتفصيل' })).toHaveValue('عاوز غسالة مستعملة');
  });
});
