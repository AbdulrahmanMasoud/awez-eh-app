'use client';

import type { ApiError, PlaceBody, PlaceChange, PlacePage, PlacesOptions } from '@awez/api';
import { useAppConfig, useMyListing, usePlacesOptions, useSavePlace, useSetPlaceHours } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type PlaceFormBody,
  type PlaceFormValues,
  type Shift,
  changedFields,
  hoursSchema,
  placeSchema,
} from '@awez/logic';
import { type ReactNode, useState } from 'react';
import { Controller, type FieldError, useForm, useWatch } from 'react-hook-form';

import { DistrictPicker } from '@/components/district-picker';
import { Button } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { useDraft } from '@/lib/publish/draft';
import { choicesOf, photoLimit } from '@/lib/publish/options';
import { type PhotoSlot, isUploading, photoIds, slotsOf } from '@/lib/publish/photos';
import { useSession } from '@/lib/session';
import { useFieldMessage } from '@/lib/use-field-message';

import { ChoiceChips, Section, Switch, TextArea } from './fields';
import { HoursEditor, hourErrors } from './hours-editor';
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
import { PlaceItems, PlaceOffers } from './place-extras';

const fields = [
  'name',
  'description',
  'category_id',
  'district_id',
  'address_note',
  'location',
  'phone',
  'whatsapp',
  'delivers',
] as const;

type Values = PlaceFormValues;

/** The parent of a category of the tree: itself when it is a parent. */
function parentOf(options: PlacesOptions, categoryId: string): string {
  const parent = (options.categories ?? []).find(
    (category) => category.id === categoryId || (category.children ?? []).some((child) => child.id === categoryId),
  );

  return parent?.id ?? '';
}

const emptyValues: Values = {
  name: '',
  description: '',
  category_id: '',
  district_id: '',
  address_note: '',
  location: null,
  phone: '',
  whatsapp: '',
  delivers: false,
  logo: null,
  cover: null,
  photos: [],
  hours: [],
};

function placeValues(place: PlacePage): Values {
  const { lat, lng } = place.location ?? {};
  const category = place.category;

  return {
    name: place.name ?? '',
    description: place.description ?? '',
    category_id: category?.id ?? '',
    district_id: place.district?.id ?? '',
    address_note: place.address_note ?? '',
    location: typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null,
    phone: place.phone ?? '',
    whatsapp: place.whatsapp ?? '',
    delivers: place.delivers ?? false,
    logo: place.logo?.id ?? null,
    cover: place.cover?.id ?? null,
    photos: [],
    hours: (place.hours ?? []).map((shift) => ({
      weekday: shift.weekday ?? 0,
      opens_at: shift.opens_at ?? '',
      closes_at: shift.closes_at ?? '',
    })),
  };
}

function withoutHours(body: PlaceFormBody | undefined): Record<string, unknown> {
  if (body === undefined) {
    return {};
  }

  const { hours: _week, ...rest } = body;

  return rest;
}

const single = (photo: { id?: string } | null | undefined): PhotoSlot[] =>
  photo?.id === undefined ? [] : slotsOf([photo]);

export function AddPlace(): ReactNode {
  const { locale } = useI18n();
  const options = usePlacesOptions(locale);
  const config = useAppConfig(locale);

  if (options.isPending || config.isPending) {
    return <FormSkeleton />;
  }

  if (options.isError) {
    return <LoadFailed error={options.error} retry={() => void options.refetch()} />;
  }

  return (
    <PhoneGate>
      <PlaceForm options={options.data} limit={photoLimit(config.data, 'place')} />
    </PhoneGate>
  );
}

/** `/me/listings/places/[id]`: the place's fields, then its hours, items and offers. */
export function EditPlace({ id }: { id: string }): ReactNode {
  const { locale, t } = useI18n();
  const options = usePlacesOptions(locale);
  const config = useAppConfig(locale);
  const listing = useMyListing('places', id);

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

  return (
    <div className="flex flex-col gap-6">
      <PlaceForm options={options.data} limit={photoLimit(config.data, 'place')} place={listing.data} />
      <PlaceHours placeId={id} hours={placeValues(listing.data).hours} />
      <PlaceItems placeId={id} />
      <PlaceOffers placeId={id} />
    </div>
  );
}

