import { ApiError, type Upload } from '@awez/api';

import { appConfig } from '@/config';

/** A photo on its way: what it answers when it lands, and a way to stop it. */
export interface Sending {
  readonly done: Promise<Upload>;
  readonly abort: () => void;
}

/**
 * Sends one photo to `POST /uploads` through the proxy, telling its progress (0–100). The
 * typed client has no progress, which a photo on a slow connection needs, so this one call is
 * an `XMLHttpRequest`; its answer is read with the API's own error shape, so a refusal is the
 * same `ApiError` as everywhere else (DECISIONS, uploads).
 */
export function sendPhoto(file: Blob, locale: string, onProgress: (percent: number) => void): Sending {
  const request = new XMLHttpRequest();

  const done = new Promise<Upload>((resolve, reject) => {
    request.open('POST', `${appConfig.proxyPrefix}/v1/uploads`);
    request.setRequestHeader('Accept', 'application/json');
    request.setRequestHeader('Accept-Language', locale);
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    });
    request.addEventListener('load', () => {
      const answer = new Response(request.responseText || null, {
        status: request.status,
        headers: { 'Content-Type': 'application/json' },
      });

      if (request.status >= 200 && request.status < 300) {
        void answer
          .json()
          .then((body: { data?: Upload }) => {
            onProgress(100);
            resolve(body.data ?? {});
          })
          .catch(() => reject(new ApiError('', 'unexpected_response', request.status)));

        return;
      }

      void ApiError.fromResponse(answer).then(reject);
    });
    request.addEventListener('error', () => reject(ApiError.network()));
    request.addEventListener('abort', () => reject(ApiError.network()));

    const form = new FormData();

    form.append('file', file);
    request.send(form);
  });

  return { done, abort: () => request.abort() };
}
