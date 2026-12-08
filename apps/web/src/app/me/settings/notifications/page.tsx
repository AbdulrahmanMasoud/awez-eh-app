import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { NotificationSettings } from '@/components/settings/notification-settings';
import { SignedIn } from '@/components/signed-in';
import { PageHeader } from '@/components/ui/page-header';
import { requireSession } from '@/server/guard';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('prefs.title') };
}

export default async function NotificationSettingsPage(): Promise<ReactNode> {
  await requireSession('/me/settings/notifications');

  const locale = await currentLocale();

  return (
    <div className="flex flex-col">
      <PageHeader title={createTranslator(locale)('prefs.title')} back="/me" locale={locale} />
      <div className="p-4.5">
        <ApiProvider>
          <SignedIn>
            <NotificationSettings />
          </SignedIn>
        </ApiProvider>
      </div>
    </div>
  );
}
