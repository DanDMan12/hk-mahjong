// Drag a hand tile onto the table to discard it, or within the hand to rearrange it.
// Tap-tap still works; a drag suppresses the click.
const THRESHOLD = 8;

export function installDrag(root, { canDrag, canDiscard, onDrop, onReorder }) {
  let start = null, ghost = null, src = null, dragged = false;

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

  // index among the other hand tiles where the dragged tile would land
  const insertAt = e => {
    const others = [...root.querySelectorAll('.hand-tile')].filter(t => t !== src);
    const i = others.findIndex(t => { const r = t.getBoundingClientRect(); return e.clientY < r.top || (e.clientY <= r.bottom && e.clientX < r.left + r.width / 2); });
    return i < 0 ? others.length : i;
  };
  const markInsert = i => {
    const others = [...root.querySelectorAll('.hand-tile')].filter(t => t !== src);
    others.forEach((t, j) => { t.classList.toggle('ins-before', j === i); t.classList.toggle('ins-after', i === others.length && j === others.length - 1); });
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
    markInsert(-1);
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
      setTimeout(() => { g.remove(); src?.classList.remove('drag-src'); }, 160);
    }
  };

  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  // a drag is not a tap
  root.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
}
