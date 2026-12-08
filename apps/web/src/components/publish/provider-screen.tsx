'use client';

import type { ApiError, MyProvider, Photo, ProviderBody, ProviderChange, ServicesOptions } from '@awez/api';
import { useAppConfig, useMyProvider, useProviderAction, useSaveProvider, useServicesOptions } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type ProviderFormBody,
  type ProviderFormValues,
  type ProviderLimits,
  changedFields,
  poundsText,
  providerSchema,
} from '@awez/logic';
import { BadgeCheck, Plus, Siren, Star, X } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Controller, type FieldError, useFieldArray, useForm, useWatch } from 'react-hook-form';

import { DistrictPicker } from '@/components/district-picker';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { choicesOf, photoLimit } from '@/lib/publish/options';
import { type PhotoSlot, isUploading, photoIds, slotsOf } from '@/lib/publish/photos';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';

import { ChoiceChips, ManyChips, Section, TextArea } from './fields';
import { FormSkeleton, LoadFailed, PhoneGate, ReviewNotice, SendButtons, SendProblem } from './kit';
import { MoveButtons, StatusTag } from './listing-status';
import { LocationPicker } from './location-picker';
import { PhotoPicker } from './photo-picker';
import { Verification } from './verification';

const fields = [
  'display_name',
  'bio',
  'trade_ids',
  'primary_trade_id',
  'prices',
  'district_id',
  'location',
  'service_radius_km',
  'years_experience',
] as const;

/** An amount the API sends as `{ amount, currency }`, or nothing. */
function amountText(value: unknown): string {
  return typeof value === 'object' && value !== null && 'amount' in value && typeof value.amount === 'string'
    ? poundsText({ amount: value.amount })
    : '';
}

function providerValues(provider: MyProvider): ProviderFormValues {
  const { lat, lng } = provider.location ?? {};
  const trades = provider.trades ?? [];

  return {
    display_name: provider.display_name ?? '',
    bio: provider.bio ?? '',
    trade_ids: trades.flatMap((trade) => (trade.id === undefined ? [] : [trade.id])),
    primary_trade_id: trades.find((trade) => trade.is_primary)?.id ?? trades[0]?.id ?? '',
    prices: (provider.prices ?? []).map((line) => ({
      label: line.label ?? '',
      price_from: amountText(line.price_from),
      price_to: amountText(line.price_to),
      unit: line.unit ?? '',
    })),
    district_id: provider.district?.id ?? '',
    location: typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null,
    service_radius_km: provider.service_radius_km === undefined ? '' : String(provider.service_radius_km),
    years_experience:
      provider.years_experience === undefined || provider.years_experience === null
        ? ''
        : String(provider.years_experience),
    avatar: null,
    work_photos: [],
  };
}

const emptyValues: ProviderFormValues = {
  display_name: '',
  bio: '',
  trade_ids: [],
  primary_trade_id: '',
  prices: [],
  district_id: '',
  location: null,
  service_radius_km: '5',
  years_experience: '',
  avatar: null,
  work_photos: [],
};

/** The API's limits; one it did not give sets none here (the API still checks). */
function limitsOf(options: ServicesOptions): ProviderLimits {
  const radius = options.limits?.service_radius_km;

  return {
    trades: options.limits?.trades ?? Number.POSITIVE_INFINITY,
    radius: { min: radius?.min ?? 0, max: radius?.max ?? Number.POSITIVE_INFINITY },
  };
}

