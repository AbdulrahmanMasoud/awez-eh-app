import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { appConfig, errors } from '@/test/fixtures';
import { renderApp } from '@/test/render';

import { router } from '../../../vitest.setup';
import { BellLink } from './bell';
import { CityName } from './city-pill';
import { Hero } from './hero';
import { HomeContent, HomeSkeleton } from './home-sections';

const morning = new Date('2026-12-08T06:00:00Z'); // 08:00 in Cairo
const evening = new Date('2026-12-08T16:00:00Z'); // 18:00 in Cairo

describe('the home header', () => {
  it('follows the demo: the name, the greeting, search and "write your request"', () => {
    renderApp(
      <Hero
        locale="ar"
        now={morning}
        city={<CityName locale="ar" name="مدينة السادات" />}
        bell={<BellLink locale="ar" />}
      />,
    );

    const header = screen.getByRole('banner');

    expect(within(header).getByText('عاوز إيه')).toBeInTheDocument();
    expect(within(header).getByText('صباح الخير')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'عاوز إيه النهارده؟' })).toBeInTheDocument();
    expect(within(header).getByRole('searchbox', { name: 'بحث' })).toHaveAttribute('name', 'q');
    expect(within(header).getByRole('link', { name: /ملقتش اللي بتدور عليه؟.*اكتب طلبك/ })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'الإشعارات' })).toHaveAttribute('href', '/notifications');
    expect(within(header).getByLabelText('المدينة: مدينة السادات')).toBeInTheDocument();
  });

  it('greets by the hour in Cairo, not by the server clock', () => {
    renderApp(<Hero locale="ar" now={evening} city={null} bell={null} />);

    expect(screen.getByText('مساء الخير')).toBeInTheDocument();
  });

  it('is in English when English is chosen, and names the city before the API answers', () => {
    renderApp(<Hero locale="en" now={morning} city={<CityName locale="en" />} bell={null} />, 'en');

    expect(screen.getByText('Good morning')).toBeInTheDocument();
    expect(screen.getByLabelText('City: Sadat City')).toBeInTheDocument();
  });
});

describe('the home bell', () => {
  it('says how many are new, and shows "9+" past nine', () => {
    const { rerender } = renderApp(<BellLink locale="ar" unread={2} />);

    expect(screen.getByRole('link', { name: /^الإشعارات\s*2\s*جديد$/ })).toHaveTextContent('2');

    rerender(<BellLink locale="ar" unread={14} />);
    expect(screen.getByRole('link', { name: /^الإشعارات\s*9\+\s*جديد$/ })).toHaveTextContent('9+');
  });

  it('has no count when nothing is new', () => {
    renderApp(<BellLink locale="en" />, 'en');

    expect(screen.getByRole('link', { name: 'Notifications' })).not.toHaveTextContent(/\d/);
  });
});

describe('the home sections', () => {
  it('has a skeleton that says it is loading, to a screen reader too', () => {
    renderApp(<HomeSkeleton locale="ar" />);

    expect(screen.getByText('جاري التحميل…').closest('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows the shortcuts, the urgent card and the four areas once the API answered', () => {
    renderApp(<HomeContent locale="ar" home={{ ok: true, config: appConfig }} />);

    const shortcuts = screen.getByRole('navigation', { name: 'اختصارات' });

    expect(within(shortcuts).getByRole('link', { name: 'شقة إيجار' })).toHaveAttribute(
      'href',
      '/real-estate?purpose=rent',
    );
    expect(screen.getByRole('heading', { name: 'طوارئ؟ صنايعي في 30 دقيقة' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'اطلب دلوقتي' })).toHaveAttribute('href', '/urgent');

    const areas = screen.getByRole('region', { name: 'الأقسام' });

    expect(
      within(areas)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/categories', '/real-estate', '/services', '/places', '/used']);
  });

  it('shows the message the API gave, and asks the server again on retry', async () => {
    renderApp(
      <HomeContent locale="ar" home={{ ok: false, message: errors.serverError.message, unreachable: false }} />,
    );

    const alert = screen.getByRole('alert');

    expect(within(alert).getByText(errors.serverError.message)).toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'حاول تاني' }));

    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('says so in its own words when nothing answered', () => {
    renderApp(<HomeContent locale="ar" home={{ ok: false, message: '', unreachable: true }} />);

    expect(screen.getByRole('alert')).toHaveTextContent('افتح النت وجرّب تاني');
  });
});
