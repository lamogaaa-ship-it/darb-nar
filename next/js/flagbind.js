// بيربط أسماء flags.json (js/flags.js NAMES) بالمفاتيح الحقيقية. مفتاح جديد يتقفل من الملف: سطر هنا واسمه في NAMES وفي tests/flags.mjs.
// بيتحمّل من main.js (سطر ربط)، وبعدها أي flags وصلت قبله بتتطبّق.
import { bind, state, apply } from './flags.js';
import { EYE2 } from './eye/flags.js';
import { CAM2 } from './camera.js';
import { LOOK } from './viewmodel/look.js';
import { BODY } from './fx/body.js';
import { CLIP } from './cine/index.js';
import { SERVERS, HOST_SLEEP, ICE, KEEP_SIG, LINK } from './rules/servers.js';

for (const k of ['cue', 'beam', 'sense', 'place', 'pixel', 'fast', 'who', 'aim', 'part']) bind('eye.' + k, EYE2, k);
for (const k of ['hd', 'fast', 'tune', 'lock', 'tip', 'panel']) bind('cam.' + k, CAM2, k);
for (const k of ['held', 'armor', 'shield']) bind('look.' + k, LOOK, k);
bind('body', BODY, 'on'); bind('cine.rec', CLIP, 'rec'); bind('cine.back', CLIP, 'back'); bind('cine.mp4', CLIP, 'mp4'); bind('servers', SERVERS, 'on'); bind('tell', LINK, 'tell'); bind('ice', ICE, 'on'); bind('keep', KEEP_SIG, 'on'); bind('sleep', HOST_SLEEP, 'on');
if (state.loaded) state.closed = [...new Set([...state.closed, ...apply(state)])]; // الملف وصل قبل الربط
