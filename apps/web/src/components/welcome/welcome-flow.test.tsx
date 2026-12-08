import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { districts } from '@/test/fixtures';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { router } from '../../../vitest.setup';
import { WelcomeFlow } from './welcome-flow';

describe('the onboarding', () => {
  it('walks the three slides, then asks where the resident lives and saves it', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<WelcomeFlow next="/add" />);

    expect(screen.getByRole('heading', { name: 'كل اللي محتاجه في مدينتك' })).toBeInTheDocument();
    expect(screen.getByText('الشاشة 1 من 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'التالي' }));
    expect(screen.getByRole('heading', { name: 'صنايعي في 30 دقيقة' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'التالي' }));
    expect(screen.getByRole('heading', { name: 'قول عاوز إيه' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'يلا نبدأ' }));
    expect(await screen.findByRole('group', { name: 'انت ساكن فين؟' })).toBeInTheDocument();

    const second = screen.getByRole('button', { name: 'الحي الثاني' });

    await user.click(second);
    expect(second).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'يلا نبدأ' }));

    // The account has no phone yet: the confirmation is next, keeping where the resident was going.
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/me/phone?next=%2Fadd'));
    expect(browser.world.account.district_id).toBe(districts[1]!.id);
  });

  it('can be skipped, and goes on to where the resident was going', async () => {
    browser.signedIn = true;
    confirmPhone(browser.world);

    const user = userEvent.setup();

    renderScreen(<WelcomeFlow next={null} />);
    await user.click(screen.getByRole('button', { name: 'تخطي' }));
    await user.click(await screen.findByRole('button', { name: 'يلا نبدأ' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('asks a guest to sign in instead of choosing a district nobody would keep', async () => {
    const user = userEvent.setup();

    renderScreen(<WelcomeFlow next={null} />);
    await user.click(screen.getByRole('button', { name: 'تخطي' }));

    expect(await screen.findByText('سجّل دخولك عشان نحفظ اختيارك.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تسجيل الدخول' })).toHaveAttribute('href', '/sign-in');
    expect(screen.queryByRole('group', { name: 'انت ساكن فين؟' })).not.toBeInTheDocument();
  });

  it('shows the districts in English when that is the language', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<WelcomeFlow next={null} />, 'en');
    await user.click(screen.getByRole('button', { name: 'Skip' }));

    expect(await screen.findByRole('button', { name: 'Second District' })).toBeInTheDocument();
  });
});
