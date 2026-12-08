import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { errors } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

import { Hero } from './hero';
import { HomeSections } from './home-sections';

const morning = new Date('2026-12-08T06:00:00Z'); // 08:00 in Cairo
const evening = new Date('2026-12-08T16:00:00Z'); // 18:00 in Cairo

describe('the home header', () => {
  it('follows the demo: the name, the greeting, search and "write your request"', async () => {
    renderApp(<Hero locale="ar" now={morning} />);

    const header = screen.getByRole('banner');

    expect(within(header).getByText('عاوز إيه')).toBeInTheDocument();
    expect(within(header).getByText('صباح الخير')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'عاوز إيه النهارده؟' })).toBeInTheDocument();
    expect(within(header).getByRole('searchbox', { name: 'بحث' })).toHaveAttribute('name', 'q');
    expect(within(header).getByRole('link', { name: /ملقتش اللي بتدور عليه؟.*اكتب طلبك/ })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'الإشعارات' })).toBeInTheDocument();
  });

  it('greets by the hour in Cairo, not by the server clock', () => {
    renderApp(<Hero locale="ar" now={evening} />);

    expect(screen.getByText('مساء الخير')).toBeInTheDocument();
  });

  it('shows the city the API serves, in the language of the page', async () => {
    renderApp(<Hero locale="en" now={morning} />, 'en');

    expect(await screen.findByLabelText('City: Sadat City')).toBeInTheDocument();
    expect(screen.getByText('Good morning')).toBeInTheDocument();
  });
});

describe('the home sections', () => {
  it('shows a skeleton while the configuration loads, then the content', async () => {
    renderApp(<HomeSections />);

    expect(screen.getByText('جاري التحميل…').closest('[aria-busy="true"]')).not.toBeNull();
    expect(await screen.findByRole('heading', { name: 'الأقسام جاية في الطريق' })).toBeInTheDocument();
    expect(screen.queryByText('جاري التحميل…')).not.toBeInTheDocument();
  });

  it('shows the message the API gave, and loads again on retry', async () => {
    server.use(
      http.get('*/api/proxy/v1/app/config', () => HttpResponse.json(errors.serverError, { status: 500 }), {
        once: true,
      }),
    );

    renderApp(<HomeSections />);

    const alert = await screen.findByRole('alert');

    expect(within(alert).getByText(errors.serverError.message)).toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'حاول تاني' }));

    expect(await screen.findByRole('heading', { name: 'الأقسام جاية في الطريق' })).toBeInTheDocument();
  });

  it('says so in its own words when nothing answered', async () => {
    server.use(http.get('*/api/proxy/v1/app/config', () => HttpResponse.error()));

    renderApp(<HomeSections />);

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('افتح النت وجرّب تاني'));
  });
});
