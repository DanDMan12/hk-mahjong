// Drag a hand tile onto the table to discard it, or within the hand to rearrange it.
// Tap-tap still works; a drag suppresses the click.
const THRESHOLD = 8;

export function installDrag(root, { canDrag, canDiscard, onDrop, onReorder }) {
  let start = null, ghost = null, src = null, dragged = false, slots = [], home = 0;

  root.addEventListener('pointerdown', e => {
    const t = e.target.closest('.hand-tile');
    if (!t || e.button > 0 || !canDrag()) return;
    start = { x: e.clientX, y: e.clientY, t, kind: t.dataset.kind, idx: +t.dataset.idx, rect: t.getBoundingClientRect(), lastX: e.clientX };
    dragged = false;
  });

  const move = e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!ghost) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      dragged = true;
      src = start.t;
      src.classList.add('drag-src');
      src.parentElement.classList.add('dragging');
      // where each tile sits now; the hole moves between these spots, so the layout never changes shape
      slots = [...src.parentElement.children].map(t => t.getBoundingClientRect());
      home = [...src.parentElement.children].indexOf(src);
      ghost = src.cloneNode(true);
      ghost.classList.remove('selected', 'drag-src', 'has-danger');
      ghost.classList.add('drag-ghost');
      Object.assign(ghost.style, { width: `${start.rect.width}px`, left: `${start.rect.left}px`, top: `${start.rect.top}px` });
      document.body.append(ghost);
    }
    const tilt = Math.max(-14, Math.min(14, (e.clientX - start.lastX) * 1.5));
    start.lastX = e.clientX;
    ghost.style.transform = `translate(${dx}px, ${dy}px) rotate(${tilt}deg) scale(1.12)`;
    ghost.classList.toggle('over-table', canDiscard() && overTable(e));
    markInsert(overTable(e) ? -1 : insertAt(e));
  };

  // the spot (= index in the rearranged hand) nearest the finger, measured on the layout from drag start
  const insertAt = e => {
    let best = 0, bd = Infinity;
    slots.forEach((r, i) => {
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), (e.clientY - (r.top + r.height / 2)) * 1.5);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  // move the invisible dragged tile to spot i (-1: back where it started), opening the gap there
  const markInsert = i => {
    if (!src?.parentElement) return;
    const hand = src.parentElement, others = [...hand.children].filter(t => t !== src);
    const at = i < 0 ? home : i;
    if ([...hand.children].indexOf(src) === at) return;
    // slide the tiles that make room: note where they are, move the spot, then animate from old to new
    const was = others.map(t => t.getBoundingClientRect());
    hand.insertBefore(src, others[at] ?? null);
    others.forEach((t, j) => {
      t.getAnimations().forEach(a => a.cancel());
      const now = t.getBoundingClientRect(), dx = was[j].left - now.left, dy = was[j].top - now.top;
      if (dx || dy) t.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, .8, .3, 1)' });
    });
  };

  const overTable = e => {
    const felt = root.querySelector('.felt')?.getBoundingClientRect();
    return !!felt && e.clientY < felt.bottom && e.clientY > felt.top && e.clientX > felt.left && e.clientX < felt.right;
  };

  const up = e => {
    if (!start) return;
    const s = start; start = null;
    if (!ghost) return;
    setTimeout(() => { dragged = false; }, 0); // only swallow the click this drag itself produces
    const g = ghost; ghost = null;
    const from = g.style.transform;
    const to = insertAt(e);
    src?.parentElement?.classList.remove('dragging');
    if (overTable(e) && canDiscard()) {
      // fly into the discard pile, then discard
      const pool = root.querySelector('.pool.p0')?.getBoundingClientRect();
      const tx = pool ? pool.left + pool.width / 2 - s.rect.left - s.rect.width / 2 : e.clientX - s.x;
      const ty = pool ? pool.top + Math.min(pool.height, 30) / 2 - s.rect.top - s.rect.height / 2 : e.clientY - s.y;
      g.animate([{ transform: from }, { transform: `translate(${tx}px, ${ty}px) rotate(0deg) scale(0.6)` }],
        { duration: 220, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
      setTimeout(() => { g.remove(); onDrop(s.kind); }, 220);
    } else {
      g.animate([{ transform: from }, { transform: 'translate(0,0) rotate(0deg) scale(1)' }], { duration: 160, easing: 'ease-out', fill: 'forwards' });
      if (!overTable(e) && to !== s.idx) { g.remove(); onReorder(s.idx, to); return; }
      markInsert(-1);
      setTimeout(() => { g.remove(); src?.classList.remove('drag-src'); }, 160);
    }
  };

  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  // a drag is not a tap
  root.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
}
