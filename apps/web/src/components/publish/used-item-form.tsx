'use client';

import type { ApiError, MarketplaceOptions, UsedItem, UsedItemBody, UsedItemChange } from '@awez/api';
import { useAppConfig, useMarketplaceOptions, useMyListing, useSaveUsedItem } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type UsedItemFormBody,
  type UsedItemFormValues,
  changedFields,
  poundsText,
  usedItemSchema,
} from '@awez/logic';
import { type ReactNode, useState } from 'react';
import { Controller, type FieldError, useForm } from 'react-hook-form';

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
  LoadFailed,
  PhoneGate,
  ReviewNotice,
  SendButtons,
  SendProblem,
  useAfterSave,
  useKeepDraft,
} from './kit';
import { LocationPicker } from './location-picker';
import { PhotoPicker } from './photo-picker';

const fields = [
  'category',
  'title',
  'description',
  'price',
  'negotiable',
  'condition',
  'district_id',
  'location',
] as const;

const emptyValues: UsedItemFormValues = {
  category: '',
  title: '',
  description: '',
  price: '',
  negotiable: false,
  condition: '',
  district_id: '',
  location: null,
  photos: [],
};

export function usedItemValues(item: UsedItem): UsedItemFormValues {
  const { lat, lng } = item.location ?? {};

  return {
    category: item.category ?? '',
    title: item.title ?? '',
    description: item.description ?? '',
    price: poundsText(item.price),
    negotiable: item.negotiable ?? false,
    condition: item.condition ?? '',
    district_id: item.district?.id ?? '',
    location: typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null,
    photos: [],
  };
}

/** `/add/used`: something second-hand to sell. */
export function AddUsedItem(): ReactNode {
  const { locale } = useI18n();
  const options = useMarketplaceOptions(locale);
  const config = useAppConfig(locale);

  if (options.isPending || config.isPending) {
    return <FormSkeleton />;
  }

  if (options.isError) {
    return <LoadFailed error={options.error} retry={() => void options.refetch()} />;
  }

  return (
    <PhoneGate>
      <UsedItemForm options={options.data} limit={photoLimit(config.data, 'used_item')} />
    </PhoneGate>
  );
}

/** `/me/listings/used-items/[id]`. */
export function EditUsedItem({ id }: { id: string }): ReactNode {
  const { locale, t } = useI18n();
  const options = useMarketplaceOptions(locale);
  const config = useAppConfig(locale);
  const listing = useMyListing('used-items', id);

  if (options.isPending || config.isPending || listing.isPending) {
    return <FormSkeleton />;
  }

  if (listing.isError && listing.error.isNotFound) {
    return <ErrorNote>{t('publish.notYours')}</ErrorNote>;
  }

  if (options.isError || listing.isError) {
    return (
      <LoadFailed
        error={(options.error ?? listing.error) as ApiError}
        retry={() => {
          void options.refetch();
          void listing.refetch();
        }}
      />
    );
  }

  return <UsedItemForm options={options.data} limit={photoLimit(config.data, 'used_item')} item={listing.data} />;
}

function UsedItemForm({
  options,
  limit,
  item,
}: {
  options: MarketplaceOptions;
  limit: number;
  item?: UsedItem;
}): ReactNode {
  const { t, locale } = useI18n();
  const session = useSession();
  const message = useFieldMessage();
  const save = useSaveUsedItem();
  const after = useAfterSave();
  const creating = item === undefined;
  const draft = useDraft<UsedItemFormValues>(
    creating && session.data?.user?.id ? `awez.draft.${session.data.user.id}.used` : null,
  );
  const opened = item === undefined ? (draft.opened?.values ?? emptyValues) : usedItemValues(item);
  const [slots, setSlots] = useState<PhotoSlot[]>(() =>
    item === undefined ? [...(draft.opened?.photos.photos ?? [])] : slotsOf(item.photos),
  );
  const [restoredShown, setRestoredShown] = useState(draft.opened !== null);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<UsedItemFormValues, unknown, UsedItemFormBody>({
    resolver: zodResolver(usedItemSchema),
    defaultValues: opened,
  });
  const errors = form.formState.errors;
  const [before] = useState(() =>
    item === undefined
      ? {}
      : (usedItemSchema.safeParse({ ...opened, photos: photoIds(slotsOf(item.photos)) }).data ?? {}),
  );
  const prohibited = new Intl.ListFormat(locale, { type: 'conjunction' }).format(
    (options.prohibited_items ?? []).flatMap((entry) => {
      const name = locale === 'en' ? entry.name_en : entry.name_ar;

      return name === undefined ? [] : [name];
    }),
  );

  useKeepDraft(form, draft, { photos: slots }, creating);

  const send = (intent: 'send' | 'draft') =>
    form.handleSubmit((body) => {
      const full = { ...body, photos: photoIds(slots) };

      setLeftover([]);

      const onError = (error: ApiError): void => {
        setLeftover(spreadApiErrors(error, form.setError, fields, { lat: 'location', lng: 'location' }));
      };

      if (item === undefined) {
        save.mutate(
          // The enums' values come from the API's own options (`GET /marketplace/options`).
          { body: { ...full, submit: intent === 'send' } as UsedItemBody },
          {
            onSuccess: () => {
              draft.clear();
              after(intent === 'send' ? 'sent' : 'draft', 'used-items');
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
        { id: item.id ?? '', body: change as UsedItemChange },
        { onSuccess: () => after('changed', 'used-items'), onError },
      );
    });

  const startOver = (): void => {
    draft.clear();
    form.reset(emptyValues);
    setSlots([]);
    setRestoredShown(false);
  };

  return (
    <form noValidate onSubmit={send('send')} className="flex flex-col gap-4">
      {restoredShown ? <DraftRestored droppedPhotos={draft.droppedPhotos} onStartOver={startOver} /> : null}
      <Section>
        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <ChoiceChips
              label={t('usedForm.category')}
              choices={choicesOf(options.categories, locale)}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.category)}
            />
          )}
        />
        {prohibited ? <p className="text-xs text-muted">{t('usedForm.prohibited', { items: prohibited })}</p> : null}
      </Section>
      <Section>
        <PhotoPicker label={t('photos.label')} limit={limit} slots={slots} onChange={setSlots} />
      </Section>
      <Section title={t('publish.details')}>
        <TextField
          label={t('usedForm.title')}
          placeholder={t('usedForm.titlePlaceholder')}
          error={message(errors.title)}
          {...form.register('title')}
        />
        <TextField
          label={t('usedForm.price')}
          inputMode="decimal"
          error={message(errors.price)}
          {...form.register('price')}
        />
        <Switch label={t('usedForm.negotiable')} {...form.register('negotiable')} />
        <Controller
          control={form.control}
          name="condition"
          render={({ field }) => (
            <ChoiceChips
              label={t('usedForm.condition')}
              choices={choicesOf(options.conditions, locale)}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.condition)}
            />
          )}
        />
        <TextArea
          label={t('usedForm.description')}
          placeholder={t('usedForm.descriptionPlaceholder')}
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
              label={t('usedForm.district')}
            />
          )}
        />
        {errors.district_id ? <ErrorNote>{message(errors.district_id)}</ErrorNote> : null}
        <Controller
          control={form.control}
          name="location"
          render={({ field }) => (
            <LocationPicker
              label={t('usedForm.locationOptional')}
              hint={`${t('location.hint')} ${t('usedForm.locationWhy')}`}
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
