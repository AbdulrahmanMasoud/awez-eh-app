/** A short message for the whole page: said by `Toaster`, which the layout holds. */
export interface Toast {
  readonly message: string;
  readonly tone: 'ok' | 'problem';
}

export const toastEvent = 'awez:toast';

export function announce(message: string, tone: Toast['tone'] = 'ok'): void {
  window.dispatchEvent(new CustomEvent<Toast>(toastEvent, { detail: { message, tone } }));
}
