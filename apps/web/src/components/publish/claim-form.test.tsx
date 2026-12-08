import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { confirmPhone } from '@/test/handlers';
import { claimablePlace } from '@/test/publish-fixtures';
import { renderScreen } from '@/test/render';
import { browser } from '@/test/server';

import { router } from '../../../vitest.setup';
import { ClaimForm } from './claim-form';

const proof = (name: string) => new File(['pixels'], name, { type: 'image/jpeg' });
const proofInput = () => screen.getByLabelText('صور الإثبات (من 1 لـ 3)', { selector: 'input' });
const note = 'أنا صاحب الصيدلية ومعايا السجل التجاري.';

describe('claiming a place', () => {
  beforeEach(() => {
    browser.signedIn = true;
    confirmPhone(browser.world);
  });

  it('asks for a photo of proof before sending', async () => {
    const user = userEvent.setup();

    renderScreen(<ClaimForm placeId={claimablePlace.id} placeName={claimablePlace.name} />);
    await user.type(await screen.findByRole('textbox', { name: 'إنت مين بالنسبة للمكان؟' }), note);
    await user.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    expect(await screen.findByText('ضيف صورة إثبات واحدة على الأقل.')).toBeInTheDocument();
    expect(browser.world.publish.claims).toHaveLength(0);
  });

  it('sends the note and up to three photos, then opens the claims tab', async () => {
    const user = userEvent.setup();

    renderScreen(<ClaimForm placeId={claimablePlace.id} placeName={claimablePlace.name} />);
    expect(
      await screen.findByText(`ابعت إثبات إنك صاحب ${claimablePlace.name}، وواحد من فريقنا هيراجعه.`),
    ).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'إنت مين بالنسبة للمكان؟' }), note);
    await user.upload(proofInput(), [proof('a.jpg'), proof('b.jpg'), proof('c.jpg'), proof('d.jpg')]);

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'ضيف صور' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/me/listings?kind=place-claims'));
    expect(browser.world.publish.sent.at(-1)?.body).toEqual({ note, proof: 3 });
  });

  it("shows the API's answer to a second claim of the same place", async () => {
    const user = userEvent.setup();

    renderScreen(<ClaimForm placeId={claimablePlace.id} placeName={claimablePlace.name} />);
    await user.type(await screen.findByRole('textbox', { name: 'إنت مين بالنسبة للمكان؟' }), note);
    await user.upload(proofInput(), [proof('a.jpg')]);
    await user.click(screen.getByRole('button', { name: 'ابعت الطلب' }));
    await waitFor(() => expect(browser.world.publish.claims).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    expect(await screen.findByText('عندك طلب على المكان ده بيتراجع.')).toBeInTheDocument();
  });
});
