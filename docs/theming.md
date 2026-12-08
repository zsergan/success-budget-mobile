# Theming

The app has a light and a dark theme. The preference (Light, Dark or System,
System by default) is local to the installation, outlives sessions and spaces,
and is stored under `THEME_PREFERENCE_KEY`. Startup and native surfaces:
`docs/launch.md`.

## Where colours live

- `src/shared/theme.ts` is the only palette. Both schemes implement one
  `ColorTheme`: semantic `colors`, `elevation` presets (card, modal, segment,
  fab, accentGlow, toast), the `categories` appearance of each `AppColor`, and
  the `gradientCard` the Total limit is drawn on. Add a token there when a role needs its own value in either
  scheme; never a literal in a screen.
- A category's colour is a preset (`AppColor`) or a custom `#RRGGBB`. Draw
  it only through `resolveCategoryAppearance` (`src/shared/categoryAppearance.ts`)
  or `useCategoryAppearance()`, never by indexing `categories`: a preset
  takes the theme's tones, a custom colour its saved RGB, darkened (light)
  or lightened (dark) in 12% steps until it has 3:1 contrast with
  `surface`, with the same tint. Glyphs, tiles, chart segments and bars all
  use that one look; a selection is a neutral ring and check on top of it.
  Member avatars keep their own preset tones.
- Home's blocks are content platforms on `card` with a 1 px `hairline` and no
  shadow; shadows stay on floating layers (glass header, tab bar, +, sheets,
  toasts). Other screens still draw their cards on `surface`.
- The toast is the `elevated` surface with a `line` outline and the light
  `toast` shadow, so it stays apart from a sheet in both schemes; its type
  marks use `toastOk`, `toastWarn`, `destructive` and `text`, with the sign
  in `onToastMark`.
- The `glass` group is the translucent material of the floating tab panel and
  the tabs' glass header: a tint (`panel`, or the `header` gradient fading to
  `headerClear`), an `outline`, chip and selected-tab fills and the panel's
  `shadow`. `GlassSurface` (`src/components/GlassSurface/`) draws it: a blur
  under the tint, opaque in `colors.bg` (or the given colour) when Reduce
  Transparency is on, live, or when blur is unavailable. On Android the blur
  samples a `BlurTargetView` (each tab scene, and the content under each glass
  header) and needs API 31; below that the material is opaque.
- Home, History, Stats and Limits share one pinned header, `GlassHeader`
  (`src/components/GlassHeader/`): the screen draws its rows, the header
  covers the status bar and fades out 18 pt below them. Controls on it use
  `glass.chip` fills; a selected chip is solid `colors.text` with
  `colors.bg` text in both schemes.
- The default `theme` export (fonts, sizes, spacing, radii) is the same in
  both schemes and stays static.
- `ThemeProvider` resolves the preference and the device appearance into the
  active `ColorTheme`; `useTheme()` reads it.

## Writing a screen or component

- **Styles**: `style.ts` exports a factory of the theme, and the component
  reads it with `useThemedStyles`, which builds it once per theme.

  ```ts
  const createStyles = ({ colors, elevation }: ColorTheme) =>
    StyleSheet.create({ card: { backgroundColor: colors.surface, ...elevation.card } });
  export default createStyles;
  ```

  ```tsx
  const styles = useThemedStyles(createStyles);
  ```

  A factory can also take the `Layout` as a second argument, for insets and
  text that follow the phone and the system text size: `docs/layout.md`.

- **Colours outside a stylesheet** (icon and SVG colours, spinners, gradients,
  placeholders, chart data) come from `useTheme().colorTheme` in the
  component. A colour map belongs inside the component or behind a function
  of the theme, never at module level, where it would keep the first theme.
- **Pure helpers** take the theme or its colours as an argument
  (`getBreakdownAppearance(group, colorTheme)`, `toBarData(…, colors)`); data
  transforms never call hooks.
- **Memoised values** that hold a colour list the theme among their
  dependencies.
- **Shared components** already follow the theme; prefer them to restyling
  native elements. Text inputs pass `keyboardAppearance={scheme}`.
- No light/dark branches: a role that differs between schemes is a token.
  The only `scheme` checks live in shared plumbing (navigation base theme,
  status bar, blur tint).

## Guardrails

`npm run lint` rejects, under `src/`, colour literals (hex, `rgb()`/`hsl()`,
`white`/`black`) and built colour strings, the removed fixed-theme exports,
reading `Appearance`/`useColorScheme` outside `ThemeProvider`, and
`=== 'dark'`/`'light'` comparisons in screens (`eslint.config.js`,
tested in `eslint.config.test.js`). `src/shared/theme.ts`, tests and the
asset scripts are exempt. A justified exception (a mask's luminance, alpha
added to a token) gets a one-line `eslint-disable-next-line` with its reason.

## Tests

Every test render gets the light theme from `jest.setup.js`. To check a theme
switch, render with `renderWithTheme` (`ThemeProvider/themeTestUtils.tsx`) and
call `setTheme('dark')`; assert that state and mounted children survive.
