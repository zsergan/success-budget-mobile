# Account lifecycle

An account is `active`, `pending` deletion, `finalizing` (the deadline passed
or Delete now was accepted) or `deleted`. The server decides every state;
the app shows what it reports. Contract: the backend's
`docs/account-lifecycle-contract.md`.

## Two credentials

- The **access token** (`AUTH_TOKEN_KEY`) is the ordinary session.
- The **deletion session** (`adt_…`, 15 min, never extended) only reads the
  status, requests deletion and cancels it. It comes from
  `POST /users/account-deletion/session` with the email and password, sent
  with no credential at all.

`src/api/instance.ts` keeps them apart by the request's `credential`:
`deletion` sends only `X-Account-Deletion-Token` (an `Authorization` header is
removed, SecureStore's token is never read), `none` sends nothing, and the
default sends the access token. A deletion request carries the
`accountDeletion.credentialKey` it was sent with; once the session ends or is
replaced, the request is cancelled, and its answer is dropped as stale. A 401
to a deletion request never ends the ordinary session.

The deletion session lives in the `accountDeletion` slice, never in
navigation params or logs. It reaches SecureStore (`DELETION_SESSION_KEY`)
only while the pending screen is up or a request is unanswered, so a restart
can go on managing or check what a lost request did. It is cleared when it
expires, the server refuses it, the user logs out or leaves management,
cancellation succeeds, or the account is deleted.

## Restricted mode

`accountDeletion.screen` set means deletion management replaces the app:
`RootNavigator` renders only its screen, the launch loads no profile or
spaces, and no tab or space screen mounts. The launch restores a stored,
unexpired deletion session before reading the access token.

Ways in:

- Signing in to a pending account answers `403 ACCOUNT_DELETION_PENDING`;
  Sign In then opens a deletion session with the same password. After
  recovery the screen says the new password works and deletion is still
  scheduled; recovery never reactivates the account.
- Scheduling from Account settings ends the ordinary session
  (`logoutMe({ reason: 'deletionScheduled' })`) and keeps managing.

## Requesting deletion

Account settings → Delete account (`DeleteAccountScreen`) explains what
happens, asks Delete in 7 days or Delete now and the current password, and
Continue opens a deletion session with it (`400 INVALID_CREDENTIALS` stays
beside the field; a 429 holds Continue). One confirmation worded for the
choice follows; nothing is sent before it, and Back ends that session.
`settleDeletion` follows the answer: `pending` opens the pending screen,
`deleted` the receipt, `active` says nothing applied. The session is the
operation identifier: a lost answer reads the status with it and is never
sent again; if the status cannot be read either, only Check again is
offered.

## Managing and outcomes

The pending screen offers Cancel deletion, Delete now (after its own
confirmation) and Log out; one action at a time, the others locked. Past
the deadline (`can_cancel` false, or `finalizing`) only the wait is shown,
checked every few seconds until the receipt. A cancellation saves the new
access token, holds earlier pending writes for the user to send or discard
and shows Deletion cancelled while the launch loads the account; a lost
cancellation is settled by the status, and an `active` status without a new
token opens Sign In with "Deletion cancelled". A `deleted` status runs
`finishDeletedAccount`: credentials, caches, the invitation and the
account's stored data go, and Account deleted shows before Welcome.

## The deleted account's data on this device

The selected space, an unfinished space creation and unsent transaction
writes (every stored format) are kept per user id, so removing them needs
the account's id, which only the server can vouch for:

- The session answer and every status name it (`user_id`, `null` in a
  receipt). A sign-in to a pending account knows only the address until
  then; a status fills in what a session saved by an older build lacked.
- A sign-in whose session answers with a deleted receipt (the deletion
  finished meanwhile) cleans up by the session's `user_id` and opens Account
  deleted, the same as any confirmed deletion; it never signs in again.
- Before Delete in 7 days or Delete now is sent, the id is learned (a status
  read if still unknown) and saved with the session; if it cannot be saved,
  nothing is sent.
- Scheduling and cancelling keep the drafts. After a confirmed deletion the
  account is marked in SecureStore (`DELETED_ACCOUNT_CLEANUP_KEY`), its data
  is removed behind any save already queued, and the mark goes once all of
  it is gone. A failed or interrupted removal is retried when the app next
  starts, and Account deleted says so.
- A session saved by an older build, without the id, whose account was
  already deleted cannot be matched to stored data: nothing is removed and
  Account deleted says it may remain. No other account's data is touched.

The status (`GET /users/account-deletion/status`) is RTK Query data cached
per deletion session. It is asked again on opening, on every return to the
app and when the server's remaining time (`scheduled_for − server_time`)
runs out; the device clock only schedules the check. A session that expires
or is refused shows "Sign in again", which opens Sign In with the address.

## Sign-in notices

When the app signs out on its own with something to say (password changed,
change unconfirmed, session ended), `logoutMe({ notice })` or
`signInNoticeGiven` stores it in `auth.signInNotice`; a later logout with no
notice keeps it. Once Welcome is up, `useSignInNotice` opens Sign In over it
with the address and the notice; a `recovery` notice opens Forgot password
over Sign In instead.

## Changing the password

`POST /users/password-change` ends every session on success, this one
included, so the app signs out and Sign In says "Password updated.". A wrong
current password (`400 CURRENT_PASSWORD_INVALID`) stays beside the field and
keeps the session; a 429 holds Save for Retry-After. Nothing is sent while
NetInfo confirms there is no internet. A lost answer may follow a change
that committed, so nothing is read to decide and nothing is sent again: the
fields are emptied, the session ends and Sign In opens with the address and
"We couldn’t confirm the password change", which says to try the new
password, then the old one.
