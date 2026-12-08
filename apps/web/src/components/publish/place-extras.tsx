'use client';

import type { PlaceItemBody, PlaceOfferBody } from '@awez/api';
import {
  useAddPlaceItem,
  useAddPlaceOffer,
  useDeletePlaceItem,
  useDeletePlaceOffer,
  usePlaceItems,
  usePlaceOffers,
  useUpdatePlaceItem,
} from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type ItemFormValues,
  type OfferFormValues,
  formatDate,
  formatMoney,
  itemSchema,
  offerSchema,
  parseInstant,
} from '@awez/logic';
import { Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Skeleton } from '@/components/skeleton';
import { Button } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { setApiErrors, zodResolver } from '@/lib/form';
import type { PhotoSlot } from '@/lib/publish/photos';
import { photoIds } from '@/lib/publish/photos';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';

import { Section, Switch } from './fields';
import { PhotoPicker } from './photo-picker';

const emptyItem: ItemFormValues = {
  name: '',
  section: '',
  description: '',
  price: '',
  is_available: true,
  photo: null,
};

/** The menu or shelf of an owner's place: add, mark available or not, delete. Never reviewed. */
export function PlaceItems({ placeId }: { placeId: string }): ReactNode {
  const { t, locale } = useI18n();
  const items = usePlaceItems(placeId);
  const add = useAddPlaceItem(placeId);
  const update = useUpdatePlaceItem(placeId);
  const remove = useDeletePlaceItem(placeId);
  const message = useFieldMessage();
  const [photo, setPhoto] = useState<PhotoSlot[]>([]);
  const form = useForm<ItemFormValues, unknown, PlaceItemBody>({
    resolver: zodResolver(itemSchema),
    defaultValues: emptyItem,
  });
  const errors = form.formState.errors;
  const refusal = update.error ?? remove.error;

  return (
    <Section title={t('placeForm.items')}>
      {items.isPending ? <Skeleton className="h-24" /> : null}
      {items.isError ? <ErrorNote>{items.error.message || t('state.errorFallback')}</ErrorNote> : null}
      {items.data?.length === 0 ? <p className="text-sm text-muted">{t('placeForm.itemsEmpty')}</p> : null}
      {items.data && items.data.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line">
          {items.data.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{item.name}</span>
                <span className="text-xs text-muted">
                  {[
                    item.section,
                    item.price?.amount
                      ? formatMoney(
                          { amount: item.price.amount, currency: item.price.currency ?? 'EGP' },
                          locale === 'en' ? 'en' : 'ar',
                        )
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5 accent-green"
                  checked={item.is_available ?? true}
                  disabled={update.isPending}
                  onChange={(event) =>
                    update.mutate({ id: item.id ?? '', body: { is_available: event.target.checked } })
                  }
                />
                {t(item.is_available === false ? 'placeForm.itemUnavailable' : 'placeForm.itemAvailable')}
              </label>
              <button
                type="button"
                disabled={remove.isPending}
                onClick={() => remove.mutate(item.id ?? '')}
                aria-label={t('placeForm.deleteItem', { name: item.name ?? '' })}
                className="flex size-11 items-center justify-center rounded-full text-danger"
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {refusal ? <ErrorNote>{refusal.message || t('state.errorFallback')}</ErrorNote> : null}
      <form
        noValidate
        onSubmit={form.handleSubmit((body) =>
          add.mutate(
            { ...body, ...(photoIds(photo)[0] ? { photo: photoIds(photo)[0] } : {}) },
            {
              onSuccess: () => {
                form.reset(emptyItem);
                setPhoto([]);
                announce(t('placeForm.savedOnPlace'));
              },
              onError: (error) => setApiErrors(error, form.setError, ['name', 'section', 'description', 'price']),
            },
          ),
        )}
        className="flex flex-col gap-3 rounded-md border border-line p-3"
      >
        <TextField label={t('placeForm.itemName')} error={message(errors.name)} {...form.register('name')} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={`${t('placeForm.itemSection')} ${t('publish.optional')}`}
            error={message(errors.section)}
            {...form.register('section')}
          />
          <TextField
            label={`${t('placeForm.itemPrice')} ${t('publish.optional')}`}
            inputMode="decimal"
            hint={t('placeForm.itemPriceHint')}
            error={message(errors.price)}
            {...form.register('price')}
          />
        </div>
        <TextField
          label={`${t('placeForm.itemDescription')} ${t('publish.optional')}`}
          error={message(errors.description)}
          {...form.register('description')}
        />
        <Switch label={t('placeForm.itemAvailable')} {...form.register('is_available')} />
        <PhotoPicker label={t('placeForm.itemPhoto')} limit={1} slots={photo} onChange={setPhoto} />
        {add.isError && add.error.code !== 'validation_failed' ? (
          <ErrorNote>{add.error.message || t('state.errorFallback')}</ErrorNote>
        ) : null}
        <Button
          type="submit"
          look="outline"
          disabled={add.isPending || photo.some((slot) => slot.state === 'uploading')}
        >
          {t(add.isPending ? 'state.saving' : 'placeForm.addItem')}
        </Button>
      </form>
    </Section>
  );
}

const emptyOffer: OfferFormValues = { title: '', description: '', starts_on: '', ends_on: '', photo: null };

/** The place's offers, running, to come and ended (the owner sees them all): add and delete. */
export function PlaceOffers({ placeId }: { placeId: string }): ReactNode {
  const { t, locale } = useI18n();
  const offers = usePlaceOffers(placeId);
  const add = useAddPlaceOffer(placeId);
  const remove = useDeletePlaceOffer(placeId);
  const message = useFieldMessage();
  const [photo, setPhoto] = useState<PhotoSlot[]>([]);
  const form = useForm<OfferFormValues, unknown, PlaceOfferBody>({
    resolver: zodResolver(offerSchema),
    defaultValues: emptyOffer,
  });
  const errors = form.formState.errors;
  const lang = locale === 'en' ? 'en' : 'ar';
  const [now] = useState(() => Date.now());

  return (
    <Section title={t('placeForm.offers')}>
      {offers.isPending ? <Skeleton className="h-20" /> : null}
      {offers.isError ? <ErrorNote>{offers.error.message || t('state.errorFallback')}</ErrorNote> : null}
      {offers.data?.length === 0 ? <p className="text-sm text-muted">{t('placeForm.offersEmpty')}</p> : null}
      {offers.data && offers.data.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line">
          {offers.data.map((offer) => {
            const starts = parseInstant(offer.starts_at ?? '')?.getTime() ?? 0;
            const ends = parseInstant(offer.ends_at ?? '')?.getTime() ?? 0;
            const state =
              ends < now ? 'placeForm.offerEnded' : starts > now ? 'placeForm.offerUpcoming' : 'placeForm.offerRunning';

            return (
              <li key={offer.id} className="flex items-center gap-3 py-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{offer.title}</span>
                  <span className="text-xs text-muted">
                    {t('placeForm.offerDates', {
                      start: formatDate(offer.starts_at ?? '', lang),
                      end: formatDate(offer.ends_at ?? '', lang),
                    })}
                  </span>
                </div>
                <span className="rounded-full bg-green-light px-2.5 py-0.5 text-xs font-semibold text-green-dark">
                  {t(state)}
                </span>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(offer.id ?? '')}
                  aria-label={t('placeForm.deleteOffer', { title: offer.title ?? '' })}
                  className="flex size-11 items-center justify-center rounded-full text-danger"
                >
                  <Trash2 aria-hidden="true" className="size-5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {remove.isError ? <ErrorNote>{remove.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <form
        noValidate
        onSubmit={form.handleSubmit((body) =>
          add.mutate(
            { ...body, ...(photoIds(photo)[0] ? { photo: photoIds(photo)[0] } : {}) },
            {
              onSuccess: () => {
                form.reset(emptyOffer);
                setPhoto([]);
                announce(t('placeForm.savedOnPlace'));
              },
              onError: (error) => {
                setApiErrors(error, form.setError, ['title', 'description']);

                if (error.fieldError('starts_at')) {
                  form.setError('starts_on', { type: 'api', message: error.fieldError('starts_at') ?? '' });
                }

                if (error.fieldError('ends_at')) {
                  form.setError('ends_on', { type: 'api', message: error.fieldError('ends_at') ?? '' });
                }
              },
            },
          ),
        )}
        className="flex flex-col gap-3 rounded-md border border-line p-3"
      >
        <TextField label={t('placeForm.offerTitle')} error={message(errors.title)} {...form.register('title')} />
        <TextField
          label={`${t('placeForm.offerDescription')} ${t('publish.optional')}`}
          error={message(errors.description)}
          {...form.register('description')}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            type="date"
            label={t('placeForm.offerStarts')}
            error={message(errors.starts_on)}
            {...form.register('starts_on')}
          />
          <TextField
            type="date"
            label={t('placeForm.offerEnds')}
            error={message(errors.ends_on)}
            {...form.register('ends_on')}
          />
        </div>
        <PhotoPicker label={t('placeForm.offerPhoto')} limit={1} slots={photo} onChange={setPhoto} />
        {add.isError && add.error.code !== 'validation_failed' ? (
          <ErrorNote>{add.error.message || t('state.errorFallback')}</ErrorNote>
        ) : null}
        <Button
          type="submit"
          look="outline"
          disabled={add.isPending || photo.some((slot) => slot.state === 'uploading')}
        >
          {t(add.isPending ? 'state.saving' : 'placeForm.addOffer')}
        </Button>
      </form>
    </Section>
  );
}
