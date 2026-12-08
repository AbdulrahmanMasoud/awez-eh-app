'use client';

import { useConfirmPhone, useRemoveAvatar, useUpdateProfile, useUploadAvatar } from '@awez/api/react';

import { useKeepAccount } from './session';

/**
 * The account mutations of `@awez/api`, each keeping the website's session in step: a screen
 * that uses these cannot forget to.
 */
export function useSaveProfile(): ReturnType<typeof useUpdateProfile> {
  return useUpdateProfile({ onAccount: useKeepAccount() });
}

export function useConfirmPhoneCode(): ReturnType<typeof useConfirmPhone> {
  return useConfirmPhone({ onAccount: useKeepAccount() });
}

export function useSaveAvatar(): ReturnType<typeof useUploadAvatar> {
  return useUploadAvatar({ onAccount: useKeepAccount() });
}

export function useDropAvatar(): ReturnType<typeof useRemoveAvatar> {
  return useRemoveAvatar({ onAccount: useKeepAccount() });
}
