# Sheets and confirmations

Every modal surface is a `@gorhom/bottom-sheet` modal wrapped by
`src/components/Modals/BottomSheetModal/BottomSheetModal.tsx`. App
confirmations and messages use `ConfirmationSheet`
(`src/components/ConfirmationSheet/`), never `Alert.alert`; native
interactions (the share sheet) stay native. These are the
constraints that are easy to break when adding a caller.

## Showing and hiding

- Drive a sheet from state with `useSheetPresence(isVisible)`, not by
  calling `present()`/`dismiss()` yourself. The library leaves a sheet that
  was dismissed before it was shown, or after it already closed, stuck
  dismissing, and its next `present()` renders nothing.
- Its `settleDismiss()` goes in the sheet's `onDismiss`. It returns true
  only when the sheet closed itself (swipe, backdrop), so the owner can
  treat that as a cancel, while a close the owner asked for is not one.
- Keep rendering the last content while the sheet animates away
  (`ConfirmationSheet` and History's `FilterSheet` cache it); the owner's
  value is already null by then.

## Sizing and motion

Pick the sizing by the shape of the content:

- `dynamicSizing`: the content's root is one `BottomSheetView` or
  `BottomSheetScrollView` holding all of it (History's `FilterSheet`, the
  range picker). The library measures it, waits for that before opening,
  and caps it below the top inset; a longer scroll view scrolls.
  `showHandle` adds the drag handle.
- `fitContent`: a header and actions around an inner scroll view (the
  transaction flow, confirmations, Date). The library's sizing
  would see only that inner scroll view, so the wrapper measures the whole
  content itself. That content is laid out apart from the sheet's height
  (absolutely, capped by the screen): inside the library's container its
  height followed the snap point measured from it, and a first opening
  grew about 20 pt a frame before it settled.
- Neither: a fixed `snapPoint`. The library lays its content out apart from
  the sheet's height, so it can run past the screen; `fillContent` bounds it
  to what is visible, above the keyboard too (the limit editor, the
  currency sheet, whose list scrolls inside it).

Every sheet opens and closes with `SHEET_ANIMATION`: 250 ms, cubic
ease-out, no bounce. Don't pass other timings from a screen. With Reduce
Motion on, the system setting skips the movement and the close still
reports `onDismiss`. A sheet whose content mounts a heavy native view (the
date picker) can stall the UI thread while it opens; a timing animation
then skips the stalled frames instead of slowing down.

## Gestures

Every sheet takes the iOS gestures through the wrapper; a caller adds no
gesture of its own.

- A backdrop tap closes a dismissible sheet. An owner that decides itself
  whether it closes (the transaction flow, confirmations, Edit name) passes
  `onBackdropPress`; the wrapper then draws `OwnedBackdrop`, which only
  reports the tap. The library's backdrop attaches no tap at all with
  `pressBehavior="none"`, so its `onPress` alone never runs.
- A sheet drags down from its handle and from its content. A
  `BottomSheetScrollView` inside scrolls first and drags the sheet only
  from its top. Any drag puts the keyboard away first
  (`enableBlurKeyboardOnGesture`): a content drag with the keyboard up
  otherwise left the sheet halfway down beneath it.
- A control inside a sheet that follows a drag (the custom colour's
  saturation area and hue bar) takes it with its own Gesture Handler pan
  (`minDistance(0)`), which starts before the sheet's or the scroll view's
  pan can. A JS responder cannot keep it: the sheet's native pan cancels it
  after a few points, even with `onResponderTerminationRequest` refusing.
  As anywhere on iOS, a touch on a scroll view still moving after a flick
  belongs to the scroll.
- Android Back does what a backdrop tap does. An owner that answers Back
  itself with `useBackPress` (the flow, confirmations, the currency sheet,
  limit inspection, the editor's date sheet) passes
  `handlesBackPress`.
- While `isDismissible` is false (a write runs) no tap, drag or Back closes
  the sheet; the owner hiding it still does.
- Recorded exceptions: the back swipe of the transaction and category
  editors is off while there is something to ask (see the transaction flow
  below), and the limit editor
  fills the screen, so its backdrop lies under the status bar and it closes
  by a drag or ✕, like a full-height iOS sheet.

Screens: every pushed route goes back with the native edge swipe. Lists
with a search field dismiss the keyboard when dragged
(`keyboardDismissMode="on-drag"`); form screens (`FormLayout`, built on
`RootLayout`) also dismiss it on a tap outside a field.

## Keyboard

A sheet that rises with the keyboard stays risen if it renders as the
keyboard starts to go (a race in the library). Open a sheet from a screen
that may have the keyboard up through `afterKeyboardHides`
(`src/shared/utils/keyboard.ts`), as `useConfirmation` and `InputPicker`
do: it dismisses the keyboard and shows the sheet once it has gone.

## Stacking

- `ConfirmationSheet` is the only sheet that opens over another one
  (`stackBehavior="push"`): the sheet below stays in place with its state,
  e.g. a record's details. Only the top sheet takes a swipe or the
  backdrop, and `useBackPress` gives Android Back to the most recently
  enabled handler alone.
- Anything else a sheet leads to (another sheet, a screen) waits until that
  sheet has gone: close it, then act from its `onDismiss`.

## Limit inspection

A category or group limit opens `LimitDetailsSheet`, read-only; only its
Edit limit leads to the editor (`useLimitInspection`).

- The open limit is a space, session and limit id, read from the limits
  query's `currentData`, never a copy. A space switch, a logout or the
  screen losing focus closes it for good; so does a successful result
  without that limit (deleted, or now the monthly total). A failed refresh
  keeps it, under the refresh banner with Retry.
- Edit limit waits for the search keyboard to go, closes the sheet and
  opens the editor from its `onDismiss`, for the latest version of the
  limit and only in the same space, session and screen. Leaving any of
  them drops it for good, even if the user is back before the sheet has
  gone; so does choosing another limit meanwhile. The editor's save,
  delete or close returns to the overview; inspection does not reopen.

## The transaction flow: a sheet and a screen

`transactionFlow` decides what is on screen; nothing navigates on its own.

- `TransactionFlowSheet` shows the details, an unavailable record and a new
  record's confirmation, and only while the app's own screen is in front:
  a screen pushed over it (an invitation) holds the sheet back.
- The form (New and Edit) is the `TransactionEditorScreen` route, with the
  full category list as a route over it. Date is a sheet the editor
  owns. _Create a category_, from the form or the list, pushes
  `CategoryEditorScreen`, the screen Categories uses, with the draft's
  type and its `draftId` (and the list's route key).
- `useEditorRoute` pushes the editor once the flow has a form and the sheet
  has finished closing. When the flow lets the form go (a save, Back, a
  space switch) the editor removes exactly its own route, and the
  category list removes itself;
  any other route on the stack stays, in focus if it was.
- A picker that waits for the keyboard (`usePickerDelay`) opens only if it
  is still the last one asked for, on the same draft, with its screen in
  front.
- A category editor route answers for itself: its save goes to the draft
  (`categoryCreated`) and takes the editor off the stack, with the list
  when the list is right under it. Once the route has gone (Back, a space
  switch, the flow ending or replaced) a late answer still creates the
  category but changes neither the draft nor the stack.
- Every way out of the editor (header Back, Android Back, the back swipe)
  goes through the flow (`useFlowClose`), so it never leaves a draft
  behind or closes during a write. iOS cannot hold a back swipe, it snaps
  the screen back after it has gone, so while there is something to ask
  (changes, an open save, a write, the date picker, a sheet or
  confirmation over the form) the swipe is off and `usePreventRemove`
  sends Back to the flow. An untouched form leaves with the swipe and
  closes its flow on `beforeRemove`. The category editor holds its own
  Back the same way: an open delete question takes Back first (it closes
  alone, or holds while its request runs); otherwise it asks _Discard
  changes?_ when something was typed and waits while a save runs.
- A result that ends the flow from the editor (a delete, a create found
  deleted) is a toast handed to the next screen with `showAfterNavigation`,
  before the flow ends.

## Results and errors

- An error of the open sheet stays in the sheet, never a toast. One that
  arrives once the sheet has started closing would vanish with it, so it
  becomes a toast after the close; `useSheetPresentation()` tells content
  whether its showing is still on screen, and changes without re-rendering
  the sheet.
- A result that closes the sheet (a delete, a removal) is a toast shown
  once every sheet has finished closing: `confirm(action, completed)` in
  `useConfirmAction`, or a ticket's `showAfterSheetsClose`.
- A toast already on screen for other work moves to the top while a sheet
  is up. Details: `docs/toasts.md`.

## Pending actions and stale confirmations

- An action whose `onPress` returns a promise locks every action, the
  swipe, the backdrop and Back until it settles, for that opening only: an
  action an earlier opening left running neither holds a later one nor,
  settling, unlocks it. While the owner's request
  runs (`isPending`) the primary action shows it and the same things are
  blocked, unless `isDismissible` allows closing meanwhile. The owner
  hiding the sheet always closes it.
- A confirmation belongs to the scope it was asked in, and is dropped for
  good once that changes, even if the scope comes back: the session and space for `useConfirmAction` and
  `useConfirmation`, the draft and view for the transaction flow
  (`useFlowConfirmation`). Its `settle()` returns false when the choice no
  longer applies, and the caller must then do nothing.

## Tests

Real reanimated cannot load in Jest, and the wrapper imports it for its
timing: a suite that renders the real wrapper mocks
`react-native-worklets` and `react-native-reanimated` with their own
mocks. Mock the sheet with
`@components/ConfirmationSheet/testing` (see its header); it tracks the
open sheets, and `holdDismissals()` keeps a closing sheet on screen so a
test can check that nothing opens before it has gone. Its
`pressSheetBackdrop()` / `tapBackdrop()` press the backdrop as a device
does: the library's backdrop with `pressBehavior="none"` takes no tap, so
a test cannot pass on an `onPress` that never runs.
