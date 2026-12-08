import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { districts, pixel } from '@/test/fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { ProfileScreen } from './profile-form';

const photo = (type = 'image/png', size = 12) => new File([new Uint8Array(size)], 'me.png', { type });

describe('the profile screen', () => {
  it('saves the name and the district', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<ProfileScreen />);

    const name = await screen.findByRole('textbox', { name: 'الاسم' });

    expect(name).toHaveValue('منى السيد');

    await user.clear(name);
    await user.type(name, '  منى أحمد ');
    await user.click(screen.getByRole('button', { name: 'المنطقة السابعة' }));
    await user.click(screen.getByRole('button', { name: 'احفظ' }));

    expect(await screen.findByRole('status')).toHaveTextContent('اتحفظ');
    expect(browser.world.account).toMatchObject({ name: 'منى أحمد', district_id: districts[2]!.id });
  });

  it('asks for a name before asking the API', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<ProfileScreen />);

    await user.clear(await screen.findByRole('textbox', { name: 'الاسم' }));
    await user.click(screen.getByRole('button', { name: 'احفظ' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('اكتب اسمك.');
    expect(browser.world.account.name).toBe('منى السيد');
  });

  it('puts the API’s error on its field', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<ProfileScreen />);

    const name = await screen.findByRole('textbox', { name: 'الاسم' });

    await user.clear(name);
    await user.type(name, 'ممنوع');
    await user.click(screen.getByRole('button', { name: 'احفظ' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('الاسم ده مش مسموح.');
    expect(name).toHaveAttribute('aria-invalid', 'true');
  });

  it('uploads a picture, then removes it', async () => {
    browser.signedIn = true;

    const user = userEvent.setup();

    renderScreen(<ProfileScreen />);
    await user.upload(await screen.findByLabelText('غيّر الصورة', { selector: 'input' }), photo());

    await waitFor(() => expect(browser.world.account.avatar_url).toBe(pixel));
    expect(await screen.findByRole('img', { name: 'صورة منى السيد' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'شيل الصورة' }));

    await waitFor(() => expect(browser.world.account.avatar_url).toBeNull());
    await waitFor(() => expect(screen.queryByRole('img')).not.toBeInTheDocument());
  });

  it('refuses a file the API would refuse, without sending it', async () => {
    browser.signedIn = true;

    const user = userEvent.setup({ applyAccept: false });

    renderScreen(<ProfileScreen />);
    await user.upload(await screen.findByLabelText('غيّر الصورة', { selector: 'input' }), photo('image/gif'));

    expect(await screen.findByRole('alert')).toHaveTextContent('الصورة لازم تكون JPEG أو PNG أو WebP.');
    expect(browser.world.account.avatar_url).toBeNull();
  });
});
