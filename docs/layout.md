# Layout across phones and text sizes

The design is drawn for one phone at the default text size. The layout has to
hold on the phones people actually use and at the text size they set in iOS.

## What it is checked on

| Class     | Width     | Phones                          |
| --------- | --------- | ------------------------------- |
| `compact` | ≤ 389pt   | iPhone SE (375×667), 12/13 mini |
| `regular` | 390–427pt | base models and Pro (393–402)   |
| `large`   | ≥ 428pt   | Plus and Pro Max (428–440)      |

A phone at most 700pt tall (the SE, with a home button) is also `isShort`.
Text sizes: the default (Large), the largest standard size (XXXL) and an
accessibility size (AX3). Portrait only.

## The layout in a style factory

`useThemedStyles` passes the active `Layout` (`src/shared/layout.ts`) as the
factory's second argument; a factory that does not take it is still built
once per theme. Components outside a stylesheet read it with `useLayout()`.

```ts
const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    content: { paddingHorizontal: screenPadding(layout) },
    title: { fontFamily: theme.fonts.bold, ...textRole('titleLg', layout), color: colors.text },
    button: { ...fitHeight(52, theme.lineHeights.bodyLg), borderRadius: theme.radius.md },
  });
```

- **Text and gaps follow the width a little.** In a style factory, sizes from
  the theme and literal font sizes, line heights, gaps, margins and paddings
  go through `scaleFont(size, layout)` (half the width difference from the
  393pt design, as react-native-size-matters' `moderateScale` does: about
  -2.5% on an SE, +6% on a Pro Max) and `scaleSpace(size, layout)` (the width
  ratio, clamped to 0.9-1.1). A hero figure passes `factor` 1 to follow the
  width fully. Components that compute geometry from module constants (the
  toast) keep design sizes.
- **Screen insets follow the width class.** `inset(value, layout)` keeps a
  design value on a `regular` phone, takes 20% off on a `compact` one and adds
  10% on a `large` one; `screenPadding(layout)` is the screen's side padding.
  Icons, radii and hit targets keep their design size on every phone.
- **Text follows the system size.** `allowFontScaling={false}` is only for a
  glyph inside a fixed-size graphic, such as an avatar's initial.
  Headings are capped through `textRole` (display and `titleLg` at 1.3×,
  `titleMd`/`titleSm` at 1.6×) so they leave room for the content; body text is
  not capped. A size drawn in a role's place (an amount, a line height of its
  own) uses `capRole(role, size, layout)`. Text that already sets
  `maxFontSizeMultiplier` (the Welcome headline, the logo, chart labels) is
  capped there; capping its style as well would shrink it below the cap.
- **A box around text never has a fixed `height`.** `fitHeight(height,
lineHeight, border)` gives the same box at the default size and lets it grow
  with its text. A box that centres its content, or a segmented switch with
  its own padding, takes `minHeight` instead. Fixed sizes stay on things
  without text: icons, avatars, swatches, progress tracks, skeletons.
- **Rows give way under large text.** When `layout.isLargeText` (above 1.15×)
  a row of label and value wraps or stacks, and a grid drops a column
  (`useCategoryColumns`). `isAccessibilityText` (above 1.6×) is for layouts
  that have to change shape altogether.
- **Content runs under the glass.** The tab panel floats over every tab's
  scene; `useTabBarInset()` gives its measured `obstruction` (the panel plus
  its gap to the bottom edge), which scrolling content adds to its bottom
  padding (`FrameScrollView` does it) and FABs sit 12pt above. Screens on the
  root stack have no panel and get zero. The glass header of Home, History,
  Stats and Limits is measured the same way (`useGlassHeader`): the content
  starts 4 pt below its rows (`contentTop`), refresh spinner and scroll
  indicators included, so an open search or larger text move it by exactly
  the header's growth. The Stats drill-down, whose first line is a context
  rather than a card, starts 4 pt past the pinned header's 18-pt fade. In a list that keeps its position, the
  clearance is a spacer in the list header rather than the container's
  padding. Text in the pinned header stops at the headings' 1.6× cap so it
  never covers the content; tab labels at 1.5×.
- **A pushed screen has one header.** Every signed-in screen pushed over a
  tab (Account settings, Change password, Delete account, Members, Create a
  space, Join a space, New/Edit transaction, the category list, Categories,
  New/Edit category, the Stats drill-down) passes `header` to `ScreenFrame` or `RootLayout`
  (`isPushed` to `FormLayout`): `PushedHeader` draws Back (a 34 pt tile with
  a 44 × 44 target) and a title-sm title, pinned over the status bar with
  the glass header's material, and at most one trailing item. Controls that
  stay with the header (Categories' search and segments) go under the row
  as its `accessory`, in the same glass. Its measured
  height is `useScreenTopInset()`, so `FrameScrollView` starts the content
  below it and scrolls it under it; other content reads the inset itself,
  and a scroll view with fields passes it to `useFieldRevealScroll` so a
  focused field is revealed below the header. On Android `ScreenFrame` puts
  the content in the header's blur target. With larger text only the title
  grows (1.6× cap) and wraps to two lines; Back and the trailing item keep
  their size, and the keyboard never moves the header. Signed-out forms keep
  `FormLayout`'s large title, full-screen states their own layout and sheets
  their own title.
- **Everything scrolls.** A screen's content sits in a scroll view
  (`RootLayout`, `AuthFormLayout`) so it stays reachable on an SE at AX3.

## Tests

Pure helpers are tested in `src/shared/layout.test.ts`. To render a component
in a given layout, mock `@hooks/useLayout` with `getLayout({ width, height,
fontScale })`, as `src/hooks/useThemedStyles.test.tsx` does. Jest's default
window is 750pt wide, so an unmocked render is in the `large` class.
