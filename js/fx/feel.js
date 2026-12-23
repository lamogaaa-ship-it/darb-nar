// إحساس الضربة عند اللي ضرب: رقم وعلامة وصوت واهتزاز في نفس اللحظة، من حسبة موبايلي. الحَكَم بيظبط الرقم بعدها، والقتل بتاعه هو بس.
//   feel.fire(foe, shot, at)   قبل ما رسالة hit تتبعت. foe من room.list، وshot هي الرسالة نفسها. at من fx.hitAt
//   feel.judge(m, at)          رسالة hp من ضربي
//   feel.land(o)               من غير حَكَم (التدريب والقنابل عليه): بيرسم ويصوّت على طول
const BUZZ = { limb: 14, body: 18, shield: [10, 16, 10], head: [20, 24, 26], broke: [16, 18, 34] };

export class Feel {
  constructor({ fx, sfx, buzz, haptic, phone, nudge }) { this.fx = fx; this.sfx = sfx; this.buzz = buzz; this.haptic = haptic || (k => buzz?.(BUZZ[k === 'hit' ? 'body' : k])); this.phone = phone; this.nudge = nudge; }
  // راجع ومحمي أو واقع أو النت قطع عنده: الحَكَم هيرفض أكيد، فمفيش رقم ولا علامة
  fire(foe, shot, at, soft = false) {
    const now = performance.now(); if (!foe || foe.alive === false || foe.away || foe.safeUntil > now) return; const r = this.fx.hits.fire(foe.id, foe, shot, this.fx.now, soft);
    if (r) this.land({ key: foe.id, w: shot.w, zone: r.zone, part: shot.part, dmg: r.hp, sdmg: r.sh, at, slot: r.slot });
  }
  judge(m, at) {
    const known = this.fx.hits.confirm(m.id, m, this.fx.now), sdmg = m.sdmg || 0; if (known === 'late') this.fx.attach(this.fx.hits.add(m.id, m.dmg || 0, sdmg, m.zone === 'head', this.fx.now), at);   // الرقم بس: الصوت والهزة طلعوا وقت الطلقة
    if (!known) this.land({ key: m.id, w: m.w, zone: m.zone, part: m.part, dmg: m.dmg || 0, sdmg, at });
    if (m.zone === 'head') this.nudge?.(m.id); if (sdmg > 0 && !m.sh) { this.fx.shieldBreak({ key: m.id, at, w: m.w }); this.sfx.crack(); this.haptic('broke'); }   // الكسر حالة، فبييجي من الحَكَم
  }
  land(o) {
    const shield = o.shield || o.sdmg > 0, kind = shield ? 'shield' : o.zone || 'body'; this.fx.hit({ ...o, shield }); if (o.part === 'phone' && !shield) this.phone?.();
    if (shield) this.sfx.shield(); else if (kind === 'head') this.sfx.head(); else this.sfx.hit(kind === 'limb'); this.haptic(kind === 'body' ? 'hit' : kind);
  }
}
