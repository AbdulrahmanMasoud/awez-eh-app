import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { craftsman, doneVisit, incomingVisit, myViewing, myVisit } from '@/test/booking-fixtures';
import { asker } from '@/test/request-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { BookingScreen } from './booking-page';

describe("a booking's page", () => {
  beforeEach(() => {
    browser.signedIn = true;
  });

  it('shows the resident where the visit stands, the craftsman, the address and every step', async () => {
    renderScreen(<BookingScreen id={myVisit.id} />);

    expect(await screen.findByText('الحجز اتأكد. هنفكّرك قبل الميعاد.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: myVisit.subject.title })).toHaveAttribute(
      'href',
      `/services/${myVisit.subject.id}`,
    );
    expect(screen.getByText(craftsman.name)).toBeInTheDocument();
    expect(screen.getByText('عمارة 12، الدور التالت، شقة 5')).toBeInTheDocument();
    expect(screen.getByText('350 ج.م')).toBeInTheDocument();

    const steps = within(screen.getByRole('list'));

    expect(steps.getByText('الحجز اتبعت')).toBeInTheDocument();
    expect(steps.getByText('اتأكد')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'غيّر الميعاد' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أكّد الحجز' })).not.toBeInTheDocument();
  });

  it('names the platform as the other side of a brokered viewing, never an owner', async () => {
    renderScreen(<BookingScreen id={myViewing.id} />);

    expect(await screen.findByRole('heading', { name: 'الطرف التاني' })).toBeInTheDocument();
    expect(screen.getByText('عاوز إيه', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: myViewing.subject.title })).toHaveAttribute(
      'href',
      `/real-estate/${myViewing.subject.id}`,
    );
    expect(document.body.textContent).not.toMatch(/\+20|01\d{9}|wa\.me/);
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it('cancels after asking, with the reason sent to the other side', async () => {
    const user = userEvent.setup();

    renderScreen(<BookingScreen id={myVisit.id} />);
    await user.click(await screen.findByRole('button', { name: 'ألغي الحجز' }));

    const dialog = within(screen.getByRole('dialog', { name: 'تلغي الحجز؟' }));

    await user.type(dialog.getByRole('textbox', { name: 'السبب (اختياري)' }), 'سافرت');
    await user.click(dialog.getByRole('button', { name: 'ألغي' }));

    expect(await screen.findByText('صاحب الحجز لغاه.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ألغي الحجز' })).not.toBeInTheDocument();
    expect(screen.getByText('السبب: سافرت')).toBeInTheDocument();
    expect(browser.world.bookings.sent.at(-1)).toEqual({
      path: `/bookings/${myVisit.id}/cancel`,
      body: { note: 'سافرت' },
    });
  });

  it('moves the visit to another time with a reason, and asks for one', async () => {
    const user = userEvent.setup();

    renderScreen(<BookingScreen id={myVisit.id} />);
    await user.click(await screen.findByRole('button', { name: 'غيّر الميعاد' }));

    const sheet = within(screen.getByRole('dialog', { name: 'غيّر الميعاد' }));
    const [day, hour] = sheet.getAllByRole('combobox');

    await user.selectOptions(day as HTMLElement, (day as HTMLSelectElement).options[1]?.value ?? '');
    await user.selectOptions(hour as HTMLElement, '12');
    await user.type(sheet.getByRole('textbox', { name: 'السبب' }), 'لا');
    await user.click(sheet.getByRole('button', { name: 'غيّر الميعاد' }));

    expect(await sheet.findByText('اكتب السبب من 3 لـ 500 حرف.')).toBeInTheDocument();

    await user.type(sheet.getByRole('textbox', { name: 'السبب' }), ' أقدر');
    await user.click(sheet.getByRole('button', { name: 'غيّر الميعاد' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText(/الميعاد اتغيّر من/)).toBeInTheDocument();
    expect(browser.world.bookings.sent.at(-1)?.body).toEqual({
      scheduled_at: expect.stringMatching(/T10:00:00Z$/) as unknown,
      reason: 'لا أقدر',
    });
  });

  it('lets the craftsman confirm a visit asked of them, the address still hidden until then', async () => {
    const user = userEvent.setup();

    renderScreen(<BookingScreen id={incomingVisit.id} />);

    expect(await screen.findByText(asker.name)).toBeInTheDocument();
    expect(screen.getByText('العنوان هيظهر لك أول ما تأكد الحجز.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'أكّد الحجز' }));

    expect(await screen.findByRole('button', { name: 'أنا في الطريق' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أكّد الحجز' })).not.toBeInTheDocument();
  });

  it('rates a finished visit: the stars first, then the comment, then "you rated"', async () => {
    const user = userEvent.setup();

    renderScreen(<BookingScreen id={doneVisit.id} />);
    await user.click(await screen.findByRole('button', { name: 'قيّم الخدمة' }));

    const sheet = within(screen.getByRole('dialog'));

    await user.click(sheet.getByRole('button', { name: 'ابعت التقييم' }));
    expect(await sheet.findByText('اختار عدد النجوم.')).toBeInTheDocument();

    await user.click(sheet.getByRole('radio', { name: '4 من 5' }));
    await user.type(sheet.getByRole('textbox', { name: 'اكتب رأيك (اختياري)' }), 'شغل نضيف');
    await user.click(sheet.getByRole('button', { name: 'ابعت التقييم' }));

    expect(await screen.findByText('قيّمت 4 من 5')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'قيّم الخدمة' })).not.toBeInTheDocument();
    expect(browser.world.bookings.sent.at(-1)?.body).toEqual({ rating: 4, comment: 'شغل نضيف' });
  });

  it('says a booking that is not the account’s is not there', async () => {
    renderScreen(<BookingScreen id="01a21316-9b00-7000-8000-00000000ffff" />);

    expect(await screen.findByText('الحجز ده مش موجود أو مش متاح ليك.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'حجوزاتي' })).toHaveAttribute('href', '/bookings');
  });
});
