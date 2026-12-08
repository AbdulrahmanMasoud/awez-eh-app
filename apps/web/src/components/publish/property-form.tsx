'use client';

import type { ApiError, Property, PropertyBody, PropertyChange, RealEstateOptions } from '@awez/api';
import { useAppConfig, useMyListing, useRealEstateOptions, useSaveProperty } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type PropertyFormBody, type PropertyFormValues, changedFields, poundsText, propertySchema } from '@awez/logic';
import { type ReactNode, useState } from 'react';
import { Controller, type FieldError, useForm, useWatch } from 'react-hook-form';

import { DistrictPicker } from '@/components/district-picker';
import { ErrorNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { useDraft } from '@/lib/publish/draft';
import { choicesOf, photoLimit } from '@/lib/publish/options';
import { type PhotoSlot, isUploading, photoIds, slotsOf } from '@/lib/publish/photos';
import { useSession } from '@/lib/session';
import { useFieldMessage } from '@/lib/use-field-message';

import { ChoiceChips, Section, Switch, TextArea } from './fields';
import {
  DraftRestored,
  FormSkeleton,
  useKeepDraft,
  LoadFailed,
  PhoneGate,
  ReviewNotice,
  SendButtons,
  SendProblem,
  useAfterSave,
} from './kit';
import { LocationPicker } from './location-picker';
import { PhotoPicker } from './photo-picker';

const fields = [
  'purpose',
  'rent_period',
  'type',
  'title',
  'description',
  'price',
  'area_m2',
  'bedrooms',
  'bathrooms',
  'floor',
  'furnished',
  'finishing',
  'district_id',
  'address_note',
  'location',
] as const;

function emptyValues(purpose: string): PropertyFormValues {
  return {
    purpose,
    rent_period: '',
    type: '',
    title: '',
    description: '',
    price: '',
    area_m2: '',
    bedrooms: '',
    bathrooms: '',
    floor: '',
    furnished: false,
    finishing: '',
    district_id: '',
    address_note: '',
    location: null,
    photos: [],
  };
}

const text = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value));

/** A property as its edit form opens. */
export function propertyValues(property: Property): PropertyFormValues {
  const { lat, lng } = property.location ?? {};

  return {
    purpose: property.purpose ?? '',
    rent_period: property.rent_period ?? '',
    type: property.type ?? '',
    title: property.title ?? '',
    description: property.description ?? '',
    price: poundsText(property.price),
    area_m2: text(property.area_m2),
    bedrooms: text(property.bedrooms),
    bathrooms: text(property.bathrooms),
    floor: text(property.floor),
    furnished: property.furnished ?? false,
    finishing: property.finishing ?? '',
    district_id: property.district?.id ?? '',
    address_note: property.address_note ?? '',
    location: typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null,
    photos: [],
  };
}

/** `/add/property?purpose=…`: a new property, sent to review or kept as a draft. */
export function AddProperty({ purpose }: { purpose: string }): ReactNode {
  const { locale } = useI18n();
  const options = useRealEstateOptions(locale);
  const config = useAppConfig(locale);

  if (options.isPending || config.isPending) {
    return <FormSkeleton />;
  }

  if (options.isError) {
    return <LoadFailed error={options.error} retry={() => void options.refetch()} />;
  }

  return (
    <PhoneGate>
      <PropertyForm options={options.data} limit={photoLimit(config.data, 'property')} purpose={purpose} />
    </PhoneGate>
  );
}

/** `/me/listings/properties/[id]`: the owner's property, changed field by field. */
export function EditProperty({ id }: { id: string }): ReactNode {
  const { locale, t } = useI18n();
  const options = useRealEstateOptions(locale);
  const config = useAppConfig(locale);
  const listing = useMyListing('properties', id);

  if (options.isPending || config.isPending || listing.isPending) {
    return <FormSkeleton />;
  }

  if (listing.isError && listing.error.isNotFound) {
    return <ErrorNote>{t('publish.notYours')}</ErrorNote>;
  }

  if (options.isError || listing.isError) {
    const failed = (options.error ?? listing.error) as ApiError;

    return (
      <LoadFailed
        error={failed}
        retry={() => {
          void options.refetch();
          void listing.refetch();
        }}
      />
    );
  }

  return <PropertyForm options={options.data} limit={photoLimit(config.data, 'property')} property={listing.data} />;
}

