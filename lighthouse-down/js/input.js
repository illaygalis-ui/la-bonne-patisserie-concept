// Mouse, touch and keyboard. The pointer aims the beam; a press is also a tap (barrels).
export function bindInput(canvas, game, renderer, handlers) {
  const inp = game.input;
  const toWorld = (e) => renderer.screenToWorld(e.clientX, e.clientY);

  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = toWorld(e);
    inp.x = x; inp.y = y;
    // a mouse aims just by hovering; a finger aims while it is down
    if (e.pointerType === 'mouse' || e.buttons) inp.active = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = toWorld(e);
    inp.x = x; inp.y = y;
    inp.active = true;
    inp.taps.push({ x, y });
    if (e.pointerType !== 'mouse') game.touchUI = true;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // stop the page from scrolling or zooming under a finger
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'f' || e.key === 'F' || e.code === 'Space') { handlers.foghorn(); e.preventDefault(); }
    if (['1', '2', '3'].includes(e.key)) handlers.pick(Number(e.key) - 1);
    if (e.key === 'Enter') handlers.confirm();
  });
}
