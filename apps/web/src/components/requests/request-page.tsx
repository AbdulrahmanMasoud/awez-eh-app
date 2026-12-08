'use client';

import type { ApiError, ReplyBody, RequestReply, ServiceRequest } from '@awez/api';
import { useCloseRequest, useSaveReply, useServiceRequest } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type ReplyFormBody,
  type ReplyFormValues,
  formatDate,
  formatNumber,
  formatRelative,
  poundsText,
  replySchema,
} from '@awez/logic';
import * as Dialog from '@radix-ui/react-dialog';
import { BadgeCheck, Clock, Eye, MapPin, Store, UserRound, Wrench } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Person } from '@/components/browse/detail';
import { ErrorState, failureOf } from '@/components/error-state';
import { TextArea } from '@/components/publish/fields';
import { FormSkeleton, SendProblem } from '@/components/publish/kit';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { Picture } from '@/components/ui/picture';
import { TextField } from '@/components/ui/text-field';
import { PushPrompt } from '@/components/push/push-prompt';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';
import { useOnline } from '@/lib/use-online';

import { AreaTag, RequestStatus, budgetText, localeOf, useOpenedAt } from './request-card';

type Request = NonNullable<ServiceRequest>;

/** `/requests/[id]`: the request, and its replies for its owner or the reader's own reply. */
export function RequestScreen({ id }: { id: string }): ReactNode {
  const { t } = useI18n();
  const request = useServiceRequest(id);

  if (request.isPending) {
    return <FormSkeleton />;
  }

  if (request.isError && (request.data === undefined || request.error.isGone)) {
    if (request.error.isNotFound) {
      return (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <p className="text-muted">{t('requests.notFound')}</p>
          <LinkButton href="/requests">{t('requests.title')}</LinkButton>
        </section>
      );
    }

    return <ErrorState failure={failureOf(request.error)} onRetry={() => void request.refetch()} />;
  }

  return <RequestDetails request={request.data ?? {}} />;
}

