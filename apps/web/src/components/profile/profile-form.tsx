'use client';

import type { Account, District } from '@awez/api';
import { useDistricts } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type ProfileValues, profileSchema } from '@awez/logic';
import type { ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { DistrictPicker } from '@/components/district-picker';
import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { useSaveProfile } from '@/lib/account';
import { setApiErrors, zodResolver } from '@/lib/form';
import { useSession } from '@/lib/session';
import { useFieldMessage } from '@/lib/use-field-message';

import { AvatarEditor } from './avatar-editor';

/** The profile screen: the picture, then the name and the district. */
export function ProfileScreen(): ReactNode {
  const { locale, t } = useI18n();
  const session = useSession();
  const districts = useDistricts(locale);

  if (session.isPending || districts.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="h-36" />
        <Skeleton className="h-12" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  if (session.isError || districts.isError) {
    const failed = session.isError ? session.error : districts.error;

    return (
      <ErrorState
        failure={failed ? failureOf(failed) : { message: '', unreachable: false }}
        onRetry={() => {
          void session.refetch();
          void districts.refetch();
        }}
      />
    );
  }

  const account = session.data.user;

  if (account === null) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <AvatarEditor account={account} />
      <ProfileForm account={account} districts={districts.data} />
    </div>
  );
}

function ProfileForm({ account, districts }: { account: Account; districts: readonly District[] }): ReactNode {
  const { t } = useI18n();
  const save = useSaveProfile();
  const message = useFieldMessage();
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: account.name ?? '', district_id: account.district_id ?? null },
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) =>
        save.mutate(values, {
          onSuccess: (saved) => form.reset({ name: saved.name ?? '', district_id: saved.district_id ?? null }),
          onError: (error) => setApiErrors(error, form.setError, ['name', 'district_id']),
        }),
      )}
      className="flex flex-col gap-4 rounded-lg bg-card p-5"
    >
      <TextField
        label={t('profile.name')}
        autoComplete="name"
        error={message(form.formState.errors.name)}
        {...form.register('name')}
      />
      <Controller
        control={form.control}
        name="district_id"
        render={({ field }) => (
          <DistrictPicker
            districts={districts}
            value={field.value}
            onChange={field.onChange}
            label={t('profile.district')}
          />
        )}
      />
      {form.formState.errors.district_id ? <ErrorNote>{message(form.formState.errors.district_id)}</ErrorNote> : null}
      {save.isError && !save.error.isValidation ? (
        <ErrorNote>{save.error.message || t('state.errorFallback')}</ErrorNote>
      ) : null}
      {save.isSuccess && !form.formState.isDirty ? <StatusNote>{t('profile.saved')}</StatusNote> : null}
      <Button type="submit" disabled={save.isPending}>
        {t(save.isPending ? 'state.saving' : 'profile.save')}
      </Button>
    </form>
  );
}
