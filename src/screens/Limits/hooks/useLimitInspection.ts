import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';

import type { LimitModel, LimitsModel } from '@api/models';
import { useAppSelector } from '@redux/hooks';
import { selectCurrentSpaceId } from '@redux/state/space/selectors';
import { afterKeyboardHides, formatCalendarDate, formatMonthYear } from '@shared/utils';
import type { LimitInspection } from '../components/LimitDetails/LimitDetailsSheet';

interface Target {
  key: number;
  limitId: number;
  spaceId: number;
  sessionKey: number;
}

interface Context {
  spaceId: number | null;
  sessionKey: number;
  isFocused: boolean;
  limits: LimitsModel | undefined;
}

interface Props {
  // The current query result for the current space; undefined while there is none.
  limits: LimitsModel | undefined;
  openEditor: (limit: LimitModel) => void;
}

const findLimit = (limits: LimitsModel | undefined, limitId: number) =>
  limits?.categoryLimits.find((limit) => limit.id === limitId);

const isIn = (target: Target, context: Context) =>
  target.spaceId === context.spaceId && target.sessionKey === context.sessionKey && context.isFocused;

// The category or group limit open for inspection: shown from the latest query result, never a copy, and dropped for
// good once its space, session or screen changes or a successful result no longer has it. Edit waits for the sheet to
// close and then opens the editor only if the limit is still there in the same context.
const useLimitInspection = ({ limits, openEditor }: Props) => {
  const spaceId = useAppSelector(selectCurrentSpaceId);
  const sessionKey = useAppSelector((state) => state.auth.sessionKey);
  const isFocused = useIsFocused();
  const context: Context = { spaceId, sessionKey, isFocused, limits };
  const [target, setTarget] = useState<Target | null>(null);
  const keyRef = useRef(0);
  const queuedEditRef = useRef<Target | null>(null);
  const cancelKeyboardWaitRef = useRef<(() => void) | null>(null);

  const cancelEdit = useCallback(() => {
    queuedEditRef.current = null;
    cancelKeyboardWaitRef.current?.();
    cancelKeyboardWaitRef.current = null;
  }, []);

  const contextRef = useRef(context);
  const targetRef = useRef(target);
  const openEditorRef = useRef(openEditor);
  useLayoutEffect(() => {
    contextRef.current = context;
    targetRef.current = target;
    openEditorRef.current = openEditor;
    // Gone for good once its context has ended, so a return before the sheet's late onDismiss cannot revive it.
    if (queuedEditRef.current && !isIn(queuedEditRef.current, context)) cancelEdit();
  });

  useEffect(() => cancelEdit, [cancelEdit]);

  const isCurrent = target !== null && isIn(target, context);
  const limit = isCurrent ? findLimit(limits, target.limitId) : undefined;
  // A failed refresh keeps the last result, so only a result that arrived can say the limit has gone.
  if (target && (!isCurrent || (limits && !limit))) {
    setTarget(null);
  }

  const open = (selected: LimitModel) => {
    if (spaceId === null || !isFocused) return;

    // Another choice replaces an edit still waiting for the sheet to close.
    cancelEdit();
    keyRef.current += 1;
    setTarget({ key: keyRef.current, limitId: selected.id, spaceId, sessionKey });
  };

  const close = useCallback(() => setTarget(null), []);

  // While it is open, a failed read of the limits is the sheet's to show.
  const explainsRefresh = useCallback(
    (endpointName: string) => targetRef.current !== null && endpointName === 'getLimits',
    [],
  );

  const edit = () => {
    const editing = targetRef.current;
    if (!editing || queuedEditRef.current === editing) return;

    queuedEditRef.current = editing;
    // The sheet goes once the search keyboard has, so it never closes risen above a keyboard that is leaving.
    cancelKeyboardWaitRef.current = afterKeyboardHides(() => {
      cancelKeyboardWaitRef.current = null;
      setTarget((current) => (current === editing ? null : current));
    });
  };

  const onDismissed = (closedByItself: boolean) => {
    if (closedByItself) setTarget(null);

    const queued = queuedEditRef.current;
    queuedEditRef.current = null;
    if (!queued || closedByItself) return;

    const now = contextRef.current;
    const latest = isIn(queued, now) ? findLimit(now.limits, queued.limitId) : undefined;
    if (latest) openEditorRef.current(latest);
  };

  const period = limits?.period;
  const inspection: LimitInspection | null =
    isCurrent && limit
      ? {
          key: target.key,
          limit,
          monthLabel: period
            ? formatCalendarDate(period.startDate, { month: 'long', year: 'numeric' })
            : formatMonthYear(new Date()),
        }
      : null;

  return { inspection, open, close, edit, onDismissed, explainsRefresh };
};

export default useLimitInspection;
