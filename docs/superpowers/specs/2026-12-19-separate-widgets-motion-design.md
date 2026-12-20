# Separate widgets, and motion that explains what's happening

**Why:** on wide screens each column was drawn as one panel with hairlines between widgets (#151).
It reads as clumped, and dragging a widget out of a panel left it see-through. Students should see
each widget as its own thing, and moving around the desktop should feel smooth and physical.

**What changes**
- Every widget is its own card again, with room between cards and a soft shadow over the
  wallpaper; a card lifts a little on hover.
- Dragging: the card lifts out solid, slightly larger with a deeper shadow; an outlined gap shows
  where it will land while neighbours slide aside; on release it settles into place.
- Switching Overview / Academic / Personal: the new view's cards rise in one after another
  (about 300 ms in all) and the tab underline slides across.
- A tool opened from the dock grows out of its icon and shrinks back on close.
- Quick and quiet, not bouncy. "Reduce motion" turns all of it into instant changes.

**Approaches considered**
1. **Drag a snapshot, leave an outlined gap (picked).** The original card stays in the list as the
   gap; a copy of what it looks like follows the pointer. Widgets with state (the focus timer, notes)
   are never mounted twice.
2. Render the widget itself a second time as the dragged copy: live, but a running timer or a note
   being typed would exist twice.
3. Keep moving the card itself (today): no way to show where it will land.

**Not in scope:** new widgets, changing what any widget shows, the phone layout (one column already
has separate cards).
