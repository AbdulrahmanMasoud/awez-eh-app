'use client';

import { useI18n } from '@awez/i18n/react';
import * as Dialog from '@radix-ui/react-dialog';
import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';

const tones: Readonly<Record<string, string>> = {
  published: 'bg-green-light text-green-dark',
  approved: 'bg-green-light text-green-dark',
  verified: 'bg-green-light text-green-dark',
  pending_review: 'bg-yellow/30 text-ink',
  pending: 'bg-yellow/30 text-ink',
  draft: 'bg-line text-ink',
  rejected: 'bg-danger-light text-danger',
  paused: 'bg-line text-ink',
};

const known = [
  'draft',
  'pending_review',
  'published',
  'rejected',
  'paused',
  'sold',
  'rented',
  'archived',
  'pending',
  'approved',
  'unverified',
  'verified',
] as const;

type KnownStatus = (typeof known)[number];

/** Where a listing stands, as the API names it; a status this app does not know yet shows as the API wrote it. */
export function StatusTag({ status }: { status: string | undefined }): ReactNode {
  const { t } = useI18n();

  if (status === undefined) {
    return null;
  }

  const label = (known as readonly string[]).includes(status) ? t(`listing.status.${status as KnownStatus}`) : status;

  return (
    <span
      className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[status] ?? 'bg-line text-ink'}`}
    >
      {label}
    </span>
  );
}

const moves = ['submit', 'pause', 'resume', 'mark_sold', 'mark_rented', 'archive'] as const;

export type Move = (typeof moves)[number];

/** Moves that end a listing for good ask first. */
const final: readonly Move[] = ['archive', 'mark_sold', 'mark_rented'];

/**
 * Only the moves the API allowed (`allowed_actions`), in a fixed order; one it names that this
 * app does not know is left out rather than guessed at.
 */
export function MoveButtons({
  allowed,
  busy,
  onMove,
  archiveTitle,
  archiveBody,
}: {
  allowed: readonly string[] | undefined;
  busy: boolean;
  onMove: (move: Move) => void;
  archiveTitle?: string;
  archiveBody?: string;
}): ReactNode {
  const { t } = useI18n();
  const [asking, setAsking] = useState<Move | null>(null);
  const shown = moves.filter((move) => allowed?.includes(move));

  if (shown.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {shown.map((move) => (
        <Button
          key={move}
          look={move === 'submit' ? 'primary' : 'outline'}
          className="min-h-11 px-3.5 text-sm"
          disabled={busy}
          onClick={() => (final.includes(move) ? setAsking(move) : onMove(move))}
        >
          {t(`listing.actions.${move}`)}
        </Button>
      ))}
      <Dialog.Root open={asking !== null} onOpenChange={(open) => (open ? null : setAsking(null))}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
          <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-w-md -translate-y-1/2 flex-col gap-3 rounded-xl bg-card p-5">
            <Dialog.Title className="text-lg font-bold">
              {asking === 'archive'
                ? (archiveTitle ?? t('listing.confirmArchiveTitle'))
                : t('listing.confirmFinalTitle')}
            </Dialog.Title>
            <Dialog.Description className="text-muted">
              {asking === 'archive' ? (archiveBody ?? t('listing.confirmArchiveBody')) : t('listing.confirmFinalBody')}
            </Dialog.Description>
            <div className="flex gap-2">
              <Button
                look={asking === 'archive' ? 'danger' : 'primary'}
                className="flex-1"
                onClick={() => {
                  if (asking !== null) {
                    onMove(asking);
                  }

                  setAsking(null);
                }}
              >
                {asking === null ? t('listing.confirm') : t(`listing.actions.${asking}`)}
              </Button>
              <Dialog.Close asChild>
                <Button look="outline" className="flex-1">
                  {t('listing.cancel')}
                </Button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
