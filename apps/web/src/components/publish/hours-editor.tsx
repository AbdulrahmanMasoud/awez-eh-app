'use client';

import { useI18n } from '@awez/i18n/react';
import { type Shift, weekFromSaturday } from '@awez/logic';
import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

/** The place's week as shifts per day, Saturday first as the demo shows it; Sunday is 0. */
export function HoursEditor({
  value,
  onChange,
  errors = {},
}: {
  value: readonly Shift[];
  onChange: (hours: Shift[]) => void;
  /** Messages by the shift's index in `value` (the API names them `hours.1.opens_at`). */
  errors?: Readonly<Record<number, string>>;
}): ReactNode {
  const { t } = useI18n();

  function change(index: number, part: Partial<Shift>): void {
    onChange(value.map((shift, at) => (at === index ? { ...shift, ...part } : shift)));
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">{t('placeForm.hoursHint')}</p>
      <ul className="flex flex-col divide-y divide-line">
        {weekFromSaturday.map((weekday) => {
          const dayName = t(`places.weekdays.d${weekday}` as 'places.weekdays.d0');
          const shifts = value.flatMap((shift, index) => (shift.weekday === weekday ? [{ shift, index }] : []));

          return (
            <li key={weekday} className="flex flex-col gap-2 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{dayName}</span>
                {shifts.length === 0 ? <span className="text-sm text-muted">{t('placeForm.closedDay')}</span> : null}
                <Button
                  look="quiet"
                  onClick={() => onChange([...value, { weekday, opens_at: '09:00', closes_at: '22:00' }])}
                  aria-label={`${t('placeForm.addShift')} (${dayName})`}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  {t('placeForm.addShift')}
                </Button>
              </div>
              {shifts.map(({ shift, index }) => (
                <div key={index} className="flex flex-col gap-1">
                  <div className="flex items-end gap-2">
                    <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
                      {t('placeForm.opensAt')}
                      <input
                        type="time"
                        value={shift.opens_at}
                        onChange={(event) => change(index, { opens_at: event.target.value })}
                        className="min-h-11 rounded-md border border-line bg-card px-2 text-md text-ink"
                      />
                    </label>
                    <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
                      {t('placeForm.closesAt')}
                      <input
                        type="time"
                        value={shift.closes_at}
                        onChange={(event) => change(index, { closes_at: event.target.value })}
                        className="min-h-11 rounded-md border border-line bg-card px-2 text-md text-ink"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onChange(value.filter((_, at) => at !== index))}
                      aria-label={`${t('placeForm.removeShift')} (${dayName})`}
                      className="flex size-11 items-center justify-center rounded-full text-muted"
                    >
                      <X aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                  {errors[index] ? (
                    <p role="alert" className="text-sm text-danger">
                      {errors[index]}
                    </p>
                  ) : null}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The messages of `hours.N.field` by N. */
export function hourErrors(errors: Readonly<Record<string, readonly string[]>>): Record<number, string> {
  const found: Record<number, string> = {};

  for (const [field, messages] of Object.entries(errors)) {
    const match = /^hours\.(\d+)\./.exec(field);

    if (match?.[1] !== undefined && messages[0] !== undefined) {
      found[Number(match[1])] ??= messages[0];
    }
  }

  return found;
}