/** `/me/provider`: become a craftsman, or the profile with its status, moves, form and badge. */
export function ProviderScreen(): ReactNode {
  const { locale } = useI18n();
  const provider = useMyProvider();
  const options = useServicesOptions(locale);
  const config = useAppConfig(locale);

  if (provider.isPending || options.isPending || config.isPending) {
    return <FormSkeleton />;
  }

  if (provider.isError || options.isError) {
    return (
      <LoadFailed
        error={(provider.error ?? options.error) as ApiError}
        retry={() => {
          void provider.refetch();
          void options.refetch();
        }}
      />
    );
  }

  const limit = photoLimit(config.data, 'provider_work');

  if (provider.data === null) {
    return (
      <PhoneGate>
        <ProviderForm options={options.data} limit={limit} />
      </PhoneGate>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ProviderStatus provider={provider.data} />
      {provider.data.editable === false ? null : (
        <ProviderForm options={options.data} limit={limit} provider={provider.data} />
      )}
      <Verification provider={provider.data} />
    </div>
  );
}

function ProviderStatus({ provider }: { provider: MyProvider }): ReactNode {
  const { t } = useI18n();
  const act = useProviderAction();

  return (
    <Section title={t('providerForm.status')}>
      <div className="flex items-center gap-2">
        <StatusTag status={provider.status} />
        {provider.verified ? (
          <span className="flex items-center gap-1 text-sm text-green-dark">
            <BadgeCheck aria-hidden="true" className="size-4" />
            {t('listing.status.verified')}
          </span>
        ) : null}
      </div>
      {provider.rejection_reason ? (
        <p className="text-sm text-danger">{t('listing.rejected', { reason: provider.rejection_reason })}</p>
      ) : null}
      <MoveButtons
        allowed={provider.allowed_actions}
        busy={act.isPending}
        archiveTitle={t('providerForm.archiveTitle')}
        archiveBody={t('providerForm.archiveBody')}
        onMove={(move) => {
          if (move === 'submit' || move === 'pause' || move === 'resume' || move === 'archive') {
            act.mutate(move);
          }
        }}
      />
      {act.isError ? <ErrorNote>{act.error.message || t('state.errorFallback')}</ErrorNote> : null}
      {provider.status === 'published' ? (
        <div className="grid grid-cols-2 gap-2">
          <LinkButton look="outline" href="/me/provider/urgent">
            <Siren aria-hidden="true" className="size-4.5" />
            {t('providerMode.link')}
          </LinkButton>
          <LinkButton look="outline" href="/me/provider/reviews">
            <Star aria-hidden="true" className="size-4.5" />
            {t('providerMode.reviewsLink')}
          </LinkButton>
        </div>
      ) : null}
    </Section>
  );
}

function ProviderForm({
  options,
  limit,
  provider,
}: {
  options: ServicesOptions;
  limit: number;
  provider?: MyProvider;
}): ReactNode {
  const { t, locale } = useI18n();
  const message = useFieldMessage();
  const save = useSaveProvider();
  const creating = provider === undefined;
  const limits = useMemo(() => limitsOf(options), [options]);
  const schema = useMemo(() => providerSchema(limits), [limits]);
  const opened = provider === undefined ? emptyValues : providerValues(provider);
  const [avatar, setAvatar] = useState<PhotoSlot[]>(() =>
    provider?.avatar?.thumb_url
      ? [{ key: 'current', preview: provider.avatar.thumb_url, state: 'ready', progress: 100, fresh: false }]
      : [],
  );
  const [work, setWork] = useState<PhotoSlot[]>(() => slotsOf((provider?.work_photos ?? []) as Photo[]));
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<ProviderFormValues, unknown, ProviderFormBody>({
    resolver: zodResolver(schema),
    defaultValues: opened,
  });
  const prices = useFieldArray({ control: form.control, name: 'prices' });
  const errors = form.formState.errors;
  const tradeIds = useWatch({ control: form.control, name: 'trade_ids' });
  const trades = choicesOf(options.trades, locale);
  const [before] = useState(() =>
    provider === undefined
      ? {}
      : (schema.safeParse({ ...opened, work_photos: photoIds(slotsOf((provider.work_photos ?? []) as Photo[])) })
          .data ?? {}),
  );

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((body) => {
        // The picture is sent only when it changed: a new upload, or none (removed).
        const picture = avatar[0];
        const avatarChange = picture?.key === 'current' ? {} : { avatar: picture?.id ?? null };
        const full = { ...body, work_photos: photoIds(work) };
        const { avatar: _unused, ...rest } = full;
        const onError = (error: ApiError): void => {
          setLeftover(spreadApiErrors(error, form.setError, fields, { lat: 'location', lng: 'location' }));
        };

        setLeftover([]);

        if (provider === undefined) {
          save.mutate(
            // Trades and units come from the API's own options (`GET /services/options`).
            { create: true, body: { ...rest, ...avatarChange, submit: true } as ProviderBody },
            { onSuccess: () => announce(t('publish.sentTitle')), onError },
          );

          return;
        }

        const change = { ...changedFields(rest, before), ...avatarChange };

        if (Object.keys(change).length === 0) {
          setLeftover([t('publish.nothingChanged')]);

          return;
        }

        save.mutate(
          { create: false, body: change as ProviderChange },
          { onSuccess: () => announce(t('publish.changesSaved')), onError },
        );
      })}
      className="flex flex-col gap-4"
    >
      {creating ? (
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">{t('providerForm.becomeTitle')}</h2>
          <p className="text-sm text-muted">{t('providerForm.becomeLead')}</p>
        </div>
      ) : null}
      <Section>
        <PhotoPicker label={t('providerForm.avatar')} limit={1} slots={avatar} onChange={setAvatar} />
        <TextField
          label={t('providerForm.displayName')}
          placeholder={t('providerForm.displayNamePlaceholder')}
          error={message(errors.display_name)}
          {...form.register('display_name')}
        />
        <Controller
          control={form.control}
          name="trade_ids"
          render={({ field }) => (
            <ManyChips
              label={t('providerForm.trades')}
              hint={t('providerForm.tradesHint', { limit: limits.trades })}
              choices={trades}
              values={field.value}
              onChange={(values) => {
                field.onChange(values);

                const primary = form.getValues('primary_trade_id');

                if (!values.includes(primary)) {
                  form.setValue('primary_trade_id', values[0] ?? '');
                }
              }}
              error={message(errors.trade_ids as FieldError | undefined)}
            />
          )}
        />
        {tradeIds.length > 1 ? (
          <Controller
            control={form.control}
            name="primary_trade_id"
            render={({ field }) => (
              <ChoiceChips
                label={t('providerForm.primaryTrade')}
                choices={trades.filter((trade) => tradeIds.includes(trade.value))}
                value={field.value}
                onChange={field.onChange}
                error={message(errors.primary_trade_id)}
              />
            )}
          />
        ) : errors.primary_trade_id ? (
          <ErrorNote>{message(errors.primary_trade_id)}</ErrorNote>
        ) : null}
        <TextArea
          label={`${t('providerForm.bio')} ${t('publish.optional')}`}
          error={message(errors.bio)}
          {...form.register('bio')}
        />
        <TextField
          label={`${t('providerForm.years')} ${t('publish.optional')}`}
          inputMode="numeric"
          error={message(errors.years_experience)}
          {...form.register('years_experience')}
        />
      </Section>
      <Section title={t('providerForm.prices')}>
        <p className="text-xs text-muted">{t('providerForm.pricesHint')}</p>
        {prices.fields.map((line, index) => (
          <fieldset key={line.id} className="flex flex-col gap-2 rounded-md border border-line p-3">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <TextField
                  label={t('providerForm.priceLabel')}
                  error={message(errors.prices?.[index]?.label)}
                  {...form.register(`prices.${index}.label`)}
                />
              </div>
              <button
                type="button"
                onClick={() => prices.remove(index)}
                aria-label={t('providerForm.removePrice', { index: index + 1 })}
                className="mt-6 flex size-11 items-center justify-center rounded-full text-muted"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <TextField
                label={t('providerForm.priceFrom')}
                inputMode="decimal"
                error={message(errors.prices?.[index]?.price_from)}
                {...form.register(`prices.${index}.price_from`)}
              />
              <TextField
                label={t('providerForm.priceTo')}
                inputMode="decimal"
                error={message(errors.prices?.[index]?.price_to)}
                {...form.register(`prices.${index}.price_to`)}
              />
            </div>
            <Controller
              control={form.control}
              name={`prices.${index}.unit`}
              render={({ field }) => (
                <ChoiceChips
                  label={t('providerForm.priceUnit')}
                  choices={choicesOf(options.units, locale)}
                  value={field.value}
                  onChange={field.onChange}
                  error={message(errors.prices?.[index]?.unit)}
                />
              )}
            />
          </fieldset>
        ))}
        <Button
          look="outline"
          onClick={() =>
            prices.append({ label: '', price_from: '', price_to: '', unit: options.units?.[0]?.value ?? '' })
          }
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('providerForm.addPrice')}
        </Button>
      </Section>
      <Section>
        <PhotoPicker label={t('providerForm.workPhotos')} limit={limit} slots={work} onChange={setWork} />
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
              label={t('providerForm.district')}
            />
          )}
        />
        {errors.district_id ? <ErrorNote>{message(errors.district_id)}</ErrorNote> : null}
        <Controller
          control={form.control}
          name="location"
          render={({ field }) => (
            <LocationPicker
              label={t('providerForm.location')}
              value={field.value}
              onChange={field.onChange}
              error={message(errors.location as FieldError | undefined)}
            />
          )}
        />
        <TextField
          label={t('providerForm.radius')}
          type="number"
          inputMode="numeric"
          min={limits.radius.min}
          max={limits.radius.max}
          error={message(errors.service_radius_km)}
          {...form.register('service_radius_km')}
        />
      </Section>
      {creating ? <ReviewNotice /> : null}
      {save.isSuccess && !creating ? <StatusNote>{t('publish.changesSaved')}</StatusNote> : null}
      <SendProblem error={save.error} leftover={leftover} />
      <SendButtons
        creating={creating}
        busy={save.isPending}
        uploading={isUploading([...avatar, ...work])}
        {...(creating ? { sendLabel: t('providerForm.create') } : {})}
      />
    </form>
  );
}
