'use client';

import { useDistricts } from '@awez/api/react';
import type { MessageKey } from '@awez/i18n';
import { useI18n } from '@awez/i18n/react';
import { Building2, type LucideIcon, MessageSquareText, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { DistrictPicker } from '@/components/district-picker';
import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { useSaveProfile } from '@/lib/account';
import { withNext } from '@/lib/next-path';
import { useSession } from '@/lib/session';

interface Slide {
  readonly icon: LucideIcon;
  readonly title: MessageKey;
  readonly body: MessageKey;
  readonly tone: string;
}

/** The demo's three opening screens. */
const slides: readonly Slide[] = [
  { icon: Building2, title: 'welcome.slide1Title', body: 'welcome.slide1Body', tone: 'bg-green-light text-green' },
  { icon: Zap, title: 'welcome.slide2Title', body: 'welcome.slide2Body', tone: 'bg-gold-light text-gold' },
  {
    icon: MessageSquareText,
    title: 'welcome.slide3Title',
    body: 'welcome.slide3Body',
    tone: 'bg-orange-light text-orange',
  },
];

/**
 * The onboarding: three slides that can be skipped, then "where do you live?", saved on the
 * account. `next` is where the resident was going before signing in.
 */
export function WelcomeFlow({ next }: { next: string | null }): ReactNode {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const slide = slides[step];

  if (slide === undefined) {
    return <Setup next={next} />;
  }

  const Icon = slide.icon;

  return (
    <section className="flex flex-1 flex-col">
      <div className={`relative flex min-h-72 flex-1 items-center justify-center ${slide.tone}`}>
        <Icon aria-hidden="true" className="size-28" strokeWidth={1.4} />
        <Button look="outline" className="absolute end-4 top-4 rounded-full" onClick={() => setStep(slides.length)}>
          {t('welcome.skip')}
        </Button>
      </div>
      <div className="flex flex-col gap-3 p-6">
        <p className="text-sm text-muted">{t('welcome.progress', { current: step + 1, total: slides.length })}</p>
        <div aria-hidden="true" className="flex gap-1.5">
          {slides.map((item, index) => (
            <span
              key={item.title}
              className={`h-1.5 rounded-full ${index === step ? 'w-6 bg-green' : 'w-1.5 bg-line'}`}
            />
          ))}
        </div>
        <h1 className="text-2xl font-bold">{t(slide.title)}</h1>
        <p className="text-muted">{t(slide.body)}</p>
        <Button className="mt-3" onClick={() => setStep(step + 1)}>
          {t(step < slides.length - 1 ? 'welcome.next' : 'welcome.start')}
        </Button>
      </div>
    </section>
  );
}

function Setup({ next }: { next: string | null }): ReactNode {
  const { locale, t } = useI18n();
  const router = useRouter();
  const session = useSession();
  const districts = useDistricts(locale);
  const save = useSaveProfile();
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);

  if (session.isPending || districts.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3 p-6">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  if (session.isError || districts.isError) {
    const failed = session.isError ? session.error : districts.error;

    return (
      <div className="p-4.5">
        <ErrorState
          failure={failed ? failureOf(failed) : { message: '', unreachable: false }}
          onRetry={() => {
            void session.refetch();
            void districts.refetch();
          }}
        />
      </div>
    );
  }

  const account = session.data.user;
  const value = chosen === undefined ? (account?.district_id ?? null) : chosen;
  const onward = account?.needs_phone === true ? withNext('/me/phone', next) : (next ?? '/');

  return (
    <section className="flex flex-col gap-5 p-6">
      <p aria-hidden="true" className="text-2xl font-bold text-green">
        {t('app.name')}
        <span className="text-yellow">{t('app.mark')}</span>
      </p>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">{t('welcome.setupTitle')}</h1>
        <p className="text-muted">{t('welcome.setupBody')}</p>
      </div>
      {account === null ? (
        <>
          <p className="rounded-lg bg-card p-5 text-muted">{t('welcome.signInFirst')}</p>
          <LinkButton href={withNext('/sign-in', next)}>{t('account.signIn')}</LinkButton>
        </>
      ) : (
        <>
          <DistrictPicker
            districts={districts.data}
            value={value}
            onChange={setChosen}
            label={t('welcome.districtQuestion')}
          />
          {save.isError ? <ErrorNote>{save.error.message || t('state.errorFallback')}</ErrorNote> : null}
          <Button
            disabled={save.isPending}
            onClick={() => save.mutate({ district_id: value }, { onSuccess: () => router.replace(onward) })}
          >
            {t(save.isPending ? 'state.saving' : 'welcome.start')}
          </Button>
        </>
      )}
    </section>
  );
}
