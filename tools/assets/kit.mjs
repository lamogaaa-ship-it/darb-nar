// ملحقات التطبيق:  node tools/assets/kit.mjs      (الخام zip من DN_ASSETS أو ~/Projects/darb-nar-assets/new، قراءة بس)
// الرخصة بتسمح باستخدامها جوه اللعبة وبتمنع إعادة نشر الملفات، خام أو متعدّلة. فالناتج كله في assets-private/kit (متجاهل من git) وtools/app/sync.mjs بس هو اللي بياخده لبناء التطبيق.
// الأداة بترفض تكتب لو الفولدر مش متجاهل، وبتحط جوه كل GLB علامة (PRIVATE) بيدوّر عليها tests/pages.mjs في أي ملف متسجّل.
import { execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { homedir } from 'node:os'; import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { quantize, reorder } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
import '../three-node.mjs'; import { empty, merge, simplify } from './geo.mjs'; import { PRIVATE, home } from '../app/private.mjs';
const THREE = await import('three'), { Matrix4: M4, Matrix3: M3, Vector3: V3, Quaternion: Q4, Euler } = THREE, here = path.dirname(fileURLToPath(import.meta.url)), raw = path.join(process.env.DN_ASSETS || path.join(homedir(), 'Projects/darb-nar-assets'), 'new');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const out = path.join(home(here), 'kit'); try { execFileSync('git', ['-C', path.dirname(path.dirname(out)), 'check-ignore', '-q', path.join(out, 'x.glb')]); } catch { console.error('assets-private/ مش متجاهل من git. مش هكتب فيه حاجة.'); process.exit(1); }

const zip = k => path.join(raw, `CuiGames_Accessory_Kit_${k}_GLB.zip`), rail = (d, n) => ['Legacy_K1_Rail', `${d}/${n}/${n}_Legacy_K1_Rail_${{ Scopes: 'Top' }[d] || (n[0] === 'F' ? 'Side' : 'Top')}.glb`], bit = (d, n) => ['Muzzles_Charms_FX', `${d}/${n}/${n}.glb`];
// eye = [x, y, z, r] محور العين عند آخر المنظار ونص قطر العدسة، بالمتر في مساحة القطعة.
// tris = أقصى مثلثات. face = القطعة بتبص لقدام (x) وبتتلف لـ-z، والتعليقات بتبص لـz
const SRC = {
  far: { of: rail('Scopes', 'R8_8x_Scope'), tris: 7600, eye: [.0005, .0651, .2021, .0266] }, holo: { of: rail('Scopes', 'H02_Holo'), tris: 6400, eye: [0, .0522, .035, .0186] },
  laser: { of: rail('Tactical', 'LM01_Pointer_Red'), tris: 3200 }, torch: { of: rail('Tactical', 'FL01_Tactical_Light'), tris: 3400 },
  comp: { of: bit('Muzzles', 'MC01_Compact_Compensator'), tris: 1700 }, crown: { of: bit('Muzzles', 'FH01_Petal_Flash_Hider'), tris: 1700 }, brake: { of: bit('Muzzles', 'MB01_Cut_Muzzle_Brake'), tris: 1600 },
  mute: { of: bit('Muzzles', 'SC01_Short_Suppressor'), tris: 1800 }, long: { of: bit('Muzzles', 'SL01_Slim_Long_Suppressor'), tris: 1800 },
  bear: { of: bit('Charms', 'Charm_Honey_Cub'), tris: 4200, hang: true }, chip: { of: bit('Charms', 'Charm_Micro_Terminal'), tris: 3600, hang: true }, star: { of: bit('Charms', 'Charm_Stardrop_Smoke_Teal'), tris: 3600, hang: true },
};
// أي كتابة أو ماركة أو رقم موديل على القطعة بتتشال. الأسهم وعلامات العجلة بتفضل
const TEXT = /print|marking|\bmark\b|identit|identifier|label|brand|maker|cgames/i;
const JUNK = /HEAD CENTER|head center|RECESS|DECORATIVE INSERT$/; // حاجات جوّانية بالمللي مابتبانش
const kindOf = (m, name) => { const [, , , a] = m.getBaseColorFactor(), e = Math.max(...m.getEmissiveFactor()), tr = m.getExtension('KHR_materials_transmission')?.getTransmissionFactor() || 0; return a < .95 || tr > .2 || /GLASS|PANE|window/i.test(m.getName() + name) && /blend/i.test(m.getAlphaMode()) ? 'glass' : e > .05 ? 'glow' : m.getMetallicFactor() > .3 ? 'metal' : 'soft'; };

async function build(id) {
  const S = SRC[id], doc = await io.readBinary(new Uint8Array(execFileSync('unzip', ['-p', zip(S.of[0]), `*/${S.of[1]}`], { maxBuffer: 64e6 }))), turn = S.hang ? new M4() : new M4().makeRotationY(Math.PI / 2), parts = {}, cut = []; let detail = null, was = 0;
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const name = n.getName(); const W = turn.clone().multiply(new M4().fromArray(n.getWorldMatrix())), N = new M3().getNormalMatrix(W);
    for (const p of mesh.listPrimitives()) {
      const m = p.getMaterial(), T = p.getIndices().getCount() / 3; was += T; if (TEXT.test(name) || TEXT.test(m.getName())) { if (!/arrow|tick/i.test(name)) { cut.push(name); continue; } } if (JUNK.test(name)) continue;
      const kind = kindOf(m, name), pane = /PANE|GLASS|glass/.test(name + m.getName()) && kind !== 'glass' ? 'glass' : kind, key = pane + '|' + m.getName(), g = parts[key] ||= { kind: pane, m, list: [] }, P = p.getAttribute('POSITION'), R = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), o = empty(), v = new V3();
      for (let i = 0; i < P.getCount(); i++) { v.fromArray(P.getElement(i, [])).applyMatrix4(W); o.pos.push(v.x, v.y, v.z); v.fromArray(R.getElement(i, [])).applyMatrix3(N).normalize(); o.nrm.push(v.x, v.y, v.z); const u = U ? U.getElement(i, []) : [0, 0]; o.uv.push(u[0], u[1]); }
      const I = p.getIndices(), flip = W.determinant() < 0; for (let i = 0; i < I.getCount(); i += 3) o.idx.push(I.getScalar(i), I.getScalar(i + (flip ? 2 : 1)), I.getScalar(i + (flip ? 1 : 2))); g.list.push(o);
      if (kind === 'metal' && m.getMetallicRoughnessTexture() && (!detail || T > detail.T)) detail = { T, orm: m.getMetallicRoughnessTexture().getImage(), nrm: m.getNormalTexture()?.getImage(), k: m.getNormalScale() };
    }
  }
  // تخفيف كل خامة لوحدها بنسبة حصتها، وبعدها دمج كل نوع في قطعة رسم واحدة واللون على الرؤوس
  const all = Object.values(parts).map(p => ({ ...p, g: merge(p.list) })), total = all.reduce((s, p) => s + p.g.idx.length / 3, 0), kinds = {};
  for (const p of all) {
    const g = simplify(p.g, Math.max(12, Math.round(p.g.idx.length / 3 * Math.min(1, S.tris / total))), p.kind === 'glass' ? .002 : .02), k = kinds[p.kind] ||= { g: empty(), col: [], w: 0, metal: 0, rough: 0, a: 1, e: [0, 0, 0] }, t = g.idx.length / 3; let c = p.m.getBaseColorFactor(); if (p.kind === 'glow' && Math.max(...p.m.getEmissiveFactor()) > .05) k.e = p.m.getEmissiveFactor();
    k.g = merge([k.g, g]); for (let i = 0; i < g.pos.length / 3; i++) k.col.push(...c.slice(0, 3).map(x => Math.max(.008, x))); k.w += t; k.metal += p.m.getMetallicFactor() * t; k.rough += p.m.getRoughnessFactor() * t;
  }
  const d = new Document(); d.createBuffer(); d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); d.getRoot().getAsset().copyright = PRIVATE; d.getRoot().getAsset().generator = 'kit'; const scene = d.createScene(id), box = new THREE.Box3(), v = new V3(); let now = 0;
  const tex = async (img, n, name, q) => d.createTexture(name).setMimeType('image/webp').setImage(new Uint8Array(await sharp(Buffer.from(img)).removeAlpha().resize(n, n).webp({ quality: q, effort: 6 }).toBuffer())), T = detail && { orm: await tex(detail.orm, 256, 'rough', 70), nrm: detail.nrm && await tex(detail.nrm, 256, 'grain', 78) };
  for (const kind of ['metal', 'soft', 'glow', 'glass']) {
    const k = kinds[kind]; if (!k || !k.g.idx.length) continue; const acc = (a, type, A = Float32Array) => d.createAccessor().setType(type).setArray(new A(a)).setBuffer(d.getRoot().listBuffers()[0]);
    const m = d.createMaterial(kind).setMetallicFactor(kind === 'glass' ? 0 : k.metal / k.w).setRoughnessFactor(kind === 'glass' ? .06 : Math.max(.2, k.rough / k.w)).setDoubleSided(kind === 'glass'), p = d.createPrimitive().setMaterial(m).setIndices(acc(k.g.idx, 'SCALAR', k.g.pos.length / 3 > 65535 ? Uint32Array : Uint16Array)).setAttribute('POSITION', acc(k.g.pos, 'VEC3')).setAttribute('NORMAL', acc(k.g.nrm, 'VEC3'));
    if (kind === 'glow') m.setEmissiveFactor(k.e); if (kind === 'glass') m.setAlphaMode('BLEND').setBaseColorFactor([1, 1, 1, .2]); p.setAttribute('COLOR_0', acc(k.col, 'VEC3'));
    if (kind === 'metal' && T) { p.setAttribute('TEXCOORD_0', acc(k.g.uv, 'VEC2')); m.setMetallicRoughnessTexture(T.orm); m.setRoughnessFactor(Math.min(1, k.rough / k.w)); if (T.nrm) m.setNormalTexture(T.nrm).setNormalScale(detail.k); }
    for (let i = 0; i < k.g.pos.length; i += 3) box.expandByPoint(v.fromArray(k.g.pos, i)); now += k.g.idx.length / 3; scene.addChild(d.createNode(kind).setMesh(d.createMesh(kind).addPrimitive(p)));
  }
  await d.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8 })); const bin = await io.writeBinary(d); writeFileSync(path.join(out, id + '.glb'), bin);
  if (TEXT.test(Buffer.from(bin).toString('latin1').match(/\{"asset".*?\]\}/s)?.[0].replace(PRIVATE, '') || '')) throw new Error(id + ': فيه اسم فاضل جوه الملف');
  const r = x => +x.toFixed(4); console.log(id.padEnd(6), `${was} ← ${now} مثلث`.padEnd(24), (bin.length / 1024).toFixed(0).padStart(4) + 'KB', Object.keys(kinds).join('+').padEnd(22), `${box.min.toArray().map(r)} / ${box.max.toArray().map(r)}`, cut.length ? `اتشال: ${cut.length} كتابة` : 'مفيش كتابة'); return { url: `assets/kit/${id}.glb`, eye: S.eye, min: box.min.toArray().map(r), max: box.max.toArray().map(r) };
}
mkdirSync(out, { recursive: true }); for (const f of readdirSync(out)) if (/\.(glb|js)$/.test(f)) rmSync(path.join(out, f)); const items = {}; for (const id of Object.keys(SRC)) items[id] = await build(id);
const { FIT, NAMES, CREDIT } = await import('./kit-fit.mjs'); for (const id in items) items[id].name = NAMES[id];
writeFileSync(path.join(out, 'manifest.js'), `// متولّد من tools/assets/kit.mjs. للتطبيق بس: tools/app/sync.mjs بيحطه مكان js/viewmodel/manifest-kit.js الفاضي\nexport const KIT = ${JSON.stringify({ items, fit: FIT, credit: CREDIT }, null, 1)};\n`); console.log('الناتج في', out);