function PropertyForm({
  options,
  limit,
  purpose = 'sale',
  property,
}: {
  options: RealEstateOptions;
  limit: number;
  purpose?: string;
  property?: Property;
}): ReactNode {
  const { t, locale } = useI18n();
  const session = useSession();
  const message = useFieldMessage();
  const save = useSaveProperty();
  const after = useAfterSave();
  const creating = property === undefined;
  const draft = useDraft<PropertyFormValues>(
    creating && session.data?.user?.id ? `awez.draft.${session.data.user.id}.property` : null,
  );
  const opened = property === undefined ? (draft.opened?.values ?? emptyValues(purpose)) : propertyValues(property);
  const [slots, setSlots] = useState<PhotoSlot[]>(() =>
    property === undefined ? [...(draft.opened?.photos.photos ?? [])] : slotsOf(property.photos),
  );
  const [restoredShown, setRestoredShown] = useState(draft.opened !== null);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<PropertyFormValues, unknown, PropertyFormBody>({
    resolver: zodResolver(propertySchema),
    defaultValues: opened,
  });
  const errors = form.formState.errors;
  const chosenPurpose = useWatch({ control: form.control, name: 'purpose' });
  const [before] = useState(() =>
    property === undefined
      ? {}
      : (propertySchema.safeParse({ ...opened, photos: photoIds(slotsOf(property.photos)) }).data ?? {}),
  );

  useKeepDraft(form, draft, { photos: slots }, creating);

  const send = (intent: 'send' | 'draft') =>
    form.handleSubmit((body) => {
      const full = { ...body, photos: photoIds(slots) };

      setLeftover([]);

      const onError = (error: ApiError): void => {
        setLeftover(spreadApiErrors(error, form.setError, fields, { lat: 'location', lng: 'location' }));
      };

      if (property === undefined) {
        save.mutate(
          // The enums' values come from the API's own options (`GET /real-estate/options`).
          { body: { ...full, submit: intent === 'send' } as PropertyBody },
          {
            onSuccess: () => {
              draft.clear();
              after(intent === 'send' ? 'sent' : 'draft', 'properties');
            },
            onError,
          },
        );

        return;
      }

      const change = changedFields(full, before);

      if (Object.keys(change).length === 0) {
        setLeftover([t('publish.nothingChanged')]);

        return;
      }

      save.mutate(
        { id: property.id ?? '', body: change as PropertyChange },
        { onSuccess: () => after('changed', 'properties'), onError },
      );
    });

  const startOver = (): void => {
    draft.clear();
    form.reset(emptyValues(purpose));
    setSlots([]);
    setRestoredShown(false);
  };

  return (
    <form noValidate onSubmit={send('send')} className="flex flex-col gap-4">
      {restoredShown ? <DraftRestored droppedPhotos={draft.droppedPhotos} onStartOver={startOver} /> : null}
      <Section>
        <Controller
          control={form.control}
          name="purpose"
          render={({ field }) => (
            <ChoiceChips
              label={t('propertyForm.purpose')}
              choices={choicesOf(options.purposes, locale)}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.purpose)}
            />
          )}
        />
        {chosenPurpose === 'rent' ? (
          <Controller
            control={form.control}
            name="rent_period"
            render={({ field }) => (
              <ChoiceChips
                label={t('propertyForm.rentPeriod')}
                choices={choicesOf(options.rent_periods, locale)}
                value={field.value}
                onChange={field.onChange}
                error={message(errors.rent_period)}
              />
            )}
          />
        ) : null}
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <ChoiceChips
              label={t('propertyForm.type')}
              choices={choicesOf(options.types, locale)}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.type)}
            />
          )}
        />
      </Section>
      <Section>
        <PhotoPicker label={t('photos.label')} limit={limit} slots={slots} onChange={setSlots} />
      </Section>
      <Section title={t('publish.details')}>
        <TextField
          label={t('propertyForm.title')}
          placeholder={t('propertyForm.titlePlaceholder')}
          error={message(errors.title)}
          {...form.register('title')}
        />
        <TextField
          label={t(chosenPurpose === 'rent' ? 'propertyForm.priceRent' : 'propertyForm.price')}
          placeholder={t('propertyForm.pricePlaceholder')}
          inputMode="decimal"
          error={message(errors.price)}
          {...form.register('price')}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={t('propertyForm.area')}
            inputMode="numeric"
            error={message(errors.area_m2)}
            {...form.register('area_m2')}
          />
          <TextField
            label={`${t('propertyForm.floor')} ${t('publish.optional')}`}
            inputMode="numeric"
            hint={t('propertyForm.floorHint')}
            error={message(errors.floor)}
            {...form.register('floor')}
          />
          <TextField
            label={`${t('propertyForm.bedrooms')} ${t('publish.optional')}`}
            inputMode="numeric"
            error={message(errors.bedrooms)}
            {...form.register('bedrooms')}
          />
          <TextField
            label={`${t('propertyForm.bathrooms')} ${t('publish.optional')}`}
            inputMode="numeric"
            error={message(errors.bathrooms)}
            {...form.register('bathrooms')}
          />
        </div>
        <Controller
          control={form.control}
          name="finishing"
          render={({ field }) => (
            <ChoiceChips
              label={`${t('propertyForm.finishing')} ${t('publish.optional')}`}
              choices={choicesOf(options.finishings, locale)}
              value={field.value}
              onChange={(value) => field.onChange(value === field.value ? '' : value)}
              error={message(errors.finishing)}
            />
          )}
        />
        <Switch label={t('propertyForm.furnished')} {...form.register('furnished')} />
        <TextArea
          label={t('propertyForm.description')}
          placeholder={t('propertyForm.descriptionPlaceholder')}
          error={message(errors.description)}
          {...form.register('description')}
        />
      </Section>
      <Section>
        <Controller
          control={form.control}
          name="district_id"
          render={({ field }) => (
            <DistrictPicker
              districts={options.districts ?? []}
              value={field.value === '' ? null : field.value}
              onChange={(id) => field.onChange(id ?? '')}
              label={t('propertyForm.district')}
            />
          )}
        />
        {errors.district_id ? <ErrorNote>{message(errors.district_id)}</ErrorNote> : null}
        <TextField
          label={`${t('propertyForm.addressNote')} ${t('publish.optional')}`}
          placeholder={t('propertyForm.addressNotePlaceholder')}
          error={message(errors.address_note)}
          {...form.register('address_note')}
        />
        <Controller
          control={form.control}
          name="location"
          render={({ field }) => (
            <LocationPicker
              label={t('location.label')}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.location as FieldError | undefined)}
            />
          )}
        />
      </Section>
      {creating ? <ReviewNotice /> : null}
      <SendProblem error={save.error} leftover={leftover} />
      <SendButtons
        creating={creating}
        busy={save.isPending}
        uploading={isUploading(slots)}
        onDraft={() => void send('draft')()}
      />
    </form>
  );
}
