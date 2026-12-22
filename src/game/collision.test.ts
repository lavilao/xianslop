import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CollisionWorld,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_STEP_UP,
} from './collision';

function worldWithWall(): CollisionWorld {
  const cw = new CollisionWorld(0.5);
  // Thin wall along Z at x = 0, from y = 0 to y = 4.
  cw.addBox(0, 0, 0.1, 4, 0, 4, 0);
  cw.finalize();
  return cw;
}

test('step-up support ignores an overhead slab that is above the feet', () => {
  const cw = new CollisionWorld(0.5);
  // Thin deck: bottom 5.0, top 5.3 (top is within stepUp of feet at 4.9).
  cw.addBox(0, 0, 2, 2, 5.0, 5.3, 0);
  cw.finalize();
  const support = cw.sampleSupportHeight(0, 0, 4.9, 0);
  assert.equal(support, 0, 'must not snap up through the deck underside');
});

test('step-up support climbs a low solid step whose bottom is at/below the feet', () => {
  const cw = new CollisionWorld(0.5);
  cw.addBox(0, 0, 2, 2, 0, 0.4, 0);
  cw.finalize();
  const support = cw.sampleSupportHeight(0, 0, 0, 0);
  assert.ok(Math.abs(support - 0.4) < 1e-6);
});

test('resolveVertical lands on a thin deck when falling across it, even at high speed', () => {
  const cw = new CollisionWorld(0.5);
  cw.addBox(0, 0, 2, 2, 5.0, 5.2, 0);
  cw.finalize();
  const result = cw.resolveVertical(0, 0, 7.0, 3.0);
  assert.equal(result.landed, true);
  assert.ok(Math.abs(result.y - 5.2) < 1e-6);
});

test('resolveVertical does not land on a deck when starting underneath it', () => {
  const cw = new CollisionWorld(0.5);
  cw.addBox(0, 0, 2, 2, 5.0, 5.2, 0);
  cw.finalize();
  const result = cw.resolveVertical(0, 0, 4.9, 4.7);
  assert.equal(result.landed, false);
  assert.ok(Math.abs(result.y - 4.7) < 1e-6);
});

test('resolveVertical clamps the head against a ceiling while rising', () => {
  const cw = new CollisionWorld(0.5);
  // Bridge deck underside at y = 3.0.
  cw.addBox(0, 0, 3, 3, 3.0, 3.4, 0);
  cw.finalize();
  const result = cw.resolveVertical(0, 0, 0, 2.5, PLAYER_RADIUS, PLAYER_HEIGHT);
  assert.equal(result.hitCeiling, true);
  assert.ok(result.y <= 3.0 - PLAYER_HEIGHT + 1e-6);
  assert.ok(result.y >= 0);
});

test('resolveMove does not tunnel through a thin wall at high speed', () => {
  const cw = worldWithWall();
  // 2.8m displacement in one frame (fold boost / low FPS): without substeps the
  // destination is clear on the far side of the wall and would tunnel through.
  const resolved = cw.resolveMove(-1.4, 0, 1.4, 0, 0, PLAYER_RADIUS, PLAYER_STEP_UP, PLAYER_HEIGHT);
  assert.ok(resolved.x < -0.9, `expected to stop before wall, got x=${resolved.x}`);
  assert.equal(resolved.hitX, true);
});

test('resolveMove slides along a wall instead of sticking', () => {
  const cw = worldWithWall();
  const resolved = cw.resolveMove(-1.4, 0, -0.4, 2.0, 0, PLAYER_RADIUS, PLAYER_STEP_UP, PLAYER_HEIGHT);
  assert.ok(resolved.x < -0.9, `expected X blocked, got x=${resolved.x}`);
  assert.ok(resolved.z > 1.8, `expected Z sliding, got z=${resolved.z}`);
});

