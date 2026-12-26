// Bridge the garden's existing pose controls to the two skinned Blender models.
// Both characters share a download but keep separate skeletons and clothing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL = new URL('../assets/games/garden/characters/garden-characters.glb?v=clay5', import.meta.url);
const palette = {
  syue: {
    sage: '#4A5F86', 'sage-dark': '#344C70', shirt: '#DFE5E7', trousers: '#7C7F86',
    'trouser-seam': '#7C7F86', sneaker: '#584B43', 'shoe-dark': '#5A4A42'
  },
  ling: {
    ivory: '#F6E7D8', 'ivory-dark': '#FFF9EF', shirt: '#FFF9EF', skirt: '#6E7C9A',
    'skirt-dark': '#596A8A', shoe: '#816B60', tights: '#F1D2C0', sock: '#FFFFFF'
  }
};
const hair = ['hair', 'hair-light', 'brown-hair', 'brown-light'];
const coffee = { hair: '#6B4A3A', 'hair-light': '#875C44' };
const clip = ['barrette', 'petal', 'flower-center'];
const sides = ['L', 'R'];
const required = ['head', 'eye_L', 'eye_R', 'upperarm_L', 'upperarm_R', 'hand_R',
                  'thigh_L', 'thigh_R', 'shin_L', 'shin_R'];

function prepare(p, scene) {
  const root = scene.getObjectByName(p.k);
  const bones = {}, rest = {}, parts = {}, clothes = [], pleats = [];
  if (!root) throw new Error('Missing garden character ' + p.k);
  root.traverse(node => {
    if (node.isBone) {
      const id = node.name.replace(/(?:_|\.)\d+$/, '');
      bones[id] = node;
      rest[id] = node.quaternion.clone();
    }
    if (!node.isSkinnedMesh) return;
    const id = node.material.name;
    parts[id] = node;
    // Hide neither outstretched arms nor props at the edge of the camera.
    node.frustumCulled = false;
    node.receiveShadow = true;
    node.castShadow = !node.material.transparent;
    const mat = node.material = node.material.clone();
    mat.side = THREE.FrontSide;
    // Soft fill for the forest's shaded paths. The rest follows the sun.
    mat.emissive.copy(mat.color);
    mat.emissiveIntensity = .23;
    if (mat.transparent) {
      mat.depthWrite = false;
      mat.emissive.set(0);
    }
    const slot = palette[p.k][id];
    if (slot) clothes.push({ mat, slot, initial: mat.color.clone() });
    const seated = node.morphTargetDictionary?.Seated;
    if (seated !== undefined) pleats.push({ node, seated });
  });
  const missingHair = p.k === 'syue' && Object.keys(coffee).some(id => !parts[id]);
  if (missingHair || !parts.skin || !parts.smile || !parts.blush || required.some(name => !bones[name])) {
    throw new Error('Incomplete garden rig ' + p.k);
  }
  return { root, bones, rest, parts, clothes, pleats };
}

