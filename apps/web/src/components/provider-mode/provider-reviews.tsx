'use client';

import type { ApiError, Review } from '@awez/api';
import { useMyProvider, useProviderReviews, useReplyToReview } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type ReviewReplyValues, formatDate, formatNumber, reviewReplySchema } from '@awez/logic';
import { MessageSquareText, Star } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';

import { localeOf } from '@/components/bookings/booking-card';
import { ErrorState, failureOf } from '@/components/error-state';
import { TextArea } from '@/components/publish/fields';
import { FormSkeleton, SendProblem } from '@/components/publish/kit';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';
import { useOnline } from '@/lib/use-online';

/** `/me/provider/reviews`: the craftsman's reviews, each with its reply or the way to write one. */
export function ProviderReviewsScreen(): ReactNode {
  const { t } = useI18n();
  const provider = useMyProvider();

  if (provider.isPending) {
    return <FormSkeleton />;
  }

  if (provider.isError) {
    return <ErrorState failure={failureOf(provider.error)} onRetry={() => void provider.refetch()} />;
  }

  if (!provider.data?.id) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-muted">{t('providerMode.notProvider')}</p>
        <LinkButton href="/me/provider">{t('providerMode.makeProfile')}</LinkButton>
      </section>
    );
  }

  return <ReviewList providerId={provider.data.id} />;
}

function ReviewList({ providerId }: { providerId: string }): ReactNode {
  const { t } = useI18n();
  const online = useOnline();
  const list = useProviderReviews(providerId);

  if (list.isPending) {
    return <FormSkeleton />;
  }

  if (list.isError && (list.data === undefined || list.error.isGone)) {
    return <ErrorState failure={failureOf(list.error)} onRetry={() => void list.refetch()} />;
  }

  const rows = (list.data?.pages ?? []).flatMap((page) => page.rows);

  return (
    <div className="flex flex-col gap-3">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      {rows.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <MessageSquareText aria-hidden="true" className="size-10 text-green" />
          <p className="text-muted">{t('myReviews.empty')}</p>
          <LinkButton href="/me/provider/urgent">{t('providerMode.link')}</LinkButton>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((review) => (
            <li key={review.id}>
              <ReviewCard review={review} providerId={providerId} />
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage ? (
        <>
          {list.isFetchNextPageError ? <ErrorNote>{list.error?.message || t('state.errorFallback')}</ErrorNote> : null}
          <Button look="outline" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {t(list.isFetchingNextPage ? 'state.loading' : 'listing.more')}
          </Button>
        </>
      ) : null}
    </div>
  );
}

function ReviewCard({ review, providerId }: { review: Review; providerId: string }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const [writing, setWriting] = useState(false);
  const rating = review.rating ?? 0;

  return (
    <article className="flex flex-col gap-2 rounded-xl border border-line bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{review.reviewer?.name}</span>
        <span className="inline-flex items-center gap-1 text-sm">
          <Star aria-hidden="true" className="size-4 fill-yellow text-yellow" />
          <span className="sr-only">{t('bookings.star', { count: formatNumber(rating, lang) })}</span>
          <b aria-hidden="true">{formatNumber(rating, lang)}</b>
        </span>
      </div>
      {review.is_hidden ? <ErrorNote>{t('myReviews.hidden')}</ErrorNote> : null}
      {review.comment ? <p className="leading-relaxed whitespace-pre-line">{review.comment}</p> : null}
      <p className="text-xs text-muted">
        {review.created_at ? formatDate(review.created_at, lang) : null}
        {review.edited ? ` · ${t('services.edited')}` : null}
      </p>
      {review.reply?.body ? (
        <div className="ms-4 rounded-lg bg-background p-3 text-sm">
          <p className="font-semibold">{t('myReviews.replyLabel')}</p>
          <p>{review.reply.body}</p>
        </div>
      ) : null}
      {review.can_reply && !review.reply?.body ? (
        writing ? (
          <ReplyForm reviewId={review.id ?? ''} providerId={providerId} onDone={() => setWriting(false)} />
        ) : (
          <Button look="outline" onClick={() => setWriting(true)}>
            {t('myReviews.reply')}
          </Button>
        )
      ) : null}
    </article>
  );
}

function ReplyForm({
  reviewId,
  providerId,
  onDone,
}: {
  reviewId: string;
  providerId: string;
  onDone: () => void;
}): ReactNode {
  const { t } = useI18n();
  const message = useFieldMessage();
  const reply = useReplyToReview(providerId);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<ReviewReplyValues, unknown, { reply: string }>({
    resolver: zodResolver(reviewReplySchema),
    defaultValues: { reply: '' },
  });

  const send = form.handleSubmit((body) => {
    setLeftover([]);
    reply.mutate(
      { reviewId, body },
      {
        onSuccess: () => {
          announce(t('myReviews.replied'));
          onDone();
        },
        onError: (error: ApiError) => setLeftover(spreadApiErrors(error, form.setError, ['reply'])),
      },
    );
  });

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-2">
      <TextArea
        label={t('myReviews.replyLabel')}
        rows={3}
        maxLength={1000}
        error={message(form.formState.errors.reply)}
        {...form.register('reply')}
      />
      <SendProblem error={reply.error} leftover={leftover} />
      <Button type="submit" disabled={reply.isPending}>
        {t('myReviews.sendReply')}
      </Button>
    </form>
  );
}
