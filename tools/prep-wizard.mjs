/* The person in the sorting: "Cool Man" by ardhanaputra, CC BY 4.0
   https://sketchfab.com/3d-models/cool-man-ad14b71697dd4ea7836c1f06c75e5f72

   He is only ever a silhouette, so every picture goes, and the eyes and teeth
   with them. The rig arrives with its animator's controls and six clips at 30
   frames a second; what is kept is the bones that move skin and one clip:

     sit     the seven-second seated idle, at 10 a second

   Fingers hold the pose they start a clip in. 8.0MB in, about 400KB out.

     npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions
     node tools/prep-wizard.mjs cool_man.glb public/models/wizard.glb            */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, weld } from '@gltf-transform/functions';

const [src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src), root = doc.getRoot(), buf = root.listBuffers()[0];
const plain = n => n.getName().replace(/^mixamorig:/, '').replace(/_\d+$/, '');

for (const n of root.listNodes()) {
  const m = n.getMesh(); if (!m) continue;
  if (m.listPrimitives().every(p => /Teeth|Eye/.test(p.getMaterial().getName()))) n.dispose();
}
for (const m of root.listMaterials()) {
  m.setName(m.getName().replace(/^Wolf3D_|\.\d+$/g, ''));
  m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
}
for (const m of root.listMeshes()) for (const p of m.listPrimitives())
  for (const s of p.listSemantics()) if (/TEXCOORD|TANGENT|COLOR/.test(s)) p.setAttribute(s, null);

/* --- the clips, cut and resampled ------------------------------------- */
const at = (s, t) => {
  const I = s.getInput().getArray(), O = s.getOutput().getArray(), k = s.getOutput().getElementSize();
  let i = 0; while (i < I.length - 2 && I[i + 1] <= t) i++;
  const f = I.length < 2 ? 0 : Math.min(1, Math.max(0, (t - I[i]) / (I[i + 1] - I[i])));
  const a = [...O.slice(i * k, i * k + k)], b = I.length < 2 ? a : [...O.slice((i + 1) * k, (i + 1) * k + k)];
  const flip = k === 4 && a.reduce((d, v, j) => d + v * b[j], 0) < 0 ? -1 : 1;
  const r = a.map((v, j) => v + (b[j] * flip - v) * f), L = k === 4 ? Math.hypot(...r) : 1;
  return r.map(v => v / L);
};
const cut = (from, name, dur, fps) => {
  const A = root.listAnimations().find(a => a.getName() === from), out = doc.createAnimation(name);
  for (const c of A.listChannels()) {
    const n = c.getTargetNode(), who = plain(n), path = c.getTargetPath();
    if (!/^mixamorig:/.test(n.getName()) || path === 'scale' || (path === 'translation' && who !== 'Hips')) continue;
    const N = dur && !/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(who) ? Math.round(dur * fps) : 0;
    const T = [], V = []; for (let i = 0; i <= N; i++) { T.push(i / fps); V.push(...at(c.getSampler(), i / fps)); }
    const s = doc.createAnimationSampler()
      .setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(T)).setBuffer(buf))
      .setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(new Float32Array(V)).setBuffer(buf));
    out.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(n).setTargetPath(path).setSampler(s));
  }
};
cut('sit', 'sit', 7, 10);
for (const a of root.listAnimations()) if (a.getName() !== 'sit' || a.listChannels().length > 200) {
  a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose();
}

/* --- the skin, down to the bones that carry weight ---------------------- */
const skin = root.listSkins()[0], J = skin.listJoints(), IBM = skin.getInverseBindMatrices().getArray();
const used = new Set();
const prims = root.listMeshes().flatMap(m => m.listPrimitives());
for (const p of prims) { const j = p.getAttribute('JOINTS_0').getArray(), w = p.getAttribute('WEIGHTS_0').getArray(); for (let i = 0; i < j.length; i++) if (w[i] > 0) used.add(j[i]); }
const keep = J.map((_, i) => i).filter(i => used.has(i)), map = new Map(keep.map((o, n) => [o, n]));
for (const p of prims) {
  const a = p.getAttribute('JOINTS_0'), w = p.getAttribute('WEIGHTS_0').getArray(), j = a.getArray();
  p.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setBuffer(buf).setArray(new Uint8Array([...j].map((v, i) => (w[i] > 0 ? map.get(v) : 0)))));
}
J.forEach(j => skin.removeJoint(j)); keep.forEach(i => skin.addJoint(J[i]));
const ibm = new Float32Array(keep.length * 16); keep.forEach((o, n) => ibm.set(IBM.slice(o * 16, o * 16 + 16), n * 16));
skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf)).setSkeleton(null);
for (const n of root.listNodes()) if (/^(Ctrl_|.*_IK_|.*Helper|Foot_|Toe|.*_FK_)/.test(n.getName()) && !n.getName().startsWith('mixamorig')) n.dispose();

await doc.transform(weld(), dedup(), prune({ keepLeaves: false }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeWeight: 8 }));
root.getAsset().extras = { ...root.getAsset().extras, note: 'Adapted: textures, eyes, teeth and controls removed, clips cut, geometry quantised.' };
await io.write(dst, doc);
console.log(keep.length, 'bones', root.listNodes().length, 'nodes', root.listAnimations().map(a => `${a.getName()} ${a.listChannels().length}ch`));
