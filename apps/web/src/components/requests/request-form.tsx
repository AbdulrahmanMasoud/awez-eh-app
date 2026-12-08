'use client';

import type { ApiError, District, PlacesOptions, RequestBody, ServicesOptions } from '@awez/api';
import { useAppConfig, useCreateRequest, useDistricts, usePlacesOptions, useServicesOptions } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type RequestFormBody, type RequestFormValues, formatNumber, requestSchema } from '@awez/logic';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Controller, type FieldError, useForm, useWatch } from 'react-hook-form';

import { DistrictPicker } from '@/components/district-picker';
import { LinkButton } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { useDraft } from '@/lib/publish/draft';
import { choicesOf, photoLimit } from '@/lib/publish/options';
import { type PhotoSlot, isUploading, photoIds } from '@/lib/publish/photos';
import { useSession } from '@/lib/session';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';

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

import { localeOf } from './request-card';

const fields = ['area', 'trade_id', 'place_category_id', 'body', 'budget', 'district_id', 'location'] as const;

const areaOrder = ['real_estate', 'services', 'places', 'marketplace', 'other'] as const;

const emptyValues: RequestFormValues = {
  area: '',
  trade_id: '',
  place_category_id: '',
  body: '',
  budget: '',
  district_id: '',
  location: null,
  photos: [],
};

/** Codes that mean "not now": the API's message, and the way to the account's requests. */
const limitCodes = new Set(['too_many_open_requests', 'too_many_new_requests']);

/** `/requests/new`: what the resident wants, sent to the people who can answer it. */
export function NewRequest(): ReactNode {
  const { locale, t } = useI18n();
  const services = useServicesOptions(locale);
  const places = usePlacesOptions(locale);
  const districts = useDistricts(locale);
  const config = useAppConfig(locale);

  if (services.isPending || places.isPending || districts.isPending || config.isPending) {
    return <FormSkeleton />;
  }

  const failed = services.error ?? places.error ?? districts.error;

  if (failed) {
    return (
      <LoadFailed
        error={failed}
        retry={() => {
          void services.refetch();
          void places.refetch();
          void districts.refetch();
        }}
      />
    );
  }

  return (
    <PhoneGate body={t('requests.phoneNeededBody')}>
      <RequestForm
        services={services.data ?? {}}
        places={places.data ?? {}}
        districts={districts.data ?? []}
        limit={photoLimit(config.data, 'request')}
      />
    </PhoneGate>
  );
}

function RequestForm({
  services,
  places,
  districts,
  limit,
}: {
  services: ServicesOptions;
  places: PlacesOptions;
  districts: readonly District[];
  limit: number;
}): ReactNode {
  const { t, locale } = useI18n();
  const router = useRouter();
  const session = useSession();
  const message = useFieldMessage();
  const create = useCreateRequest();
  const draft = useDraft<RequestFormValues>(
    session.data?.user?.id ? `awez.draft.${session.data.user.id}.request` : null,
  );
  const [slots, setSlots] = useState<PhotoSlot[]>(() => [...(draft.opened?.photos.photos ?? [])]);
  const [restoredShown, setRestoredShown] = useState(draft.opened !== null);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<RequestFormValues, unknown, RequestFormBody>({
    resolver: zodResolver(requestSchema),
    defaultValues: draft.opened?.values ?? emptyValues,
  });
  const errors = form.formState.errors;
  const area = useWatch({ control: form.control, name: 'area' });
  const typed = useWatch({ control: form.control, name: 'body' });

  useKeepDraft(form, draft, { photos: slots }, true);

  const send = form.handleSubmit((body) => {
    setLeftover([]);
    create.mutate(
      // The trade and the category come from the API's own options.
      { ...body, photos: photoIds(slots) } as RequestBody,
      {
        onSuccess: (created) => {
          draft.clear();
          announce(t('requests.sent'));
          router.push(created.id ? `/requests/${created.id}` : '/requests?tab=mine');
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
      <p className="text-muted">{t('requests.newLead')}</p>
      {restoredShown ? <DraftRestored droppedPhotos={draft.droppedPhotos} onStartOver={startOver} /> : null}
      <Section>
        <Controller
          control={form.control}
          name="area"
          render={({ field }) => (
            <ChoiceChips
              label={t('requests.areaLabel')}
              choices={areaOrder.map((value) => ({ value, label: t(`requests.areas.${value}`) }))}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.area)}
            />
          )}
        />
        {area === 'services' ? (
          <Controller
            control={form.control}
            name="trade_id"
            render={({ field }) => (
              <ChoiceChips
                label={t('requests.tradeLabel')}
                hint={t('requests.tradePick')}
                choices={choicesOf(services.trades, locale)}
                value={field.value}
                onChange={field.onChange}
                error={message(errors.trade_id)}
              />
            )}
          />
        ) : null}
        {area === 'places' ? (
          <Controller
            control={form.control}
            name="place_category_id"
            render={({ field }) => (
              <ChoiceChips
                label={t('requests.categoryLabel')}
                hint={t('requests.categoryPick')}
                choices={choicesOf(places.categories, locale)}
                value={field.value}
                onChange={field.onChange}
                error={message(errors.place_category_id)}
              />
            )}
          />
        ) : null}
      </Section>
      <Section>
        <TextArea
          label={t('requests.bodyLabel')}
          placeholder={t('requests.bodyPlaceholder')}
          hint={`${t('requests.noContact')} ${t('requests.bodyCount', { count: formatNumber(typed.trim().length, localeOf(locale)) })}`}
          maxLength={1000}
          error={message(errors.body)}
          {...form.register('body')}
        />
        <TextField
          label={t('requests.budgetLabel')}
          placeholder={t('requests.budgetPlaceholder')}
          inputMode="decimal"
          error={message(errors.budget)}
          {...form.register('budget')}
        />
      </Section>
      <Section>
        <PhotoPicker label={t('photos.label')} limit={limit} slots={slots} onChange={setSlots} />
      </Section>
      <Section>
        <p className="text-sm text-muted">{t('requests.whereHint')}</p>
        <Controller
          control={form.control}
          name="district_id"
          render={({ field }) => (
            <DistrictPicker
              districts={districts}
              value={field.value === '' ? null : field.value}
              onChange={(id) => field.onChange(id ?? '')}
              label={t('requests.district')}
            />
          )}
        />
        {errors.district_id ? <ErrorNote>{message(errors.district_id)}</ErrorNote> : null}
        <Controller
          control={form.control}
          name="location"
          render={({ field }) => (
            <LocationPicker
              label={t('location.label')}
              hint={t('location.hint')}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.location as FieldError | undefined)}
            />
          )}
        />
      </Section>
      <SendProblem error={create.error} leftover={leftover} />
      {create.error && limitCodes.has(create.error.code) ? (
        <LinkButton look="outline" href="/requests?tab=mine">
          {t('requests.toMine')}
        </LinkButton>
      ) : null}
      <SendButtons
        creating={false}
        busy={create.isPending}
        uploading={isUploading(slots)}
        sendLabel={t('requests.send')}
      />
    </form>
  );
}
