import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { NotificationList } from '@/components/notifications/notification-list';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('notifications.title');
}

/** The account's notifications (BUILD_PLAN W7). A guest is sent to sign in and back here. */
export default function Page(): Promise<ReactNode> {
  return SignedInScreen({
    path: '/notifications',
    titleKey: 'notifications.title',
    back: '/',
    children: <NotificationList />,
  });
}
