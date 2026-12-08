/**
 * Google Identity Services, the one third-party script of the sign-in screen (BUILD_PLAN W2,
 * W8). It is loaded only there, only when a client id is configured, and it hands back an ID
 * token that the server exchanges; nothing of ours is given to it.
 */
const source = 'https://accounts.google.com/gsi/client';

export interface GoogleIdentity {
  initialize(options: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    ux_mode?: 'popup';
    auto_select?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type: 'standard';
      theme: 'outline';
      size: 'large';
      text: 'signin_with';
      shape: 'pill';
      logo_alignment: 'center';
      locale: string;
      width: number;
    },
  ): void;
  cancel(): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentity } };
  }
}

let loading: Promise<GoogleIdentity> | null = null;

export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const ready = (): void => {
      const identity = window.google?.accounts?.id;

      if (identity === undefined) {
        reject(new Error('Google Identity Services did not load.'));
      } else {
        resolve(identity);
      }
    };

    if (window.google?.accounts?.id !== undefined) {
      ready();

      return;
    }

    const script = document.createElement('script');

    script.src = source;
    script.async = true;
    script.onload = ready;
    script.onerror = () => reject(new Error('Google Identity Services could not be reached.'));
    document.head.append(script);
  }).catch((error: unknown) => {
    // A failed load may be tried again (the retry button).
    loading = null;
    throw error;
  });

  return loading;
}
