// Entry point: wires the modules together and runs the fixed-cap game loop.
import { Game } from './game.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { loadSave, writeSave } from './save.js';
import { bindInput } from './input.js';

const canvas = document.getElementById('game');
const saveData = loadSave();
const audio = new Audio();
audio.enabled = saveData.settings.sound;

let ui = null;
const game = new Game(audio, saveData, (type, data) => ui && ui.on(type, data || {}));
const renderer = new Renderer(canvas);
game.view = renderer.view;
ui = new UI(game, audio, () => writeSave(saveData));

bindInput(canvas, game, renderer, {
  foghorn: () => game.useFoghorn(),
  pick: (i) => ui.pickCard(i),
  confirm: () => {
    if (game.state === 'title') document.getElementById('start-btn').click();
    else if (game.state === 'over' && !document.getElementById('end-screen').classList.contains('hidden')) document.getElementById('again-btn').click();
  },
});

// Debug / test hooks: ?speed=4 runs the night four times faster.
const params = new URLSearchParams(location.search);
game.debugSpeed = Number(params.get('speed')) || 1;
window.__LD = { game, renderer, ui };

window.addEventListener('resize', () => { renderer.resize(); game.view = renderer.view; });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

const fpsEl = params.has('fps') ? Object.assign(document.body.appendChild(document.createElement('div')), { className: 'fps' }) : null;
let fpsAcc = 0, fpsN = 0;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);
  renderer.render(game);
  ui.update();
  if (fpsEl) { fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { fpsEl.textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; } }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
