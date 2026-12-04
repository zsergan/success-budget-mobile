# Launch

From a cold start or a sign-in to Welcome or the app. The state lives in the
`launch` slice (`src/redux/state/launch/`), one attempt at a time; the screen
for it is `src/screens/Launch/`.
`RootNavigator` starts an attempt when it mounts and again when a session
begins on Welcome; the store itself starts none, so a store built in a test
sends nothing on a sign-in.

## Stages

1. **Resources** — the Plus Jakarta Sans fonts, loaded from the app bundle
   (`src/shared/fonts.ts`). The system launch screen stays up until they
   settle, so the first frame never swaps its typeface.
   The theme preference is restored beside them (`ThemeProvider`, outside
   the `launch` slice): the first frame waits for it for at most 1 s, then
   draws with System and ignores a later read.
2. **Stored session** — a deletion session left by the previous run comes
   first: unexpired, it opens deletion management and nothing else loads
   (`docs/account-lifecycle.md`). Then the token in SecureStore. None saved: Welcome, with
   no request. Unreadable, or no answer by the deadline: a failure to retry,
   never "signed out". Only the read of the current attempt may settle the
   session; a late one, after a timeout, a newer attempt, a sign-in or a
   logout, changes nothing.
3. **Session** — `GET /users/profile`. A `401` (`code: UNAUTHORIZED`) ends
   the session through the HTTP client and opens Welcome; no other status
   signs the user out.
4. **Required data** — the spaces list and the space to open (below).
   Nothing else of the space is required: its currency comes with it, and
   a new or empty space takes a transaction at once. An empty spaces list
   opens the app. Categories, limits, the month's figures and activity
   load after entry; their blocks show their own states.

An attempt is cut off after 30 s (each request keeps its own 20 s timeout),
its requests are cancelled, and anything an older attempt or an ended
session reports is ignored. Try again starts one new attempt and reuses
what earlier stages already loaded; after a 429 it waits for Retry-After.

Failures are told apart by what the user can do: `offline` only when NetInfo
confirms the internet is unreachable, `unreachable` for no answer or a
timeout, `server` for a 5xx or an unexpected 4xx, `rateLimited`, `storage`
and `resources`.

## The space the app opens in

The active space is saved on the device per account (AsyncStorage,
`activeSpace.v1.<profile id>`, the id only) every time it changes, whatever
changed it: a switch, a created space, an accepted invitation or the
fallback after leaving or losing a space (`space/storage.ts`,
`startActiveSpacePersistence`). Writes of one account go out in order; a
failed one is dropped and never holds up the switch. A selection that
becomes empty removes the entry. A logout keeps it, so signing back into
the same account opens the same space, and another account has its own.

The launch makes the first selection itself. While one runs, the spaces
list's listener (`space/listeners.ts`) picks nothing on its own: it would
open, and save, the personal space before the saved one was read. It still
moves a selection off a space the list no longer has. The saved id is read
once the profile names the account, beside the spaces request, and the
space is the first of:

1. the space already selected in this session, if the list has it (a
   launch run again in the same session);
2. the saved space, if the list has it;
3. `pickFallbackSpaceId`: the personal space, else the lowest id, else
   none.

"The list" is the cached one at that moment, not the answer the launch got:
a space lost while the saved id was being read is no longer in it.

An empty list selects nothing and removes the saved id.

The saved id is optional. The launch waits for it for at most 1 s
(`ACTIVE_SPACE_READ_TIMEOUT_MS`); a missing, malformed, unreadable or slow
value means the fallback, and is no launch failure. A read that answers
after the wait, after a newer attempt started or after the session ended
selects nothing.

## System launch screen and first frame

There is no minimum display time. The native splash is hidden on the first
layout of the navigator (`RootNavigator`), or by `ErrorBoundary` on a crash;
waiting and errors are shown by the Launch screen, which is interactive.

The images come from the mark geometry: `npm run brand:assets` writes them to
`assets/` (see `scripts/export-brand-assets.mjs`).

|                      | iOS                                                                           | Android 12+                                                                    |
| -------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| System launch screen | Mark, name and tagline in one 260pt image, its centre 38pt above the screen's | The mark alone, 74dp wide, at the window's centre                              |
| Why                  | The storyboard centres an image of any content                                | The system draws only an icon, clipped to a 192dp circle inside a 288dp square |
| First frame          | The same lockup at the same place; nothing moves                              | The mark at the window's centre, the name and tagline fading in under it       |
| Background           | `#F6F7F9` (`colors.bg`); dark `#0E1218`                                       | `#F6F7F9`; dark `#0E1218`                                                      |

So the Android lockup sits lower than the design's frame: moving the mark up
after the system splash would be a visible jump.

## Theme

The app follows the stored theme preference (`ThemeProvider`), System by
default. `userInterfaceStyle: automatic` lets both platforms report the
device's appearance; Android does it through its `DayNight` app theme, since
the flag alone needs `expo-system-ui` there. A manual choice is also applied
to native surfaces (alerts, keyboards, pickers) with `Appearance.setColorScheme`,
and cleared with `'unspecified'` for System.

The system launch screen follows the device, not a manual choice: its light
and dark images and backgrounds (`#F6F7F9`, `#0E1218`) are chosen before any
JavaScript runs. The first frame waits for the preference, so the app itself
never draws in the wrong theme.
