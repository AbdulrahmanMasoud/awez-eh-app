'use client';

import { useI18n } from '@awez/i18n/react';
import { cairoSlotToInstant, formatDate, formatTime, viewingHours } from '@awez/logic';
import { type ReactNode, useId } from 'react';
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';

import { useFieldMessage } from '@/lib/use-field-message';

export const selectClass = 'min-h-12 w-full rounded-md border border-line bg-card px-3.5 text-md';

/** A Cairo day and a start hour, as two selects; a schema checks both and the API checks again. */
export function SlotFields({
  days,
  day,
  hour,
  dayError,
  hourError,
}: {
  days: readonly string[];
  day: UseFormRegisterReturn;
  hour: UseFormRegisterReturn;
  dayError: FieldError | undefined;
  hourError: FieldError | undefined;
}): ReactNode {
  const { locale, t } = useI18n();
  const language = locale === 'en' ? 'en' : 'ar';
  const message = useFieldMessage();
  const ids = useId();

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-day`} className="text-sm font-medium">
          {t('bookings.day')}
        </label>
        <select id={`${ids}-day`} aria-invalid={dayError ? true : undefined} className={selectClass} {...day}>
          <option value="">{t('bookings.choose')}</option>
          {days.map((value) => (
            <option key={value} value={value}>
              {formatDate(`${value}T10:00:00Z`, language)}
            </option>
          ))}
        </select>
        {dayError ? (
          <p role="alert" className="text-sm text-danger">
            {message(dayError)}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-hour`} className="text-sm font-medium">
          {t('bookings.hour')}
        </label>
        <select id={`${ids}-hour`} aria-invalid={hourError ? true : undefined} className={selectClass} {...hour}>
          <option value="">{t('bookings.choose')}</option>
          {viewingHours.map((value) => (
            <option key={value} value={value}>
              {formatTime(cairoSlotToInstant(days[0] ?? '', value) ?? '', language)}
            </option>
          ))}
        </select>
        {hourError ? (
          <p role="alert" className="text-sm text-danger">
            {message(hourError)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