function RequestDetails({ request }: { request: Request }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const now = useOpenedAt();
  const online = useOnline();
  const budget = budgetText(request.budget, lang);
  const photos = request.photos ?? [];
  const asker = request.requester;

  return (
    <div className="flex flex-col gap-4">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      {request.mine && request.hidden ? <ErrorNote>{t('requests.hidden')}</ErrorNote> : null}
      <article className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <AreaTag request={request} />
            <RequestStatus status={request.status} />
          </span>
          {request.created_at ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Clock aria-hidden="true" className="size-3.5" />
              {formatRelative(request.created_at, lang, now)}
            </span>
          ) : null}
        </div>
        <p className="text-lg leading-relaxed whitespace-pre-line">{request.body}</p>
        <dl className="flex flex-col gap-2 text-sm">
          {budget ? <Fact label={t('requests.budget')} value={budget} /> : null}
          {request.district?.name ? <Fact label={t('requests.district')} value={request.district.name} /> : null}
          {request.mine && typeof request.views_count === 'number' ? (
            <Fact
              label={t('requests.views')}
              value={
                <span className="inline-flex items-center gap-1">
                  <Eye aria-hidden="true" className="size-4" />
                  {t('requests.viewsCount', { count: formatNumber(request.views_count, lang) })}
                </span>
              }
            />
          ) : null}
        </dl>
        {request.status === 'open' && request.expires_at ? (
          <p className="text-xs text-muted">
            {t('requests.expiresOn', { date: formatDate(request.expires_at, lang) })}
          </p>
        ) : null}
      </article>
      {photos.length > 0 ? (
        <section aria-label={t('requests.photos')} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {photos.map((photo, index) =>
            photo.thumb_url ? (
              <a key={photo.id ?? index} href={photo.large_url ?? photo.thumb_url} className="shrink-0">
                <Picture
                  src={photo.thumb_url}
                  alt={t('requests.photoOf', { index: formatNumber(index + 1, lang) })}
                  width={160}
                  height={120}
                  className="h-30 w-40 rounded-lg object-cover"
                />
              </a>
            ) : null,
          )}
        </section>
      ) : null}
      {request.location ? (
        <p className="flex items-center gap-2 rounded-xl bg-card p-3.5 text-sm">
          <MapPin aria-hidden="true" className="size-4.5 shrink-0 text-green" />
          {request.mine ? t('location.set') : t('requests.aboutHere')}
        </p>
      ) : null}
      {asker && !request.mine ? (
        <Person
          title={t('requests.asker')}
          name={asker.name}
          avatarUrl={asker.avatar_url}
          memberSince={asker.member_since}
          confirmed={asker.has_confirmed_phone}
          locale={lang}
        />
      ) : null}
      {request.mine && request.status === 'open' ? <PushPrompt /> : null}
      {request.mine ? <OwnerPart request={request} now={now} /> : <ReaderPart request={request} now={now} />}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }): ReactNode {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

/** The owner's part: every reply, and "close" when the API allows it. */
function OwnerPart({ request, now }: { request: Request; now: Date }): ReactNode {
  const { t, locale } = useI18n();
  const replies = request.replies ?? [];
  const count = request.replies_count ?? replies.length;

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">
          {t('requests.repliesTitle', { count: formatNumber(count, localeOf(locale)) })}
        </h2>
        {replies.length === 0 ? (
          <p className="rounded-xl bg-card p-5 text-center text-muted">{t('requests.noRepliesYet')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {replies.map((reply) => (
              <li key={reply.id}>
                <ReplyCard reply={reply} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {request.allowed_actions?.includes('close') ? <CloseRequest id={request.id ?? ''} /> : null}
    </>
  );
}

/** A reply as its reader sees it: who wrote it (their profile or place as links), the price, when. */
function ReplyCard({ reply, now }: { reply: RequestReply; now: Date }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const replier = reply.replier;
  const price = budgetText(reply.offered_price, lang);

  return (
    <article className="flex flex-col gap-2.5 rounded-xl border border-line bg-card p-3.5">
      <div className="flex items-center gap-3">
        {replier?.avatar_url ? (
          <Picture
            src={replier.avatar_url}
            alt=""
            width={40}
            height={40}
            className="size-10 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-10 items-center justify-center rounded-full bg-green-light text-green">
            <UserRound aria-hidden="true" className="size-5" />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{replier?.name}</span>
          {replier?.member_since ? (
            <span className="text-xs text-muted">
              {t('requests.memberSince', { date: formatDate(replier.member_since, lang) })}
            </span>
          ) : null}
        </div>
        {reply.created_at ? (
          <span className="text-xs text-muted">{formatRelative(reply.created_at, lang, now)}</span>
        ) : null}
      </div>
      <p className="leading-relaxed whitespace-pre-line">{reply.body}</p>
      {price ? (
        <p className="text-sm">
          <span className="text-muted">{t('requests.offeredPrice')}: </span>
          <b>{price}</b>
        </p>
      ) : null}
      {replier?.provider?.id || replier?.place?.id ? (
        <div className="flex flex-wrap gap-2">
          {replier.provider?.id ? (
            <Link
              href={`/services/${replier.provider.id}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-green-light px-4 text-sm font-semibold text-green-dark"
            >
              <Wrench aria-hidden="true" className="size-4" />
              {t('requests.seeProfile')}
              <span className="sr-only">{` ${replier.provider.display_name ?? ''}`}</span>
              {replier.provider.verified ? (
                <span className="inline-flex items-center gap-0.5">
                  <BadgeCheck aria-hidden="true" className="size-4" />
                  {t('requests.verified')}
                </span>
              ) : null}
            </Link>
          ) : null}
          {replier.place?.id ? (
            <Link
              href={`/places/${replier.place.id}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-green-light px-4 text-sm font-semibold text-green-dark"
            >
              <Store aria-hidden="true" className="size-4" />
              {t('requests.seePlace')}
              <span className="sr-only">{` ${replier.place.name ?? ''}`}</span>
            </Link>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function CloseRequest({ id }: { id: string }): ReactNode {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const close = useCloseRequest(id);

  return (
    <div className="flex flex-col gap-2">
      {close.isError ? <ErrorNote>{close.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <Button look="outline" disabled={close.isPending} onClick={() => setAsking(true)}>
        {t('requests.close')}
      </Button>
      <Dialog.Root open={asking} onOpenChange={setAsking}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
          <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-w-md -translate-y-1/2 flex-col gap-3 rounded-xl bg-card p-5">
            <Dialog.Title className="text-lg font-bold">{t('requests.closeTitle')}</Dialog.Title>
            <Dialog.Description className="text-muted">{t('requests.closeBody')}</Dialog.Description>
            <div className="flex gap-2">
              <Button
                look="danger"
                className="flex-1"
                onClick={() => {
                  setAsking(false);
                  close.mutate(undefined, { onSuccess: () => announce(t('requests.closed')) });
                }}
              >
                {t('requests.closeConfirm')}
              </Button>
              <Dialog.Close asChild>
                <Button look="outline" className="flex-1">
                  {t('requests.cancel')}
                </Button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

/** A reader's part: their reply with "edit", or the reply form while the request is open. */
function ReaderPart({ request, now }: { request: Request; now: Date }): ReactNode {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const mine = request.my_reply;
  const open = request.status === 'open';

  if (mine) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">{t('requests.yourReply')}</h2>
        {mine.hidden ? <ErrorNote>{t('requests.replyHidden')}</ErrorNote> : null}
        {editing ? (
          <ReplyForm requestId={request.id ?? ''} reply={mine} onDone={() => setEditing(false)} />
        ) : (
          <>
            <ReplyCard reply={mine} now={now} />
            {open ? (
              <Button look="outline" onClick={() => setEditing(true)}>
                {t('requests.editReply')}
              </Button>
            ) : null}
          </>
        )}
      </section>
    );
  }

  // A reader only ever sees an open request (the API answers 404 otherwise), so no "closed" note here.
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-4">
      <h2 className="text-lg font-bold">{t('requests.replyTitle')}</h2>
      <ReplyForm requestId={request.id ?? ''} />
    </section>
  );
}

const replyFields = ['body', 'offered_price'] as const;

function ReplyForm({
  requestId,
  reply,
  onDone,
}: {
  requestId: string;
  reply?: RequestReply;
  onDone?: () => void;
}): ReactNode {
  const { t } = useI18n();
  const message = useFieldMessage();
  const online = useOnline();
  const save = useSaveReply(requestId);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<ReplyFormValues, unknown, ReplyFormBody>({
    resolver: zodResolver(replySchema),
    defaultValues: {
      body: reply?.body ?? '',
      offered_price: poundsText(reply?.offered_price),
    },
  });
  const errors = form.formState.errors;
  const editing = reply !== undefined;

  const send = form.handleSubmit((body) => {
    setLeftover([]);
    save.mutate(
      // An edit sends the price again: left empty, it takes the price away.
      editing
        ? { id: reply.id ?? '', body: { ...body, offered_price: body.offered_price ?? null } }
        : { body: body as ReplyBody },
      {
        onSuccess: () => {
          announce(t(editing ? 'requests.replySaved' : 'requests.replySent'));
          onDone?.();
        },
        onError: (error: ApiError) => setLeftover(spreadApiErrors(error, form.setError, replyFields)),
      },
    );
  });

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-3">
      <TextArea
        label={t('requests.replyLabel')}
        placeholder={t('requests.replyPlaceholder')}
        hint={t('requests.noContact')}
        maxLength={1000}
        error={message(errors.body)}
        {...form.register('body')}
      />
      <TextField
        label={t('requests.priceLabel')}
        placeholder={t('requests.pricePlaceholder')}
        inputMode="decimal"
        error={message(errors.offered_price)}
        {...form.register('offered_price')}
      />
      <SendProblem error={save.error} leftover={leftover} />
      {online ? null : <StatusNote>{t('state.offlineBody')}</StatusNote>}
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={save.isPending || !online}>
          {save.isPending ? t('publish.sending') : t(editing ? 'requests.saveReply' : 'requests.sendReply')}
        </Button>
        {editing ? (
          <Button look="outline" onClick={onDone}>
            {t('requests.cancel')}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
