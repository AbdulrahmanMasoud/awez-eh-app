import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PhotoSlot } from '@/lib/publish/photos';
import { confirmPhone } from '@/test/handlers';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { PhotoPicker } from './photo-picker';

let latest: PhotoSlot[] = [];

function Picker({ limit = 3 }: { limit?: number }): ReactNode {
  const [slots, setSlots] = useState<PhotoSlot[]>([]);

  latest = slots;

  return <PhotoPicker label="الصور" limit={limit} slots={slots} onChange={setSlots} />;
}

const photo = (name: string, type = 'image/jpeg') => new File(['pixels'], name, { type });
const fileInput = () => screen.getByLabelText('الصور', { selector: 'input' });

describe('the photo picker', () => {
  beforeEach(() => {
    browser.signedIn = true;
    confirmPhone(browser.world);
    // jsdom has no object URLs: the device's own copy shows while the photo uploads.
    URL.createObjectURL = vi.fn(() => 'blob:local-copy');
    URL.revokeObjectURL = vi.fn();
  });

  it('uploads each chosen photo ahead of the form, the first as the cover', async () => {
    const user = userEvent.setup();

    renderScreen(<Picker />);
    await user.upload(fileInput(), [photo('one.jpg'), photo('two.jpg')]);

    await waitFor(() => expect(latest.every((slot) => slot.state === 'ready' && slot.id !== undefined)).toBe(true));
    expect(latest).toHaveLength(2);
    expect(screen.getByText('الغلاف')).toBeInTheDocument();
    expect(screen.getByText('2 من 3')).toBeInTheDocument();
  });

  it('makes another photo the cover', async () => {
    const user = userEvent.setup();

    renderScreen(<Picker />);
    await user.upload(fileInput(), [photo('one.jpg'), photo('two.jpg')]);
    await waitFor(() => expect(latest.every((slot) => slot.state === 'ready')).toBe(true));

    const second = latest[1]?.key;

    await user.click(screen.getByRole('button', { name: 'خليها الغلاف (صورة 2)' }));

    expect(latest[0]?.key).toBe(second);
  });

  it('refuses a file that is not a photo before sending it', async () => {
    const user = userEvent.setup({ applyAccept: false });

    renderScreen(<Picker />);
    await user.upload(fileInput(), [photo('notes.pdf', 'application/pdf')]);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(latest).toHaveLength(0);
  });

  it("shows the API's reason when an upload fails, with a retry", async () => {
    browser.world.publish.uploadsFail = true;

    const user = userEvent.setup();

    renderScreen(<Picker />);
    await user.upload(fileInput(), [photo('one.jpg')]);

    expect(await screen.findByText('الصورة لازم تكون JPEG أو PNG أو WebP.')).toBeInTheDocument();

    browser.world.publish.uploadsFail = false;
    await user.click(screen.getByRole('button', { name: 'جرّب تاني' }));

    await waitFor(() => expect(latest[0]?.state).toBe('ready'));
  });

  it('takes a photo back', async () => {
    const user = userEvent.setup();

    renderScreen(<Picker />);
    await user.upload(fileInput(), [photo('one.jpg')]);
    await waitFor(() => expect(latest[0]?.state).toBe('ready'));
    await user.click(screen.getByRole('button', { name: 'شيل الصورة 1' }));

    expect(latest).toHaveLength(0);
  });

  it('stops at the limit the API gives', async () => {
    const user = userEvent.setup();

    renderScreen(<Picker limit={2} />);
    await user.upload(fileInput(), [photo('one.jpg'), photo('two.jpg'), photo('three.jpg')]);

    await waitFor(() => expect(latest).toHaveLength(2));
    expect(screen.queryByRole('button', { name: 'ضيف صور' })).not.toBeInTheDocument();
  });
});
