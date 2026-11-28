// The drop-down arrow at the right end of the address box (IE8's address list button): pressing it opens the list of addresses
// below the box, with the box focused and its text selected; pressing it again closes the list.
window.addEventListener('load', function() {
  const box = document.querySelector('.urlbar-input-box');
  if (!box) return;
  const ARROW = 18;                       // px at the right end of the box that belong to the arrow
  const inArrow = e => {
    const r = box.getBoundingClientRect();
    return e.clientX >= r.right - ARROW && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  let handled = false;
  window.addEventListener('mousedown', function(e) {
    handled = false;
    if (e.button !== 0 || !inArrow(e) || !box.contains(e.target)) return;
    handled = true;
    e.preventDefault();
    e.stopPropagation();
    const g = window.gURLBar;
    if (g.view.isOpen) { g.view.close(); return; }
    g.focus();
    g.select();
    g.startQuery({ allowAutofill: false, searchString: g.untrimmedValue || '', event: e });
    // if Firefox did not open the list by itself, ask the view to open it
    setTimeout(() => { try { if (!g.view.isOpen && g.view.autoOpen) g.view.autoOpen({ event: e }); } catch (err) {} }, 250);
  }, true);
  // the press is fully handled on mousedown: keep the click from reaching the box and moving the caret
  window.addEventListener('mouseup', e => { if (handled) { e.preventDefault(); e.stopPropagation(); handled = false; } }, true);
});
