'use client';

import { isApiError } from '@awez/api';
import { useApiClient, useDeleteUpload } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type FormMessageKey, photoProblem, photoRules } from '@awez/logic';
import { Camera, RotateCw, Star, X } from 'lucide-react';
import {
  type ChangeEvent,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import { ErrorNote } from '@/components/ui/notice';
import { type PhotoSlot, moveFirst, slotKey } from '@/lib/publish/photos';
import { sendPhoto } from '@/lib/publish/uploads';

/** When to look again at a photo the API is still preparing, in milliseconds after it landed. */
const looksAgainAfter = [1500, 4000, 9000, 20000];

interface PhotoPickerProps {
  readonly label: string;
  /** The most photos of this kind (the API's limit); 1 for a logo, a cover or a picture. */
  readonly limit: number;
  readonly slots: readonly PhotoSlot[];
  readonly onChange: Dispatch<SetStateAction<PhotoSlot[]>>;
  readonly hint?: string;
}

/**
 * Photos sent ahead of the form (`POST /uploads`), each with its progress, a retry when it
 * fails, and its own copy shown until the API's sizes are ready. The first is the cover; any
 * other can be made first. A fresh upload taken back is deleted from the API.
 */
export function PhotoPicker({ label, limit, slots, onChange, hint }: PhotoPickerProps): ReactNode {
  const { t, locale } = useI18n();
  const client = useApiClient();
  const remove = useDeleteUpload();
  const input = useRef<HTMLInputElement>(null);
  const files = useRef(new Map<string, File>());
  const closed = useRef(false);
  const takenBack = useRef(new Set<string>());
  const [problem, setProblem] = useState<FormMessageKey | null>(null);
  const hintId = useId();
  const single = limit === 1;

  function update(key: string, change: Partial<PhotoSlot>): void {
    onChange((current) => current.map((slot) => (slot.key === key ? { ...slot, ...change } : slot)));
  }

  async function prepare(key: string, id: string): Promise<void> {
    for (const delay of looksAgainAfter) {
      await new Promise((resolve) => setTimeout(resolve, delay));

      // A form sent or left, or a photo taken back, stops the looking: a listing that took the
      // upload has made it its own, and the API no longer has it.
      if (closed.current || takenBack.current.has(key)) {
        return;
      }

      try {
        const { data } = await client.GET('/api/v1/uploads/{id}', { params: { path: { id, upload: id } } });
        const upload = data?.data;

        if (upload?.processing === false) {
          update(key, {
            state: 'ready',
            preview: upload.thumb_url ?? undefined,
            width: upload.width,
            height: upload.height,
          });

          return;
        }
      } catch {
        // The photo is sent with the form by its id whatever its preview shows.
      }
    }

    update(key, { state: 'ready' });
  }

  function send(key: string, file: File): void {
    update(key, { state: 'uploading', progress: 0, error: undefined });

    sendPhoto(file, locale, (progress) => update(key, { progress })).done.then(
      (upload) => {
        files.current.delete(key);

        if (upload.id === undefined) {
          update(key, { state: 'failed', error: undefined });

          return;
        }

        update(key, {
          id: upload.id,
          state: upload.processing === false ? 'ready' : 'processing',
          progress: 100,
          expiresAt: upload.expires_at,
          width: upload.width,
          height: upload.height,
          ...(upload.processing === false && upload.thumb_url ? { preview: upload.thumb_url } : {}),
        });

        if (upload.processing !== false) {
          void prepare(key, upload.id);
        }
      },
      (error: unknown) => {
        update(key, {
          state: 'failed',
          error: isApiError(error) ? error.fieldError('file') || error.message || undefined : undefined,
        });
      },
    );
  }

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const chosen = Array.from(event.target.files ?? []);

    // The same file may be chosen again after a failure.
    event.target.value = '';

    const room = single ? 1 : Math.max(0, limit - slots.length);
    const found = chosen.map(photoProblem).find((key) => key !== null) ?? null;
    const accepted = chosen.filter((file) => photoProblem(file) === null).slice(0, room);

    setProblem(found);

    if (accepted.length === 0) {
      return;
    }

    const added: PhotoSlot[] = accepted.map((file) => {
      const key = slotKey();

      files.current.set(key, file);

      return { key, preview: URL.createObjectURL(file), state: 'uploading', progress: 0, fresh: true };
    });

    if (single) {
      slots.forEach(drop);
      onChange(added);
    } else {
      onChange((current) => [...current, ...added]);
    }

    added.forEach((slot) => {
      const file = files.current.get(slot.key);

      if (file !== undefined) {
        send(slot.key, file);
      }
    });
  }

  function drop(slot: PhotoSlot): void {
    if (slot.fresh && slot.id !== undefined) {
      remove.mutate(slot.id);
    }

    if (slot.preview?.startsWith('blob:')) {
      URL.revokeObjectURL(slot.preview);
    }

    files.current.delete(slot.key);
    takenBack.current.add(slot.key);
  }

  function takeBack(slot: PhotoSlot): void {
    drop(slot);
    onChange((current) => current.filter((other) => other.key !== slot.key));
  }

  useEffect(() => {
    // Set again on mount: React's strict mode mounts twice in development.
    closed.current = false;

    const chosen = files.current;

    return () => {
      closed.current = true;
      chosen.clear();
    };
  }, []);

  const full = slots.length >= limit;

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={hintId}>
      <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium">
        <span>{label}</span>
        {single ? null : (
          <span className="text-xs text-muted">{t('photos.count', { count: slots.length, limit })}</span>
        )}
      </legend>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {slots.map((slot, index) => (
          <li key={slot.key} className="relative aspect-square overflow-hidden rounded-md bg-green-light">
            {slot.preview ? (
              // A device's own copy (blob:) or the API's small size: neither goes through Next's optimizer.
              // eslint-disable-next-line @next/next/no-img-element -- see the line above
              <img
                src={slot.preview}
                alt={t('photos.photo', { index: index + 1 })}
                className="size-full object-cover"
              />
            ) : (
              <span className="flex size-full items-center justify-center text-green">
                <Camera aria-hidden="true" className="size-7" />
                <span className="sr-only">{t('photos.photo', { index: index + 1 })}</span>
              </span>
            )}
            {slot.state === 'uploading' ? (
              <span
                role="progressbar"
                aria-valuenow={slot.progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t('photos.uploading', { percent: slot.progress })}
                className="absolute inset-x-0 bottom-0 bg-ink/70 px-2 py-1 text-center text-xs text-white"
              >
                {t('photos.uploading', { percent: slot.progress })}
              </span>
            ) : null}
            {slot.state === 'processing' && slot.preview === undefined ? (
              <span className="absolute inset-x-0 bottom-0 bg-ink/70 px-2 py-1 text-center text-xs text-white">
                {t('photos.processing')}
              </span>
            ) : null}
            {slot.state === 'failed' ? (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-ink/75 p-1 text-center text-xs text-white">
                <span role="alert">{slot.error ?? t('photos.failed')}</span>
                {/* A failed photo was chosen on this device in this visit; were its file gone, retrying takes it away. */}
                <button
                  type="button"
                  onClick={() => {
                    const file = files.current.get(slot.key);

                    if (file === undefined) {
                      takeBack(slot);
                    } else {
                      send(slot.key, file);
                    }
                  }}
                  className="flex min-h-11 items-center gap-1 rounded-full bg-card px-3 font-semibold text-ink"
                >
                  <RotateCw aria-hidden="true" className="size-4" />
                  {t('photos.retry')}
                </button>
              </span>
            ) : null}
            {index === 0 && !single ? (
              <span className="absolute start-1 top-1 rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-green">
                {t('photos.cover')}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => takeBack(slot)}
              aria-label={t('photos.remove', { index: index + 1 })}
              className="absolute end-0 top-0 flex size-11 items-center justify-center"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-ink/70 text-white">
                <X aria-hidden="true" className="size-4" />
              </span>
            </button>
            {index > 0 && slot.state !== 'failed' ? (
              <button
                type="button"
                onClick={() => onChange((current) => moveFirst(current, slot.key))}
                aria-label={`${t('photos.makeCover')} (${t('photos.photo', { index: index + 1 })})`}
                className="absolute bottom-0 start-0 flex size-11 items-center justify-center"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-card/90 text-green">
                  <Star aria-hidden="true" className="size-4" />
                </span>
              </button>
            ) : null}
          </li>
        ))}
        {full && !single ? null : (
          <li className="aspect-square">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="flex size-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-line bg-card text-sm font-medium text-green"
            >
              <Camera aria-hidden="true" className="size-7" />
              {single ? t('photos.addOne') : t('photos.add')}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept={photoRules.types.join(',')}
        multiple={!single}
        onChange={choose}
        aria-label={label}
        className="sr-only"
        tabIndex={-1}
      />
      <p id={hintId} className="text-xs text-muted">
        {hint ?? t(single ? 'photos.hintOne' : 'photos.hint')}
      </p>
      {full && !single ? <p className="text-xs text-muted">{t('photos.full')}</p> : null}
      {problem ? <ErrorNote>{t(problem)}</ErrorNote> : null}
    </fieldset>
  );
}
