import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';

import { queryKeys } from '@awez/api';

import { saveOfflineCache } from '@/lib/offline-cache';
import { sessionKey } from '@/lib/session';
import { account } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { closedRequest, feedRequest, myRequest, replyToMine } from '@/test/request-fixtures';
import { browser } from '@/test/server';

import { RequestScreen } from './request-page';

describe("a request's page", () => {
  beforeEach(() => {
    browser.signedIn = true;
  });

  it('shows its owner every reply, with the profile as a link and no number', async () => {
    renderScreen(<RequestScreen id={myRequest.id} />);

    expect(await screen.findByRole('heading', { name: 'الردود (1)' })).toBeInTheDocument();

    const reply = screen.getByText(replyToMine.body).closest('article') as HTMLElement;

    expect(within(reply).getByText('الأسطى محمود')).toBeInTheDocument();
    expect(within(reply).getByText('350 ج.م')).toBeInTheDocument();
    expect(within(reply).getByRole('link', { name: /شوف البروفايل/ })).toHaveAttribute(
      'href',
      `/services/${replyToMine.replier.provider.id}`,
    );
    expect(within(reply).getByText('موثّق')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\+20|wa\.me/);
    expect(screen.getByText('3 واحد')).toBeInTheDocument();
  });

  it('closes the request after asking, and then offers no close', async () => {
    const user = userEvent.setup();

    renderScreen(<RequestScreen id={myRequest.id} />);
    await user.click(await screen.findByRole('button', { name: 'اقفل الطلب' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'اقفله' }));

    expect(await screen.findByText('مقفول')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'اقفل الطلب' })).not.toBeInTheDocument();
  });

  it('lets a reader reply with a price, then edit the reply', async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<RequestScreen id={feedRequest.id} />);
    expect(await screen.findByText('منى إبراهيم')).toBeInTheDocument();
    expect(screen.getByText('المكان تقريبي (حوالي 100 متر)', { exact: false })).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'ردك' }), 'عندي غسالة توشيبا 7 كيلو بحالة ممتازة');
    await user.type(screen.getByRole('textbox', { name: 'سعرك (اختياري)' }), '3500');
    await user.click(screen.getByRole('button', { name: 'ابعت الرد' }));

    expect(await screen.findByRole('button', { name: 'عدّل ردك' })).toBeInTheDocument();
    expect(browser.world.requests.sent.at(-1)?.body).toEqual({
      body: 'عندي غسالة توشيبا 7 كيلو بحالة ممتازة',
      offered_price: '3500',
    });

    await user.click(screen.getByRole('button', { name: 'عدّل ردك' }));

    const box = screen.getByRole('textbox', { name: 'ردك' });

    await user.clear(box);
    await user.type(box, 'عندي غسالة توشيبا 7 كيلو، أقدر أوصلها');
    await user.click(screen.getByRole('button', { name: 'احفظ الرد' }));

    expect(await screen.findByText('عندي غسالة توشيبا 7 كيلو، أقدر أوصلها')).toBeInTheDocument();
    await waitFor(() =>
      expect(browser.world.requests.sent.at(-1)?.path).toBe(
        `/requests/${feedRequest.id}/replies/${browser.world.requests.others[0]?.my_reply?.id ?? ''}`,
      ),
    );
  });

  it("shows the API's contact filter under the reply", async () => {
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<RequestScreen id={feedRequest.id} />);
    await user.type(await screen.findByRole('textbox', { name: 'ردك' }), 'كلمني على 01012345678');
    await user.click(screen.getByRole('button', { name: 'ابعت الرد' }));

    expect(await screen.findByText('متكتبش رقم تليفون أو لينك في الرد.')).toBeInTheDocument();
  });

  it("answers someone else's closed request as not found, as the API does", async () => {
    renderScreen(<RequestScreen id={closedRequest.id} />);

    expect(await screen.findByText('الطلب ده مش موجود أو مش متاح ليك.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'ردك' })).not.toBeInTheDocument();
  });

  it('does not show the last kept copy of a request the API now answers as not found', async () => {
    const before = new QueryClient();

    before.setQueryData(sessionKey, { signed_in: true, user: account, needs_phone: false });
    before.setQueryData(queryKeys.request(closedRequest.id), { ...closedRequest, status: 'open' });
    saveOfflineCache(before, Date.now());

    renderScreen(<RequestScreen id={closedRequest.id} />);

    expect(await screen.findByText('الطلب ده مش موجود أو مش متاح ليك.')).toBeInTheDocument();
  });

  it('answers a request the account may not see as not found, with a way back', async () => {
    renderScreen(<RequestScreen id="01a21316-9a00-7000-8000-0000000000ff" />);

    expect(await screen.findByText('الطلب ده مش موجود أو مش متاح ليك.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'الطلبات' })).toHaveAttribute('href', '/requests');
  });
});
