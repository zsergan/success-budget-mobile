import { useRef, useState } from 'react';

import type { Currency, ErrorResponse, Space } from '@api/dto';
import type { Confirmation } from '@components/ConfirmationSheet/ConfirmationSheet';
import { useToast } from '@hooks';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { spaceApi, useUpdateSpaceCurrencyMutation } from '@redux/state/space/api';
import { currencySymbol } from '@shared/utils/currency';
import { isConfirmedOffline } from '@shared/utils/network';

// `unknown`: the answer was lost, so only a fresh read of the space may say what happened.
type Status = 'ask' | 'declined' | 'notSent' | 'unknown' | 'stillOld';

interface Change {
  spaceId: number;
  sessionKey: number;
  target: Currency;
  status: Status;
  isBusy: boolean;
}

const label = (code: string) => `${currencySymbol(code)} ${code}`;

// Asks before relabelling the space's currency; every amount keeps its number and nothing is converted.
const useCurrencyChange = (space: Space) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const sessionKey = useAppSelector((state) => state.auth.sessionKey);
  const [updateCurrency] = useUpdateSpaceCurrencyMutation();
  const [change, setChange] = useState<Change | null>(null);
  const changeRef = useRef<Change | null>(null);
  // A switch of space or session leaves nothing to decide.
  const open = change && change.spaceId === space.id && change.sessionKey === sessionKey ? change : null;

  const set = (next: Change | null) => {
    changeRef.current = next;
    setChange(next);
  };
  // Only the change still on screen may be updated by an answer.
  const update = (asked: Change, patch: Partial<Change>) => {
    if (changeRef.current !== asked) return null;
    const next = { ...asked, ...patch };
    set(next);
    return next;
  };

  const succeed = (asked: Change) => {
    if (changeRef.current !== asked) return;
    set(null);
    toast.show({ tone: 'success', text: `Currency changed to ${asked.target.code}. Amounts kept their numbers.` });
  };

  const send = async (asked: Change) => {
    const busy = update(asked, { isBusy: true });
    if (!busy) return;
    if (await isConfirmedOffline()) return void update(busy, { status: 'notSent', isBusy: false });

    try {
      await updateCurrency({ spaceId: asked.spaceId, currencyId: asked.target.id }).unwrap();
      succeed(busy);
    } catch (caught) {
      const error = caught as ErrorResponse;
      if (error.isStale) return void (changeRef.current === busy && set(null));
      update(busy, { status: error.statusCode === 0 ? 'unknown' : 'declined', isBusy: false });
    }
  };

  // What the server has now, never a guess: Check again reads the spaces and never resends.
  const check = async (asked: Change) => {
    const busy = update(asked, { isBusy: true });
    if (!busy) return;

    const result = await dispatch(
      spaceApi.endpoints.getSpaces.initiate(undefined, { forceRefetch: true, subscribe: false }),
    );
    const now = result.data?.find((candidate) => candidate.id === asked.spaceId);

    if (!now) update(busy, { status: 'unknown', isBusy: false });
    else if (now.currency.id === asked.target.id) succeed(busy);
    else update(busy, { status: 'stillOld', isBusy: false });
  };

  const messages: Partial<Record<Status, Confirmation['message']>> = {
    declined: {
      tone: 'danger',
      text: `Couldn’t change the currency. The server declined the change, so the space still uses ${space.currency.code}.`,
    },
    notSent: {
      tone: 'warn',
      text: 'Couldn’t reach the server. The request couldn’t be sent. Check your connection and try again.',
    },
    unknown: {
      tone: 'warn',
      text: 'Couldn’t confirm the change. The answer was lost. Check the current currency before trying again.',
    },
    stillOld: {
      tone: 'warn',
      text: `The space still uses ${space.currency.code}, so the change didn’t go through. You can try again.`,
    },
  };

  const confirmation: Confirmation | null = open && {
    title: `Change the currency to ${open.target.code}?`,
    description: `“${space.name}” switches from ${label(space.currency.code)} to ${label(open.target.code)}. Every amount keeps its number: 100 ${space.currency.code} becomes 100 ${open.target.code}. Nothing is converted, and all members see the change.`,
    message: messages[open.status],
    isPending: open.isBusy,
    primaryAction:
      open.status === 'unknown'
        ? { label: 'Check again', busyLabel: 'Checking…', tone: 'neutral', onPress: () => check(open) }
        : {
            label: `Change to ${open.target.code}`,
            busyLabel: 'Changing…',
            tone: 'neutral',
            onPress: () => send(open),
          },
    onCancel: () => set(null),
  };

  return {
    ask: (target: Currency) => set({ spaceId: space.id, sessionKey, target, status: 'ask', isBusy: false }),
    confirmation,
  };
};

export default useCurrencyChange;