function PlaceForm({ options, limit, place }: { options: PlacesOptions; limit: number; place?: PlacePage }): ReactNode {
  const { t, locale } = useI18n();
  const session = useSession();
  const message = useFieldMessage();
  const save = useSavePlace();
  const after = useAfterSave();
  const creating = place === undefined;
  const draft = useDraft<Values>(
    creating && session.data?.user?.id ? `awez.draft.${session.data.user.id}.place` : null,
  );
  const opened = place === undefined ? (draft.opened?.values ?? emptyValues) : placeValues(place);
  const [photos, setPhotos] = useState<PhotoSlot[]>(() =>
    place === undefined ? [...(draft.opened?.photos.photos ?? [])] : slotsOf(place.photos),
  );
  const [logo, setLogo] = useState<PhotoSlot[]>(() =>
    place === undefined ? [...(draft.opened?.photos.logo ?? [])] : single(place.logo),
  );
  const [cover, setCover] = useState<PhotoSlot[]>(() =>
    place === undefined ? [...(draft.opened?.photos.cover ?? [])] : single(place.cover),
  );
  const [restoredShown, setRestoredShown] = useState(draft.opened !== null);
  const [leftover, setLeftover] = useState<string[]>([]);
  const [shiftErrors, setShiftErrors] = useState<Record<number, string>>({});
  const form = useForm<Values, unknown, PlaceFormBody>({
    resolver: zodResolver(placeSchema),
    defaultValues: opened,
  });
  const errors = form.formState.errors;
  const parentId = parentOf(options, useWatch({ control: form.control, name: 'category_id' }));
  const parent = (options.categories ?? []).find((category) => category.id === parentId);
  const [before] = useState(() =>
    place === undefined
      ? {}
      : withoutHours(placeSchema.safeParse({ ...opened, photos: photoIds(slotsOf(place.photos)) }).data),
  );

  useKeepDraft(form, draft, { photos, logo, cover }, creating);

  const send = (intent: 'send' | 'draft') =>
    form.handleSubmit((body) => {
      const full = {
        ...body,
        photos: photoIds(photos),
        logo: photoIds(logo)[0] ?? null,
        cover: photoIds(cover)[0] ?? null,
      };

      setLeftover([]);
      setShiftErrors({});

      const onError = (error: ApiError): void => {
        setShiftErrors(hourErrors(error.errors));
        setLeftover(
          spreadApiErrors(error, form.setError, fields, { lat: 'location', lng: 'location' }).filter(
            (text) => !Object.values(hourErrors(error.errors)).includes(text),
          ),
        );
      };

      if (place === undefined) {
        save.mutate(
          // The category comes from the API's own options (`GET /places/options`).
          { body: { ...full, submit: intent === 'send' } as PlaceBody },
          {
            onSuccess: () => {
              draft.clear();
              after(intent === 'send' ? 'sent' : 'draft', 'places');
            },
            onError,
          },
        );

        return;
      }

      // The week of a place that exists is saved on its own, below the form.
      const { hours: _week, ...placeFields } = full;
      const change = changedFields(placeFields, before);

      if (Object.keys(change).length === 0) {
        setLeftover([t('publish.nothingChanged')]);

        return;
      }

      save.mutate(
        { id: place.id ?? '', body: change as PlaceChange },
        { onSuccess: () => after('changed', 'places'), onError },
      );
    });

  const startOver = (): void => {
    draft.clear();
    form.reset(emptyValues);
    setPhotos([]);
    setLogo([]);
    setCover([]);
    setRestoredShown(false);
  };

  return (
    <form noValidate onSubmit={send('send')} className="flex flex-col gap-4">
      {restoredShown ? <DraftRestored droppedPhotos={draft.droppedPhotos} onStartOver={startOver} /> : null}
      <Section>
        <TextField label={t('placeForm.name')} error={message(errors.name)} {...form.register('name')} />
        <Controller
          control={form.control}
          name="category_id"
          render={({ field }) => (
            <ChoiceChips
              label={t('placeForm.category')}
              choices={choicesOf(options.categories, locale)}
              value={parentOf(options, field.value)}
              onChange={field.onChange}
              error={message(errors.category_id)}
            />
          )}
        />
        {parent?.children && parent.children.length > 0 ? (
          <Controller
            control={form.control}
            name="category_id"
            render={({ field }) => (
              <ChoiceChips
                label={`${t('placeForm.subcategory')} ${t('publish.optional')}`}
                choices={[
                  { value: parent.id ?? '', label: t('placeForm.anySubcategory') },
                  ...choicesOf(parent.children, locale),
                ]}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        ) : null}
        <TextArea
          label={`${t('placeForm.description')} ${t('publish.optional')}`}
          error={message(errors.description)}
          {...form.register('description')}
        />
      </Section>
      <Section>
        <div className="grid grid-cols-2 gap-3">
          <PhotoPicker label={t('placeForm.logo')} limit={1} slots={logo} onChange={setLogo} />
          <PhotoPicker label={t('placeForm.cover')} limit={1} slots={cover} onChange={setCover} />
        </div>
        <PhotoPicker label={t('photos.label')} limit={limit} slots={photos} onChange={setPhotos} />
      </Section>
      <Section>
        <TextField
          label={`${t('placeForm.phone')} ${t('publish.optional')}`}
          type="tel"
          dir="ltr"
          hint={t('placeForm.phoneHint')}
          error={message(errors.phone)}
          {...form.register('phone')}
        />
        <TextField
          label={`${t('placeForm.whatsapp')} ${t('publish.optional')}`}
          type="tel"
          dir="ltr"
          error={message(errors.whatsapp)}
          {...form.register('whatsapp')}
        />
        <Switch label={t('placeForm.delivers')} {...form.register('delivers')} />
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
              label={t('placeForm.district')}
            />
          )}
        />
        {errors.district_id ? <ErrorNote>{message(errors.district_id)}</ErrorNote> : null}
        <TextField
          label={`${t('placeForm.addressNote')} ${t('publish.optional')}`}
          error={message(errors.address_note)}
          {...form.register('address_note')}
        />
        <Controller
          control={form.control}
          name="location"
          render={({ field }) => (
            <LocationPicker
              label={t('location.label')}
              exact
              value={field.value}
              onChange={field.onChange}
              error={message(errors.location as FieldError | undefined)}
            />
          )}
        />
      </Section>
      {creating ? (
        <Section title={t('placeForm.hours')}>
          <Controller
            control={form.control}
            name="hours"
            render={({ field }) => <HoursEditor value={field.value} onChange={field.onChange} errors={shiftErrors} />}
          />
        </Section>
      ) : null}
      {creating ? (
        <>
          <p className="text-sm text-muted">{t('placeForm.manageAfterCreate')}</p>
          <ReviewNotice />
        </>
      ) : null}
      <SendProblem error={save.error} leftover={leftover} />
      <SendButtons
        creating={creating}
        busy={save.isPending}
        uploading={isUploading([...photos, ...logo, ...cover])}
        onDraft={() => void send('draft')()}
      />
    </form>
  );
}

