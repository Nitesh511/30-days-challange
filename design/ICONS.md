# 30 Days: icons

## In-app icons (`src/icons`)
`<Icon name size color />`. 24 grid, 2 px stroke, round ends (a felt tip), 2 px margin. Use 24; 20 beside small text. Not below 20.

**How they are drawn.** Each icon is one white picture (24/48/72/96 px), rendered from vector sources, and coloured by the phone with `tintColor`. It is an ordinary native image: no Skia canvas per icon, no work in JS, the bitmap is shared. A Skia canvas for each icon would be one GPU surface each. Up to 32 dp they stay sharp; for something larger, add a size in `render.js`.

- **settings** is a six-tooth cog with a hole. Short rays would look like a sun.
- **bell-off, sound-off** use a slash. Never an X: in this app an X means "done".
- **close** is a thin, even X. Do not show it in red.
- **flame** is the streak mark. Not a button.
- Red `#C4161C` on the dark wall is too weak for a thin icon. Use `onWall`.

## App icon
One page of a tear-off calendar, "30" in the calendar's own type (Besley), crossed off with the app's own marker. One page = one day = one X. The second stroke is longer and pulled up to the right, like a tick, so it reads as "done". The wall is the app's wall, deeper, so white paper stands out on any wallpaper.

Rejected: X on a plain page or over a month grid (reads as "delete", "cancelled"); close-up of one square (tic-tac-toe, lost on light wallpapers); the pen as second stroke (unclear at 48 px); X over a big 30 (hides both); yellow wall (easy to find, but red + black + yellow is a warning sign).

## Making them again
With the preview server on 8090: `node assets/icon-source/render.js ui` or `... app`.
- `ui-icons.js`: paths of the in-app icons.
- `app-icon.js`: calendar, wall, one-colour version, status bar icon.
- `marker.sksl`: copy of the marker from `src/motion/ink.ts`; `ink.png` is what it draws. Copy it again if the marker changes a lot.

Splash background = the wall in `src/theme.ts` (`#8FAFAA`, dark `#2B3836`). Change both together.
