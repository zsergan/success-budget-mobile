import { useEffect, useRef, useState } from 'react';

import type { ErrorResponse } from '@api/dto';
import { ApiErrorCode } from '@api/dto';
import { nameOr } from '@components/Toast/message';
import { useToast } from '@hooks';
import { requireSpaceId } from '@redux/api/baseApi';
import { useAppDispatch, useAppSelector, useSessionGuard } from '@redux/hooks';
import { memberApi, useRemoveMemberMutation, useRevokeInviteMutation } from '@redux/state/member/api';
import { spaceApi } from '@redux/state/space/api';
import { selectCurrentSpaceId } from '@redux/state/space/selectors';
import { leaveCurrentSpace } from '@redux/state/space/thunks';
import { getErrorMessage } from '@shared/utils';
import type { MemberActionTarget } from '../types';

interface UseMemberActionsProps {
  onLeft: () => void;
}

const useMemberActions = ({ onLeft }: UseMemberActionsProps) => {
  const dispatch = useAppDispatch();
  const captureSession = useSessionGuard();
  const toast = useToast();
  const currentSpaceId = useAppSelector(selectCurrentSpaceId);
  const sessionKey = useAppSelector((state) => state.auth.sessionKey);
  const [revokeInvite] = useRevokeInviteMutation();
  const [removeMember] = useRemoveMemberMutation();

  const [target, setTarget] = useState<MemberActionTarget | null>(null);
  const [isPending, setIsPending] = useState(false);
  // Shown in the dialog that failed, until it is retried or closed.
  const [error, setError] = useState<string | null>(null);
  // The server refused to delete the user's only space: what this device knew was out of date.
  const [isLastSpace, setLastSpace] = useState(false);
  const [seen, setSeen] = useState({ spaceId: currentSpaceId, sessionKey });

  // `isPending` isn't visible until the next render, so a double tap needs a synchronous guard.
  const isPendingRef = useRef(false);
  const currentSpaceIdRef = useRef(currentSpaceId);

  useEffect(() => {
    currentSpaceIdRef.current = currentSpaceId;
  }, [currentSpaceId]);

  // A space switch or another session invalidates whatever this dialog was about to confirm.
  if (currentSpaceId !== seen.spaceId || sessionKey !== seen.sessionKey) {
    setSeen({ spaceId: currentSpaceId, sessionKey });
    setTarget(null);
    setError(null);
    setLastSpace(false);
  }

  const requestAction = (nextTarget: MemberActionTarget) => {
    if (isPendingRef.current) return;

    setTarget(nextTarget);
    setError(null);
    setLastSpace(false);
  };

  const cancel = () => {
    if (isPendingRef.current) return;

    setTarget(null);
    setError(null);
    setLastSpace(false);
  };

  const confirm = async () => {
    if (!target || isPendingRef.current) return;

    const originSpaceId = currentSpaceId;
    const isSessionCurrent = captureSession();
    const ticket = toast.begin();

    isPendingRef.current = true;
    setIsPending(true);
    setError(null);

    try {
      if (target.kind === 'leave') {
        // Leaving switches spaces by itself, so only its own result says whether
        // the user is still on the space they left (they may have switched away).
        const afterSwitch = ticket.expectSpaceSwitch();
        const { movedOff } = await dispatch(leaveCurrentSpace());

        if (movedOff) {
          afterSwitch.showAfterNavigation({
            tone: 'success',
            text: `You left ${nameOr(target.spaceName, 'the space')}`,
          });
          onLeft();
        }

        return;
      }

      if (target.kind === 'revoke') {
        await revokeInvite({ spaceId: requireSpaceId(originSpaceId), inviteId: target.inviteId }).unwrap();
      } else {
        await removeMember({ spaceId: requireSpaceId(originSpaceId), userId: target.userId }).unwrap();
      }

      // The space changed mid-request; the switch already cleared `target`.
      if (currentSpaceIdRef.current !== originSpaceId) return;

      ticket.showAfterSheetsClose({
        tone: 'success',
        text: target.kind === 'revoke' ? 'Invite revoked' : 'Member removed',
      });
      setTarget(null);
    } catch (error: unknown) {
      if (isSessionCurrent() && currentSpaceIdRef.current === originSpaceId) {
        if (target.kind === 'leave' && (error as Partial<ErrorResponse>)?.code === ApiErrorCode.SPACE_LAST_REMAINING) {
          setLastSpace(true);
          const fresh = { forceRefetch: true, subscribe: false } as const;
          void dispatch(spaceApi.endpoints.getSpaces.initiate(undefined, fresh));
          void dispatch(memberApi.endpoints.getMembers.initiate({ spaceId: requireSpaceId(originSpaceId) }, fresh));
        } else {
          setError(getErrorMessage(error));
        }
      }
    } finally {
      isPendingRef.current = false;
      setIsPending(false);
    }
  };

  return { target, isPending, error, isLastSpace, requestAction, cancel, confirm };
};

export default useMemberActions;