/** The week of a place that exists: saved on its own (`PUT /places/{id}/hours`), never reviewed. */
function PlaceHours({ placeId, hours }: { placeId: string; hours: Shift[] }): ReactNode {
  const { t } = useI18n();
  const save = useSetPlaceHours(placeId);
  const [value, setValue] = useState<Shift[]>(hours);
  const [problem, setProblem] = useState<string | null>(null);
  const [shiftErrors, setShiftErrors] = useState<Record<number, string>>({});

  return (
    <Section title={t('placeForm.hours')}>
      <HoursEditor value={value} onChange={setValue} errors={shiftErrors} />
      {problem ? <ErrorNote>{problem}</ErrorNote> : null}
      {save.isSuccess ? <StatusNote>{t('placeForm.hoursSaved')}</StatusNote> : null}
      <Button
        disabled={save.isPending}
        onClick={() => {
          const parsed = hoursSchema.safeParse({ hours: value });

          setShiftErrors({});

          if (!parsed.success) {
            setProblem(t('form.timeRequired'));

            return;
          }

          setProblem(null);
          save.mutate(parsed.data, {
            onError: (error) => {
              setShiftErrors(hourErrors(error.errors));
              setProblem(error.message || t('state.errorFallback'));
            },
          });
        }}
      >
        {t(save.isPending ? 'state.saving' : 'placeForm.saveHours')}
      </Button>
    </Section>
  );
}
