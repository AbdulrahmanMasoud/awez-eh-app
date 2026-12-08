import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderApp } from '@/test/render';

import { InstallCard } from './install-card';

/** The event Chrome fires when the site can be installed. */
function offerInstall(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  });

  act(() => {
    window.dispatchEvent(event);
  });

  return event;
}

describe('the install card', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows nothing until the browser offers to install', () => {
    renderApp(<InstallCard />);

    expect(screen.queryByText('ثبّت التطبيق')).not.toBeInTheDocument();
  });

  it('opens the browser’s own install question, and goes away after it', async () => {
    const user = userEvent.setup();

    renderApp(<InstallCard />);
    const event = offerInstall();

    expect(event.defaultPrevented).toBe(true);
    await user.click(screen.getByRole('button', { name: 'ثبّت' }));

    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByText('ثبّت التطبيق')).not.toBeInTheDocument();
  });

  it('tells an iPhone how, since Safari has no install button', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    );
    renderApp(<InstallCard />);

    expect(screen.getByText(/اضغط زرار المشاركة/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ثبّت' })).not.toBeInTheDocument();
  });

  it('is not shown inside the installed app', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(display-mode: standalone)', media: query }));
    renderApp(<InstallCard />);
    offerInstall();

    expect(screen.queryByText('ثبّت التطبيق')).not.toBeInTheDocument();
  });
});
