import { serverConfig } from '@/config';
import { forwardToApi } from '@/server/proxy';
import { endSession, sessionToken } from '@/server/session';

interface Context {
  params: Promise<{ path: string[] }>;
}

async function handle(request: Request, context: Context): Promise<Response> {
  const [{ path }, token] = await Promise.all([context.params, sessionToken()]);

  const response = await forwardToApi(request, path, {
    apiUrl: serverConfig().apiUrl,
    token,
    fetch: (forwarded) => fetch(forwarded, { cache: 'no-store' }),
  });

  // The API no longer knows this token: keeping the cookie would only repeat the 401.
  if (response.status === 401 && token !== null) {
    await endSession();
  }

  return response;
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
