'use client';

import type { Account } from '@awez/api';
import { useT } from '@awez/i18n/react';
import { type FormMessageKey, photoProblem, photoRules } from '@awez/logic';
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import { Avatar } from '@/components/account/avatar';
import { Button } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { useDropAvatar, useSaveAvatar } from '@/lib/account';
import { useSession } from '@/lib/session';

/** When to look again for a picture the API is still preparing, in milliseconds after the upload. */
const looksAgainAfter = [2000, 6000, 15000];

/**
 * The account's picture: choose one (checked here against the API's photo rule, then uploaded
 * through the proxy as multipart) or remove it. The API strips the photo's metadata.
 */
export function AvatarEditor({ account }: { account: Account }): ReactNode {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const upload = useSaveAvatar();
  const remove = useDropAvatar();
  const [problem, setProblem] = useState<FormMessageKey | null>(null);
  // The API makes the small picture in the background: until then `avatar_url` is the old one.
  const [waitingFor, setWaitingFor] = useState<string | null | undefined>(undefined);
  const { refetch } = useSession();
  const preparing = waitingFor !== undefined && (account.avatar_url ?? null) === waitingFor;

  useEffect(() => {
    if (!preparing) {
      return undefined;
    }

    const timers = looksAgainAfter.map((delay) => setTimeout(() => void refetch(), delay));

    return () => timers.forEach(clearTimeout);
  }, [preparing, refetch]);
  const busy = upload.isPending || remove.isPending;
  const failed = upload.error ?? remove.error;

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];

    // The same file may be chosen again after a failure.
    event.target.value = '';

    if (file === undefined) {
      return;
    }

    const found = photoProblem(file);

    setProblem(found);
    remove.reset();

    if (found === null) {
      const before = account.avatar_url ?? null;

      setWaitingFor(undefined);
      upload.mutate(file, { onSuccess: () => setWaitingFor(before) });
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg bg-card p-5">
      <h2 className="font-semibold">{t('profile.photo')}</h2>
      <div className="flex items-center gap-4">
        <Avatar
          size="lg"
          name={account.name ?? ''}
          url={account.avatar_url}
          label={t('account.photoOf', { name: account.name ?? '' })}
        />
        <div className="flex flex-1 flex-col gap-2">
          <input
            ref={input}
            type="file"
            accept={photoRules.types.join(',')}
            onChange={choose}
            aria-label={t('profile.changePhoto')}
            className="sr-only"
            tabIndex={-1}
          />
          <Button look="outline" disabled={busy} onClick={() => input.current?.click()}>
            {t('profile.changePhoto')}
          </Button>
          {account.avatar_url ? (
            <Button
              look="quiet"
              disabled={busy}
              onClick={() => {
                setProblem(null);
                setWaitingFor(undefined);
                upload.reset();
                remove.mutate();
              }}
            >
              {t('profile.removePhoto')}
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-sm text-muted">{t('profile.photoHint')}</p>
      {upload.isPending ? <p role="status">{t('profile.uploading')}</p> : null}
      {preparing && !upload.isPending ? <StatusNote>{t('profile.photoProcessing')}</StatusNote> : null}
      {problem ? <ErrorNote>{t(problem)}</ErrorNote> : null}
      {failed && !problem ? (
        <ErrorNote>{failed.fieldError('file') ?? (failed.message || t('state.errorFallback'))}</ErrorNote>
      ) : null}
    </section>
  );
}
