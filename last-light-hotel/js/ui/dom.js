// Tiny DOM helpers.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// Fade an element in (adds .show after it is attached).
export async function showEl(el) {
  el.classList.remove('show');
  await nextFrame(); await nextFrame();
  el.classList.add('show');
}

export async function hideEl(el, ms = 350) {
  el.classList.remove('show');
  await wait(ms);
  el.remove();
}

// A drawn scallop shell icon (inline SVG; no emoji).
export function shellIcon(size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('class', 'shell-icon'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `
    <defs><linearGradient id="shg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0c2"/><stop offset="1" stop-color="#e8926f"/></linearGradient></defs>
    <path d="M12 3C6.5 3 2.6 7.6 3.2 12.6L9.4 20h5.2l6.2-7.4C21.4 7.6 17.5 3 12 3z" fill="url(#shg)" stroke="#b5634a" stroke-width="1"/>
    <path d="M12 4v15M8 5l2.6 14M16 5l-2.6 14M5 8l5.3 11M19 8l-5.3 11" stroke="#b5634a" stroke-width=".8" fill="none" opacity=".7"/>
    <rect x="9" y="19.5" width="6" height="2.2" rx="1" fill="#d9825f"/>`;
  return s;
}
