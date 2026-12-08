'use client';

import { useT } from '@awez/i18n/react';
import * as Dialog from '@radix-ui/react-dialog';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { useDeleteAccount } from '@/lib/session';

/** The demo's delete sheet: the warning first, and the API's refusal shown if it gives one. */
export function DeleteAccount(): ReactNode {
  const t = useT();
  const router = useRouter();
  const remove = useDeleteAccount();
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        remove.reset();
      }}
    >
      <Dialog.Trigger className="flex min-h-13 w-full items-center gap-3 px-4 text-start font-medium text-danger">
        <span className="flex size-9 items-center justify-center rounded-full bg-danger-light">
          <Trash2 aria-hidden="true" className="size-5" />
        </span>
        {t('account.deleteAccount')}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-ink/50" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-xl flex-col gap-3 rounded-t-hero bg-card p-6 pb-[max(--spacing(6),env(safe-area-inset-bottom))]">
          <Dialog.Title className="text-lg font-bold">{t('account.deleteTitle')}</Dialog.Title>
          <Dialog.Description className="text-muted">{t('account.deleteBody')}</Dialog.Description>
          {remove.isError ? <ErrorNote>{remove.error.message || t('state.errorFallback')}</ErrorNote> : null}
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Dialog.Close asChild>
              <Button look="outline">{t('account.cancel')}</Button>
            </Dialog.Close>
            <Button
              look="danger"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => {
                    setOpen(false);
                    router.replace('/');
                    router.refresh();
                  },
                })
              }
            >
              {t('account.deleteConfirm')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
