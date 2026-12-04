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

The status (`GET /users/account-deletion/status`) is RTK Query data cached
per deletion session. It is asked again on opening, on every return to the
app and when the server's remaining time (`scheduled_for − server_time`)
runs out; the device clock only schedules the check. A session that expires
or is refused shows "Sign in again", which opens Sign In with the address.

## Sign-in notices

When the app signs out on its own with something to say (password changed,
change unconfirmed, session ended), `logoutMe({ notice })` or
`signInNoticeGiven` stores it in `auth.signInNotice`; once Welcome is up,
`useSignInNotice` opens Sign In over it with the address and the notice.
