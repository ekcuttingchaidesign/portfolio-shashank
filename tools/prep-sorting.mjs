/* Turns the two Sketchfab masters into what the sorting scene serves.

     npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
     node tools/prep-sorting.mjs <sorting_hat.glb> <casual_man_rigged.glb>

   The masters are 7.7MB and 1.6MB and are not committed. What comes out is a
   few hundred KB, because of what the scene throws away rather than because of
   heavy compression:

   - The man is a silhouette. His colour maps, his eyes and his teeth are never
     drawn, so they are not shipped. The cloth normal maps are, small: they are
     the only surface detail the rim light picks up.
   - The hat keeps its colour, but at 1024 and as WebP.

   Both models are Creative Commons and need their credit wherever they are
   shown. See "The sorting" in the README before swapping or removing either. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, dedup, quantize } from '@gltf-transform/functions';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const [hatIn, manIn] = process.argv.slice(2);
if (!hatIn || !manIn) { console.error('usage: node tools/prep-sorting.mjs <hat.glb> <man.glb>'); process.exit(1); }
const OUT = new URL('../public/models/', import.meta.url).pathname;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
/* sharp by hand rather than textureCompress(): that one keeps normal maps near
   lossless, which left the hat's two at 280KB each for a hat 300px tall. */
async function shrink(doc, size) {
  for (const t of doc.getRoot().listTextures()) {
    const slot = doc.getGraph().listParentEdges(t).map(e => e.getName()).join(' ');
    const [px, q] = size(slot);
    t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).resize(px, px).webp({ quality: q }).toBuffer()))
     .setMimeType('image/webp');
  }
  doc.createExtension(EXTTextureWebP).setRequired(true);
}
const kb = f => Math.round(statSync(f).size / 1024) + 'KB';

/* --- the hat --- */
{
  const doc = await io.read(hatIn);
  /* Felt is one roughness all over, so the packed map (600KB of the two) goes
     and a factor replaces it. The occlusion in its red channel is what puts
     the dark in the folds, so that half stays. */
  for (const m of doc.getRoot().listMaterials()) m.setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(.92);
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) p.setAttribute('TANGENT', null);
  await doc.transform(prune(), dedup(), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
  await shrink(doc, slot => /occlusion/.test(slot) ? [512, 64] : /normal/.test(slot) ? [768, 58] : [1024, 74]);
  await io.write(OUT + 'hat.glb', doc);
  console.log('hat.glb', kb(hatIn), '->', kb(OUT + 'hat.glb'));
}

/* --- the man --- */
{
  const doc = await io.read(manIn);
  const root = doc.getRoot();
  for (const m of root.listMaterials()) {
    m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
    for (const e of m.listExtensions()) m.setExtension(e.extensionName, null);
  }
  for (const n of root.listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue;
    const mat = mesh.listPrimitives()[0].getMaterial()?.getName() || '';
    if (/Eye|Teeth/.test(mat)) { n.setMesh(null).setSkin(null); mesh.dispose(); continue; }
    for (const p of mesh.listPrimitives()) p.setAttribute('TEXCOORD_1', null).setAttribute('TANGENT', null);
  }
  await doc.transform(prune(), dedup(), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
  await shrink(doc, () => [512, 70]);
  await io.write(OUT + 'man.glb', doc);
  console.log('man.glb', kb(manIn), '->', kb(OUT + 'man.glb'));
}
