# ZT FX Studio — notes

## What this is
A browser video/text compositor. New studio app lives at `index.html` + `src/`.
The original single-file editor is preserved untouched at `ztfx.html` (linked as "Classic version").

## Run
- `bun run dev` → Bun static server on $PORT. No build step for the modular app.
- `bun run build-single.ts` → regenerates `ztfx-studio.html`, a self-contained single-file build
  (inline CSS + bundled JS) that can be downloaded and opened directly with `file://`.

## Architecture
- `src/js/store.js` — state, undo/redo, autosave (localStorage), ratio + composition math.
- `src/js/render.js` — single canvas renderer used by preview and export. Layer is drawn to an
  offscreen canvas, effects applied there, then composited with blend + filter.
- `src/js/effects.js` — effect catalog (params + colours). Render hooks live in `render.js`
  (`PIXEL`, `COPY`, `FILTER_EFFECTS` sets decide where each effect runs).
- `src/js/inspector.js` — right panel tabs: Layer / Effects / Format / Motion / Project, plus sheets.
- `src/js/app.js` — bootstrap, home screen, playback loop, timeline, keyboard shortcuts.

## Decisions worth remembering
- Effects model the *looks* of AE / Alight / Blurrr / CapCut as presets; no third-party plugin
  format (.aep, .xml) is imported. Skins are chrome-only, never touch layers.
- Core effects run at a capped resolution (640 preview / 900 export) then upscale, to keep
  per-pixel work usable on phones.
- Adding a new effect = catalog entry in `effects.js` + a case in `pixelEffect` or `copyEffect`.
- Export video is real-time MediaRecorder (WebM), still frames are PNG, project files are
  `.ztfx.json` with media embedded as data URLs.

## Fixed (session notes)
- **Undo/redo** rewrote history in `store.js`: snapshots now store the state *before* a
  change (`recordChange` compares against `lastSnapshot`). Continuous edits commit with
  `quiet: true` and batch into one undo step via a 600ms idle `flushHistory`.
- **`build-single.ts` must use function replacers** in `String.replace`. String replacers
  treat `$$` as an escape and collapsed our `$$` query-all helper into `$`, which broke the
  portable build at startup. The build now self-checks that `$$(` survives and that
  asset links are inlined.
- `.segmented` must not use `overflow: hidden` — on a flex container it collapses the
  content box to a 2px strip. Rounded ends are set per first/last button instead.
- Stage canvas is `#view`; the app holds it as `viewCanvas` and guards the 2D context.
  Never name a bundle-scope variable `view` (shadows the element in the IIFE).
- Skins: home cards apply directly; the editor sheet goes through `#skinConfirmGo`.
  All five must differ in bg, `--accent`, timeline height and `.editor-body` columns.
- Ease graph shows all 8 curves from `easing.js` (`EASE_LIST`), not a prefix slice.

## Mobile layout rules (phone-first)
- The inspector is `position: fixed` below 860px, so `.editor-body` must use
  `grid-template-columns: minmax(0, 1fr)` (one column) — leaving the `330px`
  track sized the grid and pushed the page to 480px on a 390px phone.
- `#inspector` lives inside `#editor`, which has `z-index: 2`. The scrim is 40, so
  opening the panel must add `.panel-open` to `#editor` (z-index 46) and the panel
  uses 47, or every tap lands on the scrim. Sheets are body-level and unaffected.
- Below 560px: timeline 132px, toolbar scrolls horizontally, tabs scroll
  horizontally, checkboxes 20px, ranges 34px tall, colours 34px.
- Mobile entry point for the panel is the `.tool[data-tab]` buttons in the toolbar
  (Effects / Ratio / Motion), not a separate toggle.

## Effects + import hardening
- `tint` and `fade` were in **no** render set (adding them did nothing). Colour washes are
  now a `WASH` set handled by `washEffect()` with `source-atop`, run between pixel and copy
  effects. `flash` moved to WASH. Defaults raised so the effect is visible on add.
- `shake` biases its sine so it always displaces (sin could land exactly on 0).
- Custom ratio: `applyCustomRatio()` read the hidden sheet's `#ratioW` before the visible
  panel's `#cw`, so every apply sent 4:5. It now reads whichever is visible.
- `setRatio` reduces by gcd and only scales >1000, so 1000:1618 stays golden (500:809)
  instead of clamping to a square.
- `readPreset` is async: the paste handler must `await` it or a rejection escapes the
  try/catch as an unhandled page error.
- `sanitizeLayer()` in `store.js` is applied to every importer result in `readPreset`.
  It clamps numbers, validates colours/enums, drops unknown effect ids, and repairs
  bad keyframes, so a hostile preset cannot put NaN into the project.
