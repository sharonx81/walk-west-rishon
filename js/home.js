// First screen: the list of neighbourhoods. The 3D part is loaded only when one is opened.
import { HOODS, tx, lang, setLang, VERSION } from './text.js';
const $ = s => document.querySelector(s), home = $('#home'), boot = $('#boot'); setLang(lang());
export const toast = (t, c = '') => { const p = document.createElement('p'); p.textContent = t; p.className = c; $('#toasts').append(p); setTimeout(() => p.remove(), c ? 5200 : 3200); };
function draw() {
  const t = tx(), k = lang() == 'en' ? 2 : 1; document.title = t.app;
  home.innerHTML = `<header><img src="img/emblem.webp" alt="${k == 2 ? 'Emblem of Rishon LeZion' : 'סמל העיר ראשון לציון'}" width="400" height="491"><p class="note">${k == 2 ? 'This is not an official app of the Municipality of Rishon LeZion.' : 'אפליקציה זו אינה אפליקציה רשמית של עיריית ראשון לציון'}</p><div><h1>${t.app}</h1><p>${t.lead}</p></div><button type="button" lang="${k == 2 ? 'he' : 'en'}">${t.lang}</button></header><ul>${HOODS.map(h => `<li><button type="button" class="hood" data-id="${h[0]}" ${h[3] ? '' : 'aria-disabled="true"'}><img src="img/${h[0]}.jpg" alt="" ${h[3] ? '' : 'loading="lazy"'}><span><b>${h[k]}</b><em>${h[3] ? t.go : t.soon}</em></span></button></li>`).join('')}</ul><footer>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · ${t.ver} ${VERSION}</footer>`;
}
let world;
const step = (p, s) => { boot.querySelector('b').textContent = Math.round(p * 100) + '%'; boot.querySelector('p span').textContent = s; boot.querySelector('u').style.width = Math.max(2, p * 100) + '%'; };
async function enter(at) {
  if (world) { home.classList.add('gone'); $('#ui').hidden = false; world.resume(); return; }
  const t = tx(), rb = boot.querySelector('button'); boot.hidden = false; rb.hidden = true; boot.querySelector('h1').textContent = HOODS[0][lang() == 'en' ? 2 : 1]; home.classList.add('gone'); step(.01, t.loading);
  try { const m = await import('./main.js'); world = await m.start(step, at, toast); boot.classList.add('gone'); setTimeout(() => boot.hidden = true, 1100); }
  catch (e) { console.error(e); step(0, t.fail); rb.hidden = false; rb.textContent = t.retry; rb.onclick = () => location.reload(); }
}
home.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (!b.dataset.id) { setLang(lang() == 'en' ? 'he' : 'en'); draw(); return; } if (b.getAttribute('aria-disabled')) toast(b.querySelector('b').textContent + ': ' + tx().soon); else enter(); });
export const showHome = () => { draw(); home.classList.remove('gone'); $('#ui').hidden = true; };
draw(); if (/^#at-/.test(location.hash)) enter(location.hash);