test('fromSceneGraph skips noCollide subtrees and transparent materials', () => {
  const root = new THREE.Group();
  // Flat ground at z = 545 (groundHeightAt = 0) so nothing is culled as buried.
  const solid = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial()
  );
  solid.position.set(0, 1, 545);
  root.add(solid);

  const dynamic = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial()
  );
  dynamic.position.set(10, 1, 545);
  dynamic.userData.noCollide = true;
  root.add(dynamic);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial({ transparent: true })
  );
  glass.position.set(20, 1, 545);
  root.add(glass);

  const cw = CollisionWorld.fromSceneGraph(root, { cellSize: 1 });
  assert.equal(cw.isBlocked(0, 545, 0), true);
  assert.equal(cw.isBlocked(10, 545, 0), false);
  assert.equal(cw.isBlocked(20, 545, 0), false);
});

test('findFreeSpot uses floorAt to evaluate candidates at local terrain height', () => {
  const cw = new CollisionWorld(0.5);
  // Wall only exists high up (y 10..14); ground-level spawn should be free.
  cw.addBox(0, 0, 2, 2, 10, 14, 0);
  cw.finalize();
  const free = cw.findFreeSpot(0, 0, 0, PLAYER_RADIUS, PLAYER_STEP_UP, PLAYER_HEIGHT, 4, () => 0);
  assert.deepEqual(free, { x: 0, z: 0 });
});

test('fromSceneGraph bakes a collisionCylinder proxy instead of detailed geometry', () => {
  const root = new THREE.Group();
  const tree = new THREE.Group();
  tree.position.set(0, 0, 545);
  tree.userData.collisionCylinder = { radius: 0.5, height: 5 };
  const detailed = new THREE.Mesh(
    new THREE.BoxGeometry(8, 8, 8),
    new THREE.MeshStandardMaterial()
  );
  detailed.position.y = 4;
  detailed.userData.noCollide = true;
  tree.add(detailed);
  root.add(tree);

  const cw = CollisionWorld.fromSceneGraph(root, { cellSize: 0.5 });
  // Trunk blocks near the centre...
  assert.equal(cw.isBlocked(0, 545, 0), true);
  // ...but the wide decorative geometry is not baked.
  assert.equal(cw.isBlocked(3, 545, 0), false);
  // The proxy can be stood on at its top.
  assert.ok(Math.abs(cw.sampleSupportHeight(0, 545, 5, 0) - 5) < 1e-6);
});

test('fromSceneGraph bakes a bounds-box proxy when geometry opts in', () => {
  const root = new THREE.Group();
  const roofGeo = new THREE.BoxGeometry(8, 2, 6);
  roofGeo.userData.collisionBox = 'bounds';
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial());
  roof.position.set(0, 1, 545);
  root.add(roof);

  const cw = CollisionWorld.fromSceneGraph(root, { cellSize: 0.5 });
  // The box proxy is solid across its whole footprint.
  assert.equal(cw.isBlocked(0, 545, 0), true);
  assert.equal(cw.isBlocked(3, 545, 0), true);
  // It is not rasterized as a detailed mesh; outside the box stays clear.
  assert.equal(cw.isBlocked(5, 545, 0), false);
  // The box top is a valid landing surface.
  assert.ok(Math.abs(cw.sampleSupportHeight(0, 545, 2, 0) - 2) < 1e-6);
});

test('stepSimulation snaps down a low collision ledge instead of hovering', async () => {
  const { createInitialSimulation, stepSimulation } = await import('./simulation');
  const cw = new CollisionWorld(0.5);
  // A low 0.4m step spanning z = 543..546, x = -2..2 (ground at spawn is y=0).
  cw.addBox(0, 544.5, 2, 1.5, 0, 0.4, 0);
  cw.finalize();

  const sim = createInitialSimulation('playing');
  sim.x = 0;
  sim.z = 544.5;
  sim.y = 0.4;
  sim.grounded = true;

  const input = {
    forward: true,
    backward: false,
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    dashJustPressed: false,
    pulseJustPressed: false,
    cameraYaw: 0,
  };
  // Walk off the +Z edge of the step (backward increases z).
  input.forward = false;
  input.backward = true;
  for (let i = 0; i < 60; i++) stepSimulation(sim, input, 1 / 60, cw);
  assert.equal(sim.grounded, true);
  assert.ok(sim.y < 0.2, `expected to step down to terrain, got y=${sim.y}`);
});
