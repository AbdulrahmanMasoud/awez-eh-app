'use client';

import { useClaimPlace } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { claimProblem, photoRules } from '@awez/logic';
import { Camera, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { announce } from '@/lib/toast';

import { Section, TextArea } from './fields';
import { PhoneGate } from './kit';

/** At most three photos of proof (the API's rule). */
const PROOF_MAX = 3;

/**
 * "This is my place": a note and one to three photos of proof, sent as they are in one
 * multipart form (`POST /places/{id}/claim`). A moderator decides; the claims tab follows it.
 */
export function ClaimForm({ placeId, placeName }: { placeId: string; placeName: string }): ReactNode {
  const { t } = useI18n();
  const router = useRouter();
  const claim = useClaimPlace();
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [proof, setProof] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <PhoneGate>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();

          const found = claimProblem(note, proof);

          if (found !== null) {
            setProblem(t(found));

            return;
          }

          setProblem(null);
          claim.mutate(
            { placeId, note: note.trim(), proof },
            {
              onSuccess: () => {
                announce(t('claim.sent'));
                router.push('/me/listings?kind=place-claims');
              },
            },
          );
        }}
      >
        <p className="text-muted">{t('claim.lead', { name: placeName })}</p>
        <Section>
          <TextArea
            label={t('claim.note')}
            placeholder={t('claim.notePlaceholder')}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            error={claim.error?.fieldError('note')}
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t('claim.proof')}</legend>
            <p className="text-xs text-muted">{t('claim.proofHint')}</p>
            <ul className="flex flex-col gap-2">
              {proof.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-md bg-green-light px-3 text-sm"
                >
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => setProof(proof.filter((_, at) => at !== index))}
                    aria-label={t('photos.remove', { index: index + 1 })}
                    className="flex size-11 items-center justify-center"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            {proof.length < PROOF_MAX ? (
              <Button look="outline" onClick={() => input.current?.click()}>
                <Camera aria-hidden="true" className="size-4" />
                {t('photos.add')}
              </Button>
            ) : null}
            <input
              ref={input}
              type="file"
              multiple
              accept={photoRules.types.join(',')}
              className="sr-only"
              tabIndex={-1}
              aria-label={t('claim.proof')}
              onChange={(event) => {
                setProof([...proof, ...Array.from(event.target.files ?? [])].slice(0, PROOF_MAX));
                event.target.value = '';
              }}
            />
          </fieldset>
        </Section>
        {problem ? <ErrorNote>{problem}</ErrorNote> : null}
        {claim.isError && !claim.error.fieldError('note') ? (
          <ErrorNote>
            {Object.values(claim.error.errors)[0]?.[0] ?? (claim.error.message || t('state.errorFallback'))}
          </ErrorNote>
        ) : null}
        <Button type="submit" disabled={claim.isPending}>
          {t(claim.isPending ? 'publish.sending' : 'claim.send')}
        </Button>
      </form>
    </PhoneGate>
  );
}
