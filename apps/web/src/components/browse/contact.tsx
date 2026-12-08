'use client';

import type { Contact } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { formatPhone } from '@awez/logic';
import { MessageCircle, Phone } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { buttonClass } from '@/components/ui/button';
import { needsSignIn } from '@/lib/browse/act';
import type { Area } from '@/lib/browse/areas';

import { Refusal } from './refusal';

/** A number's two ways in: a call and WhatsApp. Shown left-to-right in both languages. */
export function ContactLinks({
  phone,
  whatsappUrl,
}: {
  phone: string | null | undefined;
  whatsappUrl: string | null | undefined;
}): ReactNode {
  const { t } = useI18n();

  return (
    <div className="flex flex-1 flex-wrap items-center gap-2">
      {phone ? (
        <a href={`tel:${phone}`} className={buttonClass('primary', 'flex-1')}>
          <Phone aria-hidden="true" className="size-4.5" />
          <span className="sr-only">{t('actions.call')}</span>
          <bdi dir="ltr">{formatPhone(phone)}</bdi>
        </a>
      ) : null}
      {whatsappUrl ? (
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('outline', 'flex-1')}>
          <MessageCircle aria-hidden="true" className="size-4.5" />
          {t('actions.whatsapp')}
        </a>
      ) : null}
    </div>
  );
}

/**
 * "Show the number" of a craftsman, a used item or a property its owner lists. A brokered
 * property never gets this button: its page offers a viewing instead (CLAUDE.md rule 4).
 */
export function ContactButton({
  area,
  id,
  signedIn,
}: {
  area: Exclude<Area, 'places'>;
  id: string;
  signedIn: boolean;
}): ReactNode {
  const { locale, t } = useI18n();
  const [contact, setContact] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);

  async function reveal(): Promise<void> {
    if (needsSignIn(signedIn)) {
      return;
    }

    setBusy(true);
    setProblem(null);

    try {
      const { revealContact } = await import('@/lib/browse/actions');

      setContact(await revealContact(locale, area, id));
    } catch (error) {
      if (!needsSignIn(true, error)) {
        setProblem(error);
      }
    } finally {
      setBusy(false);
    }
  }

  if (contact !== null) {
    return <ContactLinks phone={contact.phone} whatsappUrl={contact.whatsapp_url} />;
  }

  return (
    <div className="flex flex-1 flex-col gap-2">
      {problem !== null && <Refusal error={problem} />}
      <button type="button" disabled={busy} onClick={() => void reveal()} className={buttonClass('primary', 'w-full')}>
        <Phone aria-hidden="true" className="size-4.5" />
        {t(busy ? 'actions.showingNumber' : 'actions.showNumber')}
      </button>
    </div>
  );
}
