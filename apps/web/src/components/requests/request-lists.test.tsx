import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { renderScreen } from '@/test/render';
import { closedRequest, feedRequest, matchedRequest, myRequest } from '@/test/request-fixtures';
import { browser } from '@/test/server';

import { RequestList, RequestTabs } from './request-lists';

describe('the lists of requests', () => {
  beforeEach(() => {
    browser.signedIn = true;
  });

  it('gives each tab its own address and marks the current one', () => {
    renderScreen(<RequestTabs current="mine" />);

    expect(screen.getByRole('link', { name: 'طلباتي' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'الناس عاوزة إيه' })).toHaveAttribute('href', '/requests?tab=open');
    expect(screen.getByRole('link', { name: 'ليك' })).toHaveAttribute('href', '/requests?tab=for-me');
    expect(screen.getByRole('link', { name: 'رديت عليها' })).toHaveAttribute('href', '/requests?tab=replied');
  });

  it("shows the feed's open requests with the demo's button, and no closed one", async () => {
    renderScreen(<RequestList kind="open" />);

    const card = (await screen.findByText(feedRequest.body)).closest('a');

    expect(card).toHaveAttribute('href', `/requests/${feedRequest.id}`);
    expect(within(card as HTMLElement).getByText('قدّم عرضك')).toBeInTheDocument();
    expect(within(card as HTMLElement).getByText('4,000 ج.م')).toBeInTheDocument();
    expect(screen.queryByText(closedRequest.body)).not.toBeInTheDocument();
  });

  it("says the API's hint when the words are too short", async () => {
    renderScreen(<RequestList kind="open" filters={{ q: 'غس' }} />);

    expect(await screen.findByText('اكتب كلمة من 3 حروف على الأقل.')).toBeInTheDocument();
  });

  it("shows the account's own requests with their status, replies and views", async () => {
    renderScreen(<RequestList kind="mine" />);

    const card = (await screen.findByText(myRequest.body)).closest('a') as HTMLElement;

    expect(within(card).getByText('مفتوح')).toBeInTheDocument();
    expect(within(card).getByText(/رد واحد/)).toBeInTheDocument();
    expect(within(card).getByText(/شافوه 3 واحد/)).toBeInTheDocument();
    expect(within(card).getByText('شوف الردود')).toBeInTheDocument();
  });

  it('shows a closed request the account replied to with its status and the reply, not as a link', async () => {
    renderScreen(<RequestList kind="replied" />);

    const card = (await screen.findByText(closedRequest.body)).closest('article') as HTMLElement;

    expect(card.closest('a')).toBeNull();
    expect(within(card).getByText('مقفول')).toBeInTheDocument();
    expect(within(card).getByText(closedRequest.my_reply.body)).toBeInTheDocument();
    expect(within(card).queryByText('شوف ردك')).not.toBeInTheDocument();
  });

  it('marks a request matched to the account as new', async () => {
    renderScreen(<RequestList kind="for-me" />);

    const card = (await screen.findByText(matchedRequest.body)).closest('a') as HTMLElement;

    expect(within(card).getByText('جديد')).toBeInTheDocument();
    expect(within(card).getByText('صنايعية · سباك')).toBeInTheDocument();
  });

  it('says an empty tab in the demo words, with one next step', async () => {
    browser.world.requests.mine = [];
    renderScreen(<RequestList kind="mine" />);

    expect(
      await screen.findByText('لسه مكتبتش أي طلب. اكتب اللي محتاجه والناس المناسبة هترد عليك.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'اكتب طلبك' })).toHaveAttribute('href', '/requests/new');
  });

  it('shows the API failure with a retry', async () => {
    browser.world.requests.listsFail = true;

    const user = userEvent.setup();

    renderScreen(<RequestList kind="mine" />);

    // A server fault is asked twice more before the error shows.
    const retry = await screen.findByRole('button', { name: 'حاول تاني' }, { timeout: 6000 });

    browser.world.requests.listsFail = false;
    await user.click(retry);
    expect(await screen.findByText(myRequest.body)).toBeInTheDocument();
  }, 10000);
});
