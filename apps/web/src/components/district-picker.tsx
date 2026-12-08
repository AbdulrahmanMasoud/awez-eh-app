'use client';

import type { District } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import type { ReactNode } from 'react';

/** The city's districts as the demo's chips: one may be chosen, and chosen again to clear it. */
export function DistrictPicker({
  districts,
  value,
  onChange,
  label,
}: {
  districts: readonly District[];
  value: string | null;
  onChange: (id: string | null) => void;
  label: string;
}): ReactNode {
  const { locale } = useI18n();

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {districts.map((district) => {
          const chosen = district.id === value;

          return (
            <button
              key={district.id}
              type="button"
              aria-pressed={chosen}
              onClick={() => onChange(chosen ? null : (district.id ?? null))}
              className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                chosen ? 'border-green bg-green text-white' : 'border-line bg-card text-ink'
              }`}
            >
              {(locale === 'en' ? district.name_en : district.name_ar) ?? district.name_ar}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
