// معرض الأشكال في «اختبار الكشف»: الخمسة على نفس كادر الكاميرا، ولمسة واحدة بتختار. الاختيار بيتحفظ عند اللي بينده (onlook).
import { LOOKS, IDS } from './looks.js';
const CSS = `
#looks{position:absolute;inset-inline:calc(12px + var(--l,0px)) calc(12px + var(--r,0px));bottom:calc(10px + var(--b,0px));display:none;gap:8px;align-items:stretch;background:#17120ee6;border-radius:16px;padding:10px;pointer-events:auto;text-shadow:none;z-index:3;overflow-x:auto}
body.looks #looks{display:flex}body.looks #labui,body.looks #over,body.looks #tag,body.looks #cross{display:none!important}
#hud #looks button{position:static;flex:1 1 0;min-width:96px;min-height:44px;display:flex;flex-direction:column;gap:6px;align-items:stretch;border-radius:12px;background:#ffe9cf;color:#17120e;text-shadow:none;font-size:15px;line-height:1.2;padding:5px 5px 8px;touch-action:pan-x;text-align:center}
#hud #looks button canvas{position:static;width:100%;height:auto;aspect-ratio:16/9;border-radius:8px;background:#2a1a12;display:block}#hud #looks button[aria-pressed=true]{background:#ff5a1f}#hud #looks button.x{flex:0 0 56px;min-width:56px;background:none;color:#ffe9cf;justify-content:center}#hud #looks button:active{transform:scale(.97)}
#hud #looksbtn{background:#ffc42e!important}`;
export class LookGallery {
  constructor(cine, { labui = document.getElementById('labui'), hud = document.getElementById('hud') } = {}) {
    this.cine = cine; this.on = false; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    const b = document.createElement('button'); b.id = 'looksbtn'; b.textContent = 'شكل الصورة'; b.onclick = () => this.open(); labui?.lastElementChild?.append(b);
    const el = this.el = document.createElement('div'); el.id = 'looks'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'شكل الصورة'); this.tiles = IDS.map(id => { const t = document.createElement('button'), c = document.createElement('canvas'); c.width = 192; c.height = 108; t.append(c, LOOKS[id].name); t.onclick = () => { cine.look = id; this.sync(); }; el.append(t); return { id, t, x: c.getContext('2d') }; });
    const x = document.createElement('button'); x.className = 'x'; x.textContent = 'قفل'; x.onclick = () => this.close(); el.append(x); hud?.append(el);
  }
  sync() { for (const { id, t } of this.tiles) t.setAttribute('aria-pressed', id === this.cine.look); }
  open() { if (this.on) return; this.on = true; document.body.classList.add('looks'); this.sync(); const tick = async () => { if (!this.on) return; const list = await this.cine.tiles().catch(() => null); if (this.on) list?.forEach((o, i) => this.tiles[i].x.putImageData(o.image, 0, 0)); this.timer = setTimeout(tick, 400); }; tick(); }
  close() { if (!this.on) return; this.on = false; clearTimeout(this.timer); for (const { x } of this.tiles) x.clearRect(0, 0, x.canvas.width, x.canvas.height); document.body.classList.remove('looks'); }
}
