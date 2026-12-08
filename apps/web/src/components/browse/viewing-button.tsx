'use client';

import { useI18n } from '@awez/i18n/react';
import { CalendarCheck } from 'lucide-react';
import dynamic from 'next/dynamic';
import { type ReactNode, useState } from 'react';

import { buttonClass } from '@/components/ui/button';
import { needsSignIn } from '@/lib/browse/act';

// The sheet, its form library and the typed client load when it is opened.
const ViewingDialog = dynamic(() => import('./dialogs').then((module) => module.ViewingDialog), { ssr: false });
const VisitDialog = dynamic(() => import('./dialogs').then((module) => module.VisitDialog), { ssr: false });

/** "Request a viewing": the only way to reach a brokered property. */
export function ViewingButton({
  propertyId,
  signedIn,
  secondary = false,
}: {
  propertyId: string;
  signedIn: boolean;
  /** Next to "show the number" it is the second choice. */
  secondary?: boolean;
}): ReactNode {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => !needsSignIn(signedIn) && setOpen(true)}
        className={buttonClass(secondary ? 'outline' : 'primary', 'w-full flex-1')}
      >
        <CalendarCheck aria-hidden="true" className="size-4.5" />
        {t('realEstate.requestViewing')}
      </button>
      {open ? <ViewingDialog propertyId={propertyId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** "Book a time" with a craftsman: a visit the craftsman confirms. */
export function BookVisitButton({ providerId, signedIn }: { providerId: string; signedIn: boolean }): ReactNode {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => !needsSignIn(signedIn) && setOpen(true)}
        className={buttonClass('primary', 'w-full flex-1')}
      >
        <CalendarCheck aria-hidden="true" className="size-4.5" />
        {t('bookings.bookTitle')}
      </button>
      {open ? <VisitDialog providerId={providerId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
