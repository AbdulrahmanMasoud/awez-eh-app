'use client';

import type { ApiError, ServicesOptions, UrgentBody } from '@awez/api';
import { useAppConfig, useCreateUrgent, useServicesOptions } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type UrgentFormBody, type UrgentFormValues, urgentSchema } from '@awez/logic';
import { Siren } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Controller, type FieldError, useForm } from 'react-hook-form';

import { ChoiceChips, Section, TextArea } from '@/components/publish/fields';
import {
  DraftRestored,
  FormSkeleton,
  LoadFailed,
  PhoneGate,
  SendButtons,
  SendProblem,
  useKeepDraft,
} from '@/components/publish/kit';
import { LocationPicker } from '@/components/publish/location-picker';
import { PhotoPicker } from '@/components/publish/photo-picker';
import { ErrorNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { useDraft } from '@/lib/publish/draft';
import { choicesOf, photoLimit } from '@/lib/publish/options';
import { type PhotoSlot, isUploading, photoIds } from '@/lib/publish/photos';
import { useSession } from '@/lib/session';
import { useFieldMessage } from '@/lib/use-field-message';

const fields = ['trade_id', 'note', 'address_note', 'location', 'photos'] as const;

const emptyValues: UrgentFormValues = { trade_id: '', note: '', address_note: '', location: null, photos: [] };

/** `/urgent`: the trade, the problem and where, sent to the nearest craftsmen who are available. */
export function NewUrgent(): ReactNode {
  const { locale, t } = useI18n();
  const services = useServicesOptions(locale);
  const config = useAppConfig(locale);

  if (services.isPending || config.isPending) {
    return <FormSkeleton />;
  }

  if (services.error) {
    return <LoadFailed error={services.error} retry={() => void services.refetch()} />;
  }

  // The API's switch for the whole feature; it refuses the request too when it is off.
  if (config.data?.features?.urgent === false) {
    return <ErrorNote>{t('urgent.off')}</ErrorNote>;
  }

  return (
    <PhoneGate body={t('urgent.phoneBody')}>
      {/* The API takes up to the request's number of photos (its docs); the request kind's limit says it. */}
      <UrgentForm services={services.data ?? {}} limit={photoLimit(config.data, 'request')} />
    </PhoneGate>
  );
}

function UrgentForm({ services, limit }: { services: ServicesOptions; limit: number }): ReactNode {
  const { t, locale } = useI18n();
  const router = useRouter();
  const session = useSession();
  const message = useFieldMessage();
  const create = useCreateUrgent();
  const draft = useDraft<UrgentFormValues>(session.data?.user?.id ? `awez.draft.${session.data.user.id}.urgent` : null);
  const [slots, setSlots] = useState<PhotoSlot[]>(() => [...(draft.opened?.photos.photos ?? [])]);
  const [restoredShown, setRestoredShown] = useState(draft.opened !== null);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<UrgentFormValues, unknown, UrgentFormBody>({
    resolver: zodResolver(urgentSchema),
    defaultValues: draft.opened?.values ?? emptyValues,
  });
  const errors = form.formState.errors;

  useKeepDraft(form, draft, { photos: slots }, true);

  const send = form.handleSubmit((body) => {
    setLeftover([]);
    create.mutate(
      // The trade comes from the API's own options.
      { ...body, photos: photoIds(slots) } as UrgentBody,
      {
        onSuccess: (created) => {
          draft.clear();
          router.push(created.id ? `/urgent/${created.id}` : '/bookings');
        },
        onError: (error: ApiError) => {
          setLeftover(spreadApiErrors(error, form.setError, fields, { lat: 'location', lng: 'location' }));
        },
      },
    );
  });

  const startOver = (): void => {
    draft.clear();
    form.reset(emptyValues);
    setSlots([]);
    setRestoredShown(false);
  };

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-4">
      <section className="flex items-start gap-3 rounded-xl bg-orange-light p-4">
        <Siren aria-hidden="true" className="size-6 shrink-0 text-orange" />
        <p className="text-orange-dark">{t('urgent.intro')}</p>
      </section>
      {restoredShown ? <DraftRestored droppedPhotos={draft.droppedPhotos} onStartOver={startOver} /> : null}
      <Section>
        <Controller
          control={form.control}
          name="trade_id"
          render={({ field }) => (
            <ChoiceChips
              label={t('urgent.trade')}
              choices={choicesOf(services.trades, locale)}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.trade_id)}
            />
          )}
        />
        <TextArea
          label={t('urgent.problem')}
          rows={3}
          maxLength={500}
          error={message(errors.note)}
          {...form.register('note')}
        />
      </Section>
      <Section>
        <PhotoPicker label={t('urgent.photos')} limit={limit} slots={slots} onChange={setSlots} />
      </Section>
      <Section title={t('urgent.where')}>
        <Controller
          control={form.control}
          name="location"
          render={({ field }) => (
            <LocationPicker
              label={t('location.label')}
              hint={t('urgent.whereHint')}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.location as FieldError | undefined)}
            />
          )}
        />
        <TextField
          label={t('urgent.addressNote')}
          maxLength={255}
          error={message(errors.address_note)}
          {...form.register('address_note')}
        />
      </Section>
      <p className="text-sm text-muted">{t('urgent.priceNote')}</p>
      <SendProblem error={create.error} leftover={leftover} />
      <SendButtons
        creating={false}
        busy={create.isPending}
        uploading={isUploading(slots)}
        sendLabel={t('urgent.send')}
      />
    </form>
  );
}
