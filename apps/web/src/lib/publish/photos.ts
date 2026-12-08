import type { Photo } from '@awez/api';

/**
 * One photo of a form. A photo the listing already has keeps its id; a new one is an upload,
 * which has an id once it lands. Only what has an id is sent with the form.
 */
export interface PhotoSlot {
  /** Stable for React while the photo moves around. */
  readonly key: string;
  /** The upload's id, or the listing's photo id; absent until the upload lands. */
  readonly id?: string | undefined;
  /** What to show: the API's small size, or the device's own copy until it is ready. */
  readonly preview?: string | undefined;
  readonly state: 'uploading' | 'processing' | 'ready' | 'failed';
  readonly progress: number;
  /** The API's message when the upload was refused. */
  readonly error?: string | undefined;
  /** Uploaded on this screen: taken back, it is deleted from the API too. */
  readonly fresh: boolean;
  /** When the API forgets an upload not yet attached (24 hours). */
  readonly expiresAt?: string | undefined;
  /** Its size, for `next/image`-like dimensions; the API gives them. */
  readonly width?: number | undefined;
  readonly height?: number | undefined;
}

let counter = 0;

export function slotKey(): string {
  counter += 1;

  return `photo-${Date.now().toString(36)}-${counter}`;
}

/** A listing's own photos, as the form opens. */
export function slotsOf(photos: readonly Photo[] | null | undefined): PhotoSlot[] {
  return (photos ?? [])
    .filter((photo): photo is Photo & { id: string } => typeof photo.id === 'string')
    .map((photo) => ({
      key: photo.id,
      id: photo.id,
      preview: photo.thumb_url ?? undefined,
      state: photo.processing === true ? 'processing' : 'ready',
      progress: 100,
      fresh: false,
      width: photo.width,
      height: photo.height,
    }));
}

/** The ids the form sends, in order: the first is the cover. */
export function photoIds(slots: readonly PhotoSlot[]): string[] {
  return slots.flatMap((slot) => (slot.id !== undefined && slot.state !== 'failed' ? [slot.id] : []));
}

export function isUploading(slots: readonly PhotoSlot[]): boolean {
  return slots.some((slot) => slot.state === 'uploading');
}

export function moveFirst(slots: readonly PhotoSlot[], key: string): PhotoSlot[] {
  const chosen = slots.find((slot) => slot.key === key);

  return chosen === undefined ? [...slots] : [chosen, ...slots.filter((slot) => slot.key !== key)];
}

/**
 * What a draft keeps of its photos: those that landed, while the API still holds them. A
 * device's own copy (`blob:`) does not outlive the page, so a landed photo keeps only the
 * API's address.
 */
export function keptSlots(slots: readonly PhotoSlot[], now: Date): PhotoSlot[] {
  return slots
    .filter((slot) => slot.id !== undefined && slot.state !== 'failed' && slot.state !== 'uploading')
    .filter((slot) => slot.expiresAt === undefined || Date.parse(slot.expiresAt) > now.getTime())
    .map((slot) => ({ ...slot, preview: slot.preview?.startsWith('blob:') ? undefined : slot.preview }));
}
