import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderApp } from '@/test/render';
import { server } from '@/test/server';

import { navigation, router } from '../../vitest.setup';
import { BottomNav } from './bottom-nav';
import { LanguageSwitch } from './language-switch';
import { OfflineBanner } from './offline-banner';

describe('the bottom navigation', () => {
  it('has the five places of the demo, in its order', () => {
    renderApp(<BottomNav />);

    const links = within(screen.getByRole('navigation', { name: 'التنقل الرئيسي' })).getAllByRole('link');

    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['الرئيسية', '/'],
      ['الأقسام', '/categories'],
      ['أضف', '/add'],
      ['الطلبات', '/requests'],
      ['حسابي', '/me'],
    ]);
  });

  it('marks the place the resident is in, and its inner pages', () => {
    navigation.pathname = '/me/settings';
    renderApp(<BottomNav />);

    expect(screen.getByRole('link', { name: 'حسابي' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'الرئيسية' })).not.toHaveAttribute('aria-current');
  });

  it.each(['/sign-in', '/welcome'])('stays out of the way on %s', (pathname) => {
    navigation.pathname = pathname;
    renderApp(<BottomNav />);

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('is in English when English is chosen', () => {
    renderApp(<BottomNav />, 'en');

    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Requests' })).toBeInTheDocument();
  });
});

describe('the offline banner', () => {
  afterEach(() => vi.restoreAllMocks());

  function connection(online: boolean): void {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
    act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
  }

  it('appears when the connection drops and leaves when it is back', () => {
    renderApp(<OfflineBanner />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    connection(false);
    expect(screen.getByRole('status')).toHaveTextContent('مفيش اتصال بالإنترنت');

    connection(true);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});

describe('the language switch', () => {
  it('shows the language in use and asks the server to draw the page in the other', async () => {
    renderApp(<LanguageSwitch />);

    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
  });

  it('says so when the choice could not be saved', async () => {
    server.use(http.post('*/api/locale', () => HttpResponse.error()));
    renderApp(<LanguageSwitch />);

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
