# Command bar button highlights

`profile/chrome/_ie8hl.css` is generated. It draws the hover, pressed and menu-open frames of the command bar buttons from the exact pixels of
the IE8 shell's frames (1px-wide columns: the 4 left columns, the 4 right columns, a face column and, for a button with an arrow half, the
divider columns 15px from the right edge), so a frame is the same at any width and nothing is stretched.

- `hl_spec.json`: the measured pixels (small = 24px frames, large = 32px frames; hover, pressed, and for split buttons main-pressed and
  arrow-pressed divider columns). Captured from the IE8 shell with `gen_hl.py` / `spec.py` (they read screenshot crops that are not kept here).
- `emit_hl.py`: writes `_ie8hl.css` from `hl_spec.json`. Run `python emit_hl.py` and copy the result to `profile/chrome/`.
  It also holds the layout offsets that make the buttons sit where IE8's do in each label mode.

Timing, measured in the IE8 shell: 4 equal steps over 0.25s, both ways; pressed frames at once.
