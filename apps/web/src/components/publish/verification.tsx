'use client';

import type { MyProvider } from '@awez/api';
import { useRequestVerification } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { formatDate, photoRules, verificationProblem } from '@awez/logic';
import { BadgeCheck } from 'lucide-react';
import { type ChangeEvent, type ReactNode, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';

import { Section } from './fields';

type Side = 'id_front' | 'id_back' | 'holding_id';

/**
 * The verified badge: where its request stands, and the form to ask for it when the API
 * allows it (not yet asked, or refused before). The ID photos go straight to the API in one
 * multipart form; they are never uploads ahead of it.
 */
export function Verification({ provider }: { provider: MyProvider }): ReactNode {
  const { t, locale } = useI18n();
  const request = useRequestVerification();
  const [files, setFiles] = useState<Record<Side, File | null>>({ id_front: null, id_back: null, holding_id: null });
  const [problem, setProblem] = useState<string | null>(null);
  const status = provider.verification?.status ?? (provider.verified ? 'verified' : 'unverified');

  if (provider.verified || status === 'verified' || status === 'approved') {
    return (
      <Section title={t('providerForm.verifyTitle')}>
        <p className="flex items-center gap-2 text-green-dark">
          <BadgeCheck aria-hidden="true" className="size-5" />
          {t('providerForm.verifiedBadge')}
        </p>
      </Section>
    );
  }

  if (status === 'pending') {
    return (
      <Section title={t('providerForm.verifyTitle')}>
        <StatusNote>
          {t('providerForm.verifyPending', {
            date: formatDate(provider.verification?.requested_at ?? '', locale === 'en' ? 'en' : 'ar'),
          })}
        </StatusNote>
      </Section>
    );
  }

  return (
    <Section title={t('providerForm.verifyTitle')}>
      <p className="text-sm text-muted">{t('providerForm.verifyLead')}</p>
      {status === 'rejected' && provider.verification?.rejection_reason ? (
        <ErrorNote>{t('providerForm.verifyRejected', { reason: provider.verification.rejection_reason })}</ErrorNote>
      ) : null}
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();

          const found = verificationProblem(files);

          if (found !== null) {
            setProblem(t(found));

            return;
          }

          setProblem(null);

          if (files.id_front !== null && files.id_back !== null) {
            request.mutate({ id_front: files.id_front, id_back: files.id_back, holding_id: files.holding_id });
          }
        }}
      >
        <FileChoice
          label={t('providerForm.idFront')}
          file={files.id_front}
          onFile={(file) => setFiles({ ...files, id_front: file })}
        />
        <FileChoice
          label={t('providerForm.idBack')}
          file={files.id_back}
          onFile={(file) => setFiles({ ...files, id_back: file })}
        />
        <FileChoice
          label={t('providerForm.holdingId')}
          file={files.holding_id}
          onFile={(file) => setFiles({ ...files, holding_id: file })}
        />
        {problem ? <ErrorNote>{problem}</ErrorNote> : null}
        {request.isError ? (
          <ErrorNote>
            {Object.values(request.error.errors)[0]?.[0] ?? (request.error.message || t('state.errorFallback'))}
          </ErrorNote>
        ) : null}
        {request.isSuccess ? <StatusNote>{t('providerForm.verifySent')}</StatusNote> : null}
        <Button type="submit" disabled={request.isPending}>
          {t(request.isPending ? 'publish.sending' : 'providerForm.verifySend')}
        </Button>
      </form>
    </Section>
  );
}

/** One photo chosen from the device, sent later with the form. */
export function FileChoice({
  label,
  file,
  onFile,
}: {
  label: string;
  file: File | null;
  onFile: (file: File | null) => void;
}): ReactNode {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-card px-3.5 py-2">
      <div className="flex min-w-0 flex-col">
        <span id={id} className="text-sm font-medium">
          {label}
        </span>
        {file ? <span className="truncate text-xs text-muted">{file.name}</span> : null}
      </div>
      <input
        ref={input}
        type="file"
        accept={photoRules.types.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-labelledby={id}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onFile(event.target.files?.[0] ?? null);
          event.target.value = '';
        }}
      />
      <Button
        look="outline"
        className="shrink-0 px-3.5 text-sm"
        aria-describedby={id}
        onClick={() => input.current?.click()}
      >
        {t(file ? 'providerForm.changeFile' : 'providerForm.chooseFile')}
      </Button>
    </div>
  );
}