function bind(p, model, expressions, domeHats) {
  const { root, bones, rest, parts, clothes, pleats } = model;
  const scale = p.k === 'ling' ? .522 : .552;
  root.scale.setScalar(scale);
  root.position.y = -.035 * scale;
  // Keep the original pivots, hit target, name, props and saved appearance.
  // Only remove the low-poly surfaces once both new rigs are available.
  for (const group of [p.b, p.hd, ...p.arms, ...p.legs]) {
    for (const child of group.children.slice()) {
      if (child.isMesh) {
        group.remove(child);
        if (child.geometry.userData.gardenMerged) child.geometry.dispose();
      }
    }
  }
  p.parts = p.parts.filter(part => part.hat);
  p.eyes.forEach(eye => eye.removeFromParent());
  for (const group of Object.values(p.exprs)) group.removeFromParent();
  p.exprs = expressions;
  for (const group of Object.values(p.exprs)) p.hd.add(group);
  p.b.scale.y = 1;
  p.b.add(root);
  root.add(p.hd);
  p.hd.scale.setScalar(1.94);
  // Headbands and hats were sized for the flatter legacy hair. Keep their
  // original fit for other cuts, including when switching in the wardrobe.
  const hatFits = [];
  function fitHat(group, width, lift) {
    if (group) hatFits.push({ group, width, lift, scale: group.scale.clone(), y: group.position.y });
  }
  fitHat(p.hats.cat, 1.1, .014);
  fitHat(p.hats.hibiscus, 1.14, .03);
  fitHat(p.hats.snorkel, 1.18, .026);
  fitHat(p.acc.snorkel, 1.18, .026);
  if (p.hats.snorkel) p.hats.snorkel.position.z = .028;
  if (p.acc.snorkel) p.acc.snorkel.position.z = .028;
  for (const hat of [p.acc.beanie, p.acc.cap, p.hats.beanie, p.hats.cap]) fitHat(hat, 1.32, .024);
  for (const hat of [p.outfitHat, p.hats.bucket, p.hats.straw]) fitHat(hat, 1.21, .054);
  fitHat(p.hats.beret, 1.2, .059);
  fitHat(p.hats.tophat, 1.2, .064);
  const syueHair = p.k === 'syue' ? Object.entries(coffee).map(([id, color]) => {
    const mat = parts[id].material;
    return { mat, initial: mat.color.clone(), tinted: new THREE.Color(color) };
  }) : [];
  p.acc.glasses.position.set(0, -.046, -.006);
  p.acc.scarf.scale.setScalar(1.6);
  p.acc.scarf.position.y = 1.67 - .86 * p.acc.scarf.scale.y;
  root.add(p.acc.scarf);
  if (p.acc.lei) {
    p.acc.lei.scale.setScalar(1.58);
    p.acc.lei.position.y = 1.66 - .84 * p.acc.lei.scale.y;
    root.add(p.acc.lei);
  }
  for (const ring of [p.acc.float, p.acc.donut]) {
    if (!ring) continue;
    ring.scale.setScalar(1.46);
    ring.position.y = 1.09 - .48 * ring.scale.y;
    root.add(ring);
  }
  // The original watering can must also drive the game's drop effects.
  const grip = new THREE.Group();
  bones.hand_R.add(grip);
  grip.scale.setScalar(1 / scale);
  grip.add(p.can);
  p.can.position.set(0, -.102, .024);
  const palm = new THREE.Vector3();
  const inverse = new THREE.Quaternion(), world = new THREE.Quaternion();
  const canTilt = new THREE.Quaternion(), xAxis = new THREE.Vector3(1, 0, 0), zAxis = new THREE.Vector3(0, 0, 1);
  const armSpread = p.k === 'syue' ? .36 : .26;
  const floatArm = [new THREE.Quaternion().setFromAxisAngle(zAxis, -armSpread), new THREE.Quaternion().setFromAxisAngle(zAxis, armSpread)];
  for (let i = 0; i < 2; i++) {
    const sign = i ? 1 : -1;
    p.arms[i].position.set(sign * .342 * scale, 1.585 * scale, 0);
    p.legs[i].position.set(sign * .172 * scale, 1.005 * scale, 0);
  }

  function show(ids, visible) {
    for (const id of ids) if (parts[id]) parts[id].visible = visible;
  }
  function style() {
    const outfit = p.outfitO;
    for (const { mat, slot, initial } of clothes) {
      if (outfit && outfit.id !== 'daily' && outfit.c[slot]) {
        if (outfit.c[slot] === '#F6D8C4') mat.color.copy(parts.skin.material.color);
        else mat.color.set(outfit.c[slot]);
      } else mat.color.copy(initial);
      mat.emissive.copy(mat.color);
    }
    // Saved "brown" is a color variant of Syue's short cut. Keep the bangs,
    // cowlick and nape on the skinned head, even on a delayed model load.
    const brown = p.k === 'syue' && p.hair === 'brown';
    const sculpted = p.hair === 'default' || brown;
    const clay = !!(p.hairs[p.hair] && p.hairs[p.hair].userData && p.hairs[p.hair].userData.clay);
    const full = sculpted || clay;
    p.hairs[p.hair].visible = !sculpted;
    show(hair, sculpted);
    for (const { mat, initial, tinted } of syueHair) {
      mat.color.copy(brown ? tinted : initial);
      mat.emissive.copy(mat.color);
    }
    for (const { group, width, lift, scale, y } of hatFits) {
      if (full) group.scale.set(width, scale.y, width);
      else group.scale.copy(scale);
      group.position.y = y + (full ? lift : 0);
    }
    const covered = !p.peek && (domeHats[p.hatSel] || p.acc.beanie.visible ||
      p.acc.cap.visible || p.parts.some(part => part.m.visible));
    show(clip, sculpted && !covered);
    // Tuck bulky alternate hairstyles under a fitted hat.
    if (!sculpted) p.hairs[p.hair].scale.setScalar(covered ? (clay ? .95 : .9) : 1);
  }

  function expression() {
    for (const [name, group] of Object.entries(p.exprs)) group.visible = name === p.expr;
    parts.smile.visible = p.expr === 'smile';
    show(['brows', 'brown-brows'], p.expr === 'smile');
    parts.blush.material.opacity = p.expr === 'shy' ? 1 : p.expr === 'surprise' ? .55 : .92;
  }

  function pose() {
    // Each upper limb's parent has identity rest rotation in this rig. Apply
    // the game's local X/Z swing before the limb's Blender bind rotation.
    const head = bones.head;
    head.quaternion.copy(p.hd.quaternion);
    p.hd.position.set(0, .59, 0).applyQuaternion(head.quaternion);
    p.hd.position.y += 1.72;
    const seated = p.legs[0].rotation.x < -.85 && p.legs[1].rotation.x < -.85;
    for (const { node, seated: slot } of pleats) node.morphTargetInfluences[slot] = seated ? 1 : 0;
    for (let i = 0; i < 2; i++) {
      const side = sides[i], eye = p.eyes[i], arm = p.arms[i], leg = p.legs[i];
      const armId = 'upperarm_' + side, legId = 'thigh_' + side;
      const eyeBone = bones['eye_' + side];
      // Eye pivots remain under the head, even for the wink and blink poses.
      if (eye.visible) eyeBone.scale.set(eye.scale.x, eye.scale.y, 1);
      else eyeBone.scale.setScalar(.001);
      bones[armId].quaternion.copy(arm.quaternion).multiply(rest[armId]);
      if ((p.acc.float && p.acc.float.visible) || (p.acc.donut && p.acc.donut.visible)) {
        bones[armId].quaternion.premultiply(floatArm[i]);
      }
      bones[legId].quaternion.copy(leg.quaternion).multiply(rest[legId]);
      // Lift the heels on the return stroke instead of swinging straight legs
      // through the hem. These rigs have the knee hinge on the local X axis.
      const shin = 'shin_' + side;
      const bend = p.state === 'walk' ? .08 + Math.max(0, -leg.rotation.x) * .88 : 0;
      bones[shin].quaternion.setFromAxisAngle(xAxis, bend).multiply(rest[shin]);
    }
    if (p.umb.visible) {
      // Match the lower end of the existing pole to the palm. Stretch it
      // vertically so the canopy clears the hair and stays level on steps.
      bones.hand_R.localToWorld(palm.set(0, .085, 0));
      p.g.worldToLocal(palm);
      const width = p.umb.scale.x, bottom = palm.y - .05;
      const height = (1.79 - bottom) / (1.71 - .825);
      p.umb.scale.y = height;
      p.umb.position.set(palm.x - .2 * width, bottom - .825 * height, palm.z - .06 * width);
    }
    if (p.can.visible) {
      bones.hand_R.getWorldQuaternion(inverse).invert();
      root.getWorldQuaternion(world);
      canTilt.setFromAxisAngle(xAxis, .45 + (p.arms[1].rotation.x + 1.25) * .6);
      grip.quaternion.copy(inverse).multiply(world).multiply(canTilt);
    }
  }
  function handWorld(side, out) {
    const b = side === 'L' ? bones.hand_L : bones.hand_R;
    if (!b) return null;
    root.updateWorldMatrix(true, true);
    return b.localToWorld((out || new THREE.Vector3()).set(0, .085, 0));
  }
  p.actor = { style, expression, pose, handWorld };
  style();
  expression();
  pose();
}

// Start fetching during scene construction. A slow/unsupported GLB never
// blocks garden initialization or causes a saved appearance to be rewritten.
export async function loadActors() {
  const { scene } = await new GLTFLoader().loadAsync(MODEL.href);
  return (people, makeExpressions, domeHats) => {
    const prepared = people.map(p => prepare(p, scene));
    people.forEach((p, i) => bind(p, prepared[i], makeExpressions(p), domeHats));
  };
}
