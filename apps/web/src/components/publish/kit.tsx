'use client';

import type { ApiError } from '@awez/api';
import { useI18n, useT } from '@awez/i18n/react';
import { CloudOff, ShieldCheck, Smartphone } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { withNext } from '@/lib/next-path';
import type { PhotoSlot } from '@/lib/publish/photos';
import type { ListTab } from '@/lib/publish/tabs';
import { useSession } from '@/lib/session';
import { announce } from '@/lib/toast';
import { useOnline } from '@/lib/use-online';

/** A form's skeleton while its options and its listing load. */
export function FormSkeleton(): ReactNode {
  const t = useT();

  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{t('state.loading')}</span>
      <Skeleton className="h-28" />
      <Skeleton className="h-12" />
      <Skeleton className="h-12" />
      <Skeleton className="h-40" />
    </div>
  );
}

/** The first failure of what a screen loads, with a retry of them all. */
export function LoadFailed({ error, retry }: { error: ApiError; retry: () => void }): ReactNode {
  return <ErrorState failure={failureOf(error)} onRetry={retry} />;
}

/**
 * Publishing needs a confirmed phone (the API answers `phone_required`): an account without one
 * is told before it types anything, with the way to confirm it and come back here.
 */
export function PhoneGate({ children, body }: { children: ReactNode; body?: string }): ReactNode {
  const t = useT();
  const pathname = usePathname();
  const session = useSession();

  // The form waits for the session: its draft is kept per account, and a form shown before it
  // would open without the draft, or flash before the gate.
  if (session.isPending) {
    return <FormSkeleton />;
  }

  if (session.data?.needs_phone !== true) {
    return children;
  }

  return (
    <PhoneNeeded next={pathname} title={t('publish.phoneNeededTitle')} body={body ?? t('publish.phoneNeededBody')} />
  );
}

function PhoneNeeded({ next, title, body }: { next: string; title: string; body: string }): ReactNode {
  const t = useT();

  return (
    <section className="flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-green-light text-green">
        <Smartphone aria-hidden="true" className="size-7" />
      </span>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="text-muted">{body}</p>
      <LinkButton href={withNext('/me/phone', next)}>{t('account.confirmPhone')}</LinkButton>
    </section>
  );
}

/** The demo's note under a new listing: it is reviewed before anyone sees it. */
export function ReviewNotice(): ReactNode {
  const t = useT();

  return (
    <p className="flex items-start gap-3 rounded-lg bg-green-light p-3.5 text-sm text-green-dark">
      <ShieldCheck aria-hidden="true" className="size-6 shrink-0 text-green" />
      {t('publish.reviewNotice')}
    </p>
  );
}

/** What a send that failed says above the buttons: the API's words, or ours with nothing back. */
export function SendProblem({ error, leftover }: { error: ApiError | null; leftover: readonly string[] }): ReactNode {
  const t = useT();
  const pathname = usePathname();

  if (error === null) {
    return null;
  }

  if (error.code === 'phone_required') {
    return (
      <div className="flex flex-col gap-2">
        <ErrorNote>{error.message || t('publish.phoneNeededBody')}</ErrorNote>
        <LinkButton look="outline" href={withNext('/me/phone', pathname)}>
          {t('account.confirmPhone')}
        </LinkButton>
      </div>
    );
  }

  if (error.isValidation && error.code === 'validation_failed' && leftover.length === 0) {
    // Every message sits on its field.
    return null;
  }

  return (
    <ErrorNote>
      {leftover.length > 0
        ? leftover.join(' ')
        : error.message || t(error.isNetwork ? 'state.offlineBody' : 'state.errorFallback')}
    </ErrorNote>
  );
}

/**
 * The buttons at the end of a form: a new listing is sent to review or kept as a draft; an
 * existing one saves its changes. Offline, nothing is sent and the draft stays on the device.
 */
export function SendButtons({
  creating,
  busy,
  uploading,
  onDraft,
  sendLabel,
}: {
  creating: boolean;
  busy: boolean;
  uploading: boolean;
  onDraft?: () => void;
  sendLabel?: string;
}): ReactNode {
  const t = useT();
  const online = useOnline();
  const blocked = busy || uploading || !online;

  return (
    <div className="flex flex-col gap-2">
      {online ? null : (
        <p role="status" className="flex items-start gap-2 rounded-md bg-yellow/30 p-3 text-sm">
          <CloudOff aria-hidden="true" className="size-5 shrink-0" />
          {t('publish.offlineForm')}
        </p>
      )}
      {uploading ? <p className="text-sm text-muted">{t('publish.waitUploads')}</p> : null}
      <Button type="submit" disabled={blocked}>
        {busy ? t('publish.sending') : (sendLabel ?? t(creating ? 'publish.send' : 'publish.saveChanges'))}
      </Button>
      {creating && onDraft !== undefined ? (
        <Button look="outline" disabled={blocked} onClick={onDraft}>
          {t('publish.saveDraft')}
        </Button>
      ) : null}
    </div>
  );
}

/** A draft brought back: said once, with a way to start again. */
export function DraftRestored({
  droppedPhotos,
  onStartOver,
}: {
  droppedPhotos: boolean;
  onStartOver: () => void;
}): ReactNode {
  const t = useT();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 rounded-md bg-green-light px-3.5 py-2 text-sm text-green-dark">
        <span role="status">{t('publish.draftRestored')}</span>
        <Button look="quiet" onClick={onStartOver}>
          {t('publish.draftStartOver')}
        </Button>
      </div>
      {droppedPhotos ? <StatusNote>{t('photos.expired')}</StatusNote> : null}
    </div>
  );
}

/** After a save: what happened, said as a toast, then the owner's list of that kind. */
export function useAfterSave(): (outcome: 'sent' | 'draft' | 'changed', tab: ListTab) => void {
  const { t } = useI18n();
  const router = useRouter();

  return (outcome, tab) => {
    announce(
      outcome === 'sent'
        ? t('publish.sentTitle')
        : outcome === 'draft'
          ? t('publish.draftSaved')
          : t('publish.changesSaved'),
    );
    router.push(`/me/listings?kind=${tab}`);
  };
}

/**
 * Keeps a new listing's draft on the device as it is typed and as its photos land (CLAUDE.md
 * rule 9). Nothing is written until something changes, so opening a form leaves no draft.
 */
export function useKeepDraft<Values extends FieldValues>(
  form: UseFormReturn<Values, unknown, unknown>,
  draft: { keep: (values: Values, photos: Record<string, readonly PhotoSlot[]>) => void },
  photos: Record<string, readonly PhotoSlot[]>,
  on: boolean,
): void {
  const latest = useRef({ photos, draft });
  const first = useRef(true);

  useEffect(() => {
    latest.current = { photos, draft };
  });

  useEffect(() => {
    if (!on) {
      return undefined;
    }

    const watching = form.watch((values) => latest.current.draft.keep(values as Values, latest.current.photos));

    return () => watching.unsubscribe();
  }, [form, on]);

  const photoState = JSON.stringify(Object.values(photos).map((slots) => slots.map((slot) => [slot.id, slot.state])));

  useEffect(() => {
    if (first.current) {
      first.current = false;

      return;
    }

    if (on) {
      latest.current.draft.keep(form.getValues(), latest.current.photos);
    }
  }, [photoState, form, on]);
}
