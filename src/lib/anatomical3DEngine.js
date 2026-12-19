/**
 * 3D Anatomical Biomechanics & Exercise Animation Engine
 * Renders an anatomically proportioned human figure with 2-bone IK,
 * tapered muscle bellies, fiber striations, skeletal landmarks,
 * depth-sorted 3D projection, and accurate exercise kinematics.
 */

// ============================================
// 3D VECTOR & 2-BONE INVERSE KINEMATICS
// ============================================

const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add3 = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub3 = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale3 = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross3 = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const len3 = (a) => Math.hypot(a.x, a.y, a.z);
const norm3 = (a) => {
  const l = len3(a);
  return l > 1e-5 ? scale3(a, 1 / l) : v3(0, 1, 0);
};
const lerp3 = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/**
 * Solves a 3D 2-bone IK chain (e.g., Shoulder -> Elbow -> Wrist, or Hip -> Knee -> Ankle)
 * guaranteeing exact bone lengths len1 and len2, bending toward poleDir.
 */
function solveIK3D(root, target, len1, len2, poleDir) {
  const toTarget = sub3(target, root);
  let dist = len3(toTarget);
  const maxReach = (len1 + len2) * 0.995;
  const minReach = Math.abs(len1 - len2) + 0.5;
  if (dist > maxReach) dist = maxReach;
  if (dist < minReach) dist = minReach;

  const dir = norm3(toTarget);
  const clampedTarget = add3(root, scale3(dir, dist));

  // Law of cosines for angle at root
  const cosAngle = Math.max(
    -1,
    Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist))
  );
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Orthonormal basis for bend plane using poleDir
  const proj = dot3(poleDir, dir);
  let bendAxis = sub3(poleDir, scale3(dir, proj));
  if (len3(bendAxis) < 1e-4) {
    bendAxis = Math.abs(dir.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
    bendAxis = sub3(bendAxis, scale3(dir, dot3(bendAxis, dir)));
  }
  bendAxis = norm3(bendAxis);

  const mid = add3(
    root,
    add3(scale3(dir, len1 * cosAngle), scale3(bendAxis, len1 * sinAngle))
  );

  return { mid, end: clampedTarget };
}

/**
 * Computes joint angle in degrees at `mid` between `a -> mid` and `mid -> b`.
 */
function jointAngleDeg(a, mid, b) {
  const u = norm3(sub3(a, mid));
  const v = norm3(sub3(b, mid));
  const d = Math.max(-1, Math.min(1, dot3(u, v)));
  return Math.round((Math.acos(d) * 180) / Math.PI);
}

// ============================================
// ANATOMICAL PROPORTIONS (8-HEAD STANDARD)
// ============================================
const BONE = {
  TORSO: 58,
  NECK: 17,
  HEAD_R: 13.5,
  SHOULDER_W: 23,
  HIP_W: 12.5,
  UPPER_ARM: 33,
  FOREARM: 30,
  THIGH: 47,
  SHIN: 45,
};

// ============================================
// EXERCISE PATTERN CLASSIFIER
// ============================================
export function classifyExercisePattern(exercise) {
  const exName = (exercise?.name || '').toLowerCase();
  const primaryMuscle = (exercise?.muscles?.[0] || 'Full Body').toLowerCase();

  if (exName.includes('hip thrust') || exName.includes('glute bridge')) return 'hip-thrust';
  if (exName.includes('squat') || exName.includes('leg press')) return 'squat';
  if (exName.includes('lunge') || exName.includes('step-up') || exName.includes('split squat')) return 'lunge';
  if (exName.includes('deadlift') || exName.includes('rdl') || exName.includes('good morning')) return 'hinge';
  if (exName.includes('bench') || exName.includes('push-up') || exName.includes('floor press') || exName.includes('chest press') || exName.includes('guillotine') || exName.includes('svend')) return 'bench-press';
  if (exName.includes('overhead press') || exName.includes('shoulder press') || exName.includes('arnold press') || exName.includes('pin press') || exName.includes('cuban')) return 'overhead-press';
  if (exName.includes('lateral raise') || exName.includes('front raise') || exName.includes('y-raise') || exName.includes('upright row') || exName.includes('rear delt')) return 'lateral-raise';
  if (exName.includes('fly') || exName.includes('crossover') || exName.includes('pec deck')) return 'flyes';
  if (exName.includes('row') || exName.includes('face pull')) return 'row-pull';
  if (exName.includes('pull-up') || exName.includes('chin') || exName.includes('pulldown') || exName.includes('pullover')) return 'vertical-pull';
  if (exName.includes('curl') && !exName.includes('leg curl')) return 'bicep-curl';
  if (exName.includes('pushdown') || exName.includes('tricep') || exName.includes('skull') || exName.includes('dip') || exName.includes('kickback')) return 'tricep-extension';
  if (exName.includes('leg extension')) return 'leg-extension';
  if (exName.includes('leg curl') || exName.includes('nordic')) return 'leg-curl';
  if (exName.includes('calf')) return 'calf-raise';
  if (exName.includes('crunch') || exName.includes('leg raise') || exName.includes('rollout') || exName.includes('twist') || exName.includes('climber') || exName.includes('sit-up')) return 'core-crunch';
  if (exName.includes('plank') || exName.includes('hold') || exName.includes('pallof') || exName.includes('dead bug')) return 'plank-hold';

  if (primaryMuscle.includes('chest')) return 'bench-press';
  if (primaryMuscle.includes('shoulders')) return 'overhead-press';
  if (primaryMuscle.includes('back')) return 'row-pull';
  if (primaryMuscle.includes('biceps')) return 'bicep-curl';
  if (primaryMuscle.includes('triceps')) return 'tricep-extension';
  if (primaryMuscle.includes('quads')) return 'squat';
  if (primaryMuscle.includes('hamstrings') || primaryMuscle.includes('glutes')) return 'hinge';
  if (primaryMuscle.includes('calves')) return 'calf-raise';
  if (primaryMuscle.includes('abs') || primaryMuscle.includes('core') || primaryMuscle.includes('obliques')) return 'core-crunch';
  return 'squat';
}

// ============================================
// BIOMECHANICAL KINEMATICS SOLVER
// ============================================
function computeAnatomicalPose(pattern, phase, exercise) {
  const exName = (exercise?.name || '').toLowerCase();
  const equip = (exercise?.equipment || '').toLowerCase();
  const isDumbbell = equip.includes('dumbbell') || equip.includes('kettlebell');
  const isCable = equip.includes('cable');
  const isBodyweight = equip.includes('bodyweight');

  // Default standing anatomical pose (Y-down, Z-forward toward viewer)
  let pelvis = v3(0, 12, 0);
  let spineAngleX = 0; // Forward lean in radians
  let lFootTarget = v3(-14, 104, 0);
  let rFootTarget = v3(14, 104, 0);
  let lKneePole = v3(-0.25, 0, 1);
  let rKneePole = v3(0.25, 0, 1);

  let lHandTarget = null;
  let rHandTarget = null;
  let lElbowPole = v3(-0.5, 0.2, -0.8);
  let rElbowPole = v3(0.5, 0.2, -0.8);

  let equipment = null; // { type, ... }
  let bench = null;     // { type: 'flat' | 'seated' | 'incline', y, z }
  let hudJoint = 'Primary';

  // Smooth ease for natural tempo
  const p = phase;

  if (pattern === 'squat') {
    const depth = p; // 0 = standing, 1 = bottom of squat
    pelvis = v3(0, 12 + depth * 40, -depth * 24);
    spineAngleX = depth * 0.45; // ~26 deg forward lean to keep CoM over mid-foot
    lFootTarget = v3(-17, 104, 2);
    rFootTarget = v3(17, 104, 2);
    lKneePole = v3(-0.35, -0.1, 1);
    rKneePole = v3(0.35, -0.1, 1);
    hudJoint = 'Knee';
  } else if (pattern === 'lunge') {
    const depth = p;
    pelvis = v3(0, 12 + depth * 32, depth * 6);
    spineAngleX = depth * 0.14;
    lFootTarget = v3(-13, 104, 28);
    rFootTarget = v3(13, 104 - depth * 6, -30);
    lKneePole = v3(-0.1, 0, 1);
    rKneePole = v3(0.1, 0, 1);
    hudJoint = 'Knee';
  } else if (pattern === 'hinge') {
    const bend = p; // 0 = top lockout, 1 = bottom hinge
    pelvis = v3(0, 14 + bend * 10, -bend * 28);
    spineAngleX = bend * 1.15; // ~66 deg hip hinge with neutral spine
    lFootTarget = v3(-13, 104, 0);
    rFootTarget = v3(13, 104, 0);
    lKneePole = v3(-0.15, 0, 1);
    rKneePole = v3(0.15, 0, 1);
    hudJoint = 'Hip';
  } else if (pattern === 'hip-thrust') {
    const thrust = 1 - p; // 0 = lowered, 1 = full bridge
    bench = { type: 'low', x: 0, y: 54, z: -36 };
    pelvis = v3(0, 82 - thrust * 28, -2);
    // Supine torso from pelvis up toward bench at z=-36, y=50
    spineAngleX = -1.57 + (1 - thrust) * 0.48;
    lFootTarget = v3(-15, 104, 38);
    rFootTarget = v3(15, 104, 38);
    hudJoint = 'Hip';
  } else if (pattern === 'bench-press') {
    if (exName.includes('push-up')) {
      // Prone push-up on floor
      const lower = p;
      const chestH = 74 + lower * 22;
      pelvis = v3(0, 84 + lower * 10, -40);
      spineAngleX = 1.48 - lower * 0.12;
      lFootTarget = v3(-12, 102, -88);
      rFootTarget = v3(12, 102, -88);
      lHandTarget = v3(-26, 104, 14);
      rHandTarget = v3(26, 104, 14);
      lElbowPole = v3(-0.7, -0.5, -0.4);
      rElbowPole = v3(0.7, -0.5, -0.4);
      equipment = { type: 'mat' };
      hudJoint = 'Elbow';
    } else {
      // Supine Bench Press with feet planted on floor
      bench = { type: 'flat', x: 0, y: 56, z: -8 };
      pelvis = v3(0, 48, 18);
      spineAngleX = -1.57; // Lying flat, head toward -Z
      lFootTarget = v3(-18, 104, 48);
      rFootTarget = v3(18, 104, 48);
      lKneePole = v3(-0.2, -1, 0.4);
      rKneePole = v3(0.2, -1, 0.4);

      const press = 1 - p; // 0 = chest touch, 1 = lockout
      const handY = 34 - press * 44;
      const handZ = -24 - press * 10; // Subtle J-curve toward shoulder line
      lHandTarget = v3(-28, handY, handZ);
      rHandTarget = v3(28, handY, handZ);
      lElbowPole = v3(-0.75, 0.4, 0.55); // 45-deg tucked elbow
      rElbowPole = v3(0.75, 0.4, 0.55);
      equipment = isDumbbell
        ? { type: 'dumbbells', l: lHandTarget, r: rHandTarget }
        : { type: 'barbell', l: lHandTarget, r: rHandTarget };
      hudJoint = 'Elbow';
    }
  } else if (pattern === 'flyes') {
    if (isCable) {
      // Standing cable crossover
      pelvis = v3(0, 14, 0);
      spineAngleX = 0.18;
      lFootTarget = v3(-13, 104, 10);
      rFootTarget = v3(13, 104, -10);
      const close = p;
      const angle = (1 - close) * 1.15;
      lHandTarget = v3(-10 - Math.sin(angle) * 44, -26 + close * 8, 14 + Math.cos(angle) * 32);
      rHandTarget = v3(10 + Math.sin(angle) * 44, -26 + close * 8, 14 + Math.cos(angle) * 32);
      lElbowPole = v3(-0.8, 0.2, -0.5);
      rElbowPole = v3(0.8, 0.2, -0.5);
      equipment = { type: 'cable-high', l: lHandTarget, r: rHandTarget };
    } else {
      // Supine dumbbell flyes
      bench = { type: 'flat', x: 0, y: 56, z: -8 };
      pelvis = v3(0, 48, 18);
      spineAngleX = -1.57;
      lFootTarget = v3(-18, 104, 48);
      rFootTarget = v3(18, 104, 48);
      const close = p;
      const openAngle = (1 - close) * 1.25;
      lHandTarget = v3(-6 - Math.sin(openAngle) * 46, 46 - Math.cos(openAngle) * 48, -32);
      rHandTarget = v3(6 + Math.sin(openAngle) * 46, 46 - Math.cos(openAngle) * 48, -32);
      lElbowPole = v3(-0.5, 0.8, 0.2);
      rElbowPole = v3(0.5, 0.8, 0.2);
      equipment = { type: 'dumbbells', l: lHandTarget, r: rHandTarget };
    }
    hudJoint = 'Shoulder';
  } else if (pattern === 'overhead-press') {
    pelvis = v3(0, 12, 0);
    const press = p;
    spineAngleX = (1 - press) * -0.08; // Slight lean back at bottom to clear chin
    const handY = -44 - press * 56;
    const handZ = 14 - press * 10;
    lHandTarget = v3(-26, handY, handZ);
    rHandTarget = v3(26, handY, handZ);
    lElbowPole = v3(-0.6, 0.3, 0.7);
    rElbowPole = v3(0.6, 0.3, 0.7);
    equipment = isDumbbell
      ? { type: 'dumbbells', l: lHandTarget, r: rHandTarget }
      : { type: 'barbell', l: lHandTarget, r: rHandTarget };
    hudJoint = 'Shoulder';
  } else if (pattern === 'lateral-raise') {
    pelvis = v3(0, 12, 0);
    spineAngleX = 0.14; // Slight athletic forward lean
    const raise = p; // 0 = sides, 1 = 85 deg abduction in scapular plane
    const angle = 0.18 + raise * 1.32;
    const reach = 56;
    const scapZ = 12; // Scapular plane (~20 deg forward)
    lHandTarget = v3(-23 - Math.sin(angle) * reach, -44 + Math.cos(angle) * reach, scapZ * raise);
    rHandTarget = v3(23 + Math.sin(angle) * reach, -44 + Math.cos(angle) * reach, scapZ * raise);
    lElbowPole = v3(-0.4, 0.3, -0.8);
    rElbowPole = v3(0.4, 0.3, -0.8);
    equipment = { type: 'dumbbells', l: lHandTarget, r: rHandTarget };
    hudJoint = 'Shoulder';
  } else if (pattern === 'row-pull') {
    if (isCable && !exName.includes('face')) {
      // Seated Cable Row
      bench = { type: 'flat', x: 0, y: 66, z: -10 };
      pelvis = v3(0, 56, -12);
      spineAngleX = 0.08 + (1 - p) * 0.12;
      lFootTarget = v3(-12, 76, 52);
      rFootTarget = v3(12, 76, 52);
      lKneePole = v3(-0.1, -1, 0.2);
      rKneePole = v3(0.1, -1, 0.2);
      const pull = p;
      const handZ = 52 - pull * 42;
      lHandTarget = v3(-14, 18, handZ);
      rHandTarget = v3(14, 18, handZ);
      lElbowPole = v3(-0.6, 0.1, -0.8);
      rElbowPole = v3(0.6, 0.1, -0.8);
      equipment = { type: 'cable-row', l: lHandTarget, r: rHandTarget };
    } else {
      // Bent-Over Barbell / Dumbbell Row
      pelvis = v3(0, 18, -14);
      spineAngleX = 0.85; // ~49 deg hinged torso
      lFootTarget = v3(-14, 104, 0);
      rFootTarget = v3(14, 104, 0);
      const pull = p;
      const handY = 34 - pull * 34;
      const handZ = 34 - pull * 16;
      lHandTarget = v3(-22, handY, handZ);
      rHandTarget = v3(22, handY, handZ);
      lElbowPole = v3(-0.5, -0.6, -0.6);
      rElbowPole = v3(0.5, -0.6, -0.6);
      equipment = isDumbbell
        ? { type: 'dumbbells', l: lHandTarget, r: rHandTarget }
        : { type: 'barbell', l: lHandTarget, r: rHandTarget };
    }
    hudJoint = 'Elbow';
  } else if (pattern === 'vertical-pull') {
    if (isCable || exName.includes('pulldown')) {
      // Seated Lat Pulldown
      bench = { type: 'seated', x: 0, y: 60, z: 0 };
      pelvis = v3(0, 50, 0);
      spineAngleX = -0.18;
      lFootTarget = v3(-14, 104, 24);
      rFootTarget = v3(14, 104, 24);
      const pull = p;
      const handY = -66 + pull * 54;
      lHandTarget = v3(-34 + pull * 6, handY, 6);
      rHandTarget = v3(34 - pull * 6, handY, 6);
      lElbowPole = v3(-0.8, 0.2, -0.4);
      rElbowPole = v3(0.8, 0.2, -0.4);
      equipment = { type: 'pulldown-bar', l: lHandTarget, r: rHandTarget };
    } else {
      // Bodyweight Pull-Up / Chin-Up
      const pull = p;
      const barY = -98;
      pelvis = v3(0, 20 - pull * 42, 0);
      spineAngleX = -0.08;
      lFootTarget = v3(-10, 96 - pull * 42, -16);
      rFootTarget = v3(10, 96 - pull * 42, -16);
      lKneePole = v3(-0.1, 0, 1);
      rKneePole = v3(0.1, 0, 1);
      lHandTarget = v3(-30, barY, 0);
      rHandTarget = v3(30, barY, 0);
      lElbowPole = v3(-0.8, 0.2, -0.4);
      rElbowPole = v3(0.8, 0.2, -0.4);
      equipment = { type: 'pullup-bar', y: barY };
    }
    hudJoint = 'Elbow';
  } else if (pattern === 'bicep-curl') {
    pelvis = v3(0, 12, 0);
    const curl = p;
    const angle = 0.2 + curl * 2.15; // Elbow flexion from ~170 deg to ~45 deg
    const elbowPosL = v3(-24, -12, 2);
    const elbowPosR = v3(24, -12, 2);
    lHandTarget = v3(
      elbowPosL.x + 2,
      elbowPosL.y + Math.cos(angle) * BONE.FOREARM,
      elbowPosL.z + Math.sin(angle) * BONE.FOREARM
    );
    rHandTarget = v3(
      elbowPosR.x - 2,
      elbowPosR.y + Math.cos(angle) * BONE.FOREARM,
      elbowPosR.z + Math.sin(angle) * BONE.FOREARM
    );
    lElbowPole = v3(-0.3, 0.2, -0.95);
    rElbowPole = v3(0.3, 0.2, -0.95);
    equipment = isDumbbell
      ? { type: 'dumbbells', l: lHandTarget, r: rHandTarget }
      : { type: 'barbell', l: lHandTarget, r: rHandTarget };
    hudJoint = 'Elbow';
  } else if (pattern === 'tricep-extension') {
    if (exName.includes('dip')) {
      const dip = p;
      pelvis = v3(0, 14 + dip * 26, 0);
      spineAngleX = 0.22;
      lFootTarget = v3(-10, 96 + dip * 10, -18);
      rFootTarget = v3(10, 96 + dip * 10, -18);
      lHandTarget = v3(-27, -2, 0);
      rHandTarget = v3(27, -2, 0);
      lElbowPole = v3(-0.4, -0.3, -0.85);
      rElbowPole = v3(0.4, -0.3, -0.85);
      equipment = { type: 'dip-bars', y: -2 };
    } else {
      // Cable Tricep Pushdown
      pelvis = v3(0, 12, 0);
      spineAngleX = 0.12;
      const extend = p; // 0 = 90 deg flexed, 1 = full lockout
      const angle = 1.55 - extend * 1.35;
      lHandTarget = v3(-18, -14 + Math.cos(angle) * BONE.FOREARM, 8 + Math.sin(angle) * BONE.FOREARM);
      rHandTarget = v3(18, -14 + Math.cos(angle) * BONE.FOREARM, 8 + Math.sin(angle) * BONE.FOREARM);
      lElbowPole = v3(-0.3, 0.1, -0.95);
      rElbowPole = v3(0.3, 0.1, -0.95);
      equipment = { type: 'cable-high', l: lHandTarget, r: rHandTarget };
    }
    hudJoint = 'Elbow';
  } else if (pattern === 'leg-extension') {
    bench = { type: 'seated', x: 0, y: 54, z: -4 };
    pelvis = v3(0, 44, -8);
    spineAngleX = -0.15;
    const ext = p; // 0 = 90 deg, 1 = straight
    const shinAngle = ext * 1.45;
    lFootTarget = v3(-14, 44 + Math.cos(shinAngle) * BONE.SHIN, 36 + Math.sin(shinAngle) * BONE.SHIN);
    rFootTarget = v3(14, 44 + Math.cos(shinAngle) * BONE.SHIN, 36 + Math.sin(shinAngle) * BONE.SHIN);
    lKneePole = v3(0, -1, 0.3);
    rKneePole = v3(0, -1, 0.3);
    lHandTarget = v3(-26, 48, 4);
    rHandTarget = v3(26, 48, 4);
    hudJoint = 'Knee';
  } else if (pattern === 'leg-curl') {
    bench = { type: 'flat', x: 0, y: 56, z: -8 };
    pelvis = v3(0, 48, 0);
    spineAngleX = 1.57; // Prone on bench
    const curl = p;
    const shinAngle = curl * 1.95;
    lFootTarget = v3(-13, 48 - Math.sin(shinAngle) * BONE.SHIN, -46 + (1 - Math.cos(shinAngle)) * BONE.SHIN * 0.4);
    rFootTarget = v3(13, 48 - Math.sin(shinAngle) * BONE.SHIN, -46 + (1 - Math.cos(shinAngle)) * BONE.SHIN * 0.4);
    lKneePole = v3(0, 1, 0);
    rKneePole = v3(0, 1, 0);
    lHandTarget = v3(-26, 56, 52);
    rHandTarget = v3(26, 56, 52);
    hudJoint = 'Knee';
  } else if (pattern === 'calf-raise') {
    const raise = p;
    pelvis = v3(0, 12 - raise * 11, 0);
    lFootTarget = v3(-13, 104 - raise * 11, 2);
    rFootTarget = v3(13, 104 - raise * 11, 2);
    hudJoint = 'Ankle';
  } else if (pattern === 'core-crunch') {
    const crunch = p;
    pelvis = v3(0, 94, 10);
    spineAngleX = -1.52 + crunch * 0.65; // Thoracic flexion
    lFootTarget = v3(-14, 102, 60);
    rFootTarget = v3(14, 102, 60);
    lKneePole = v3(0, -1, 0.2);
    rKneePole = v3(0, -1, 0.2);
    equipment = { type: 'mat' };
    hudJoint = 'Spine';
  } else if (pattern === 'plank-hold') {
    const breathe = p * 2.5;
    pelvis = v3(0, 82 + breathe, -14);
    spineAngleX = 1.52;
    lFootTarget = v3(-12, 102, -74);
    rFootTarget = v3(12, 102, -74);
    lHandTarget = v3(-16, 102, 42);
    rHandTarget = v3(16, 102, 42);
    lElbowPole = v3(-0.3, 1, -0.3);
    rElbowPole = v3(0.3, 1, -0.3);
    equipment = { type: 'mat' };
    hudJoint = 'Core';
  }

  // Compute Torso, Chest, Neck, Head from Pelvis & spineAngleX
  const torsoDir = v3(0, -Math.cos(spineAngleX), Math.sin(spineAngleX));
  const chest = add3(pelvis, scale3(torsoDir, BONE.TORSO));
  const midSpine = lerp3(pelvis, chest, 0.48);
  const neckTop = add3(chest, scale3(torsoDir, BONE.NECK));
  const head = add3(neckTop, scale3(torsoDir, BONE.HEAD_R * 0.65));

  const lShoulder = add3(chest, v3(-BONE.SHOULDER_W, 2, 0));
  const rShoulder = add3(chest, v3(BONE.SHOULDER_W, 2, 0));
  const lHip = add3(pelvis, v3(-BONE.HIP_W, 2, 0));
  const rHip = add3(pelvis, v3(BONE.HIP_W, 2, 0));

  // Default hand targets if not explicitly set by pattern (e.g., squat, lunge, hinge, calf)
  if (!lHandTarget || !rHandTarget) {
    if (pattern === 'squat') {
      lHandTarget = add3(lShoulder, v3(-8, -4, -6));
      rHandTarget = add3(rShoulder, v3(8, -4, -6));
      if (!isBodyweight && !isDumbbell) {
        equipment = {
          type: 'barbell',
          l: add3(lShoulder, v3(-38, -6, -6)),
          r: add3(rShoulder, v3(38, -6, -6)),
        };
      }
    } else if (pattern === 'hinge') {
      lHandTarget = v3(-19, pelvis.y + 38, 12);
      rHandTarget = v3(19, pelvis.y + 38, 12);
      equipment = isDumbbell
        ? { type: 'dumbbells', l: lHandTarget, r: rHandTarget }
        : { type: 'barbell', l: lHandTarget, r: rHandTarget };
    } else {
      lHandTarget = add3(lShoulder, v3(-5, BONE.UPPER_ARM + BONE.FOREARM - 4, 4));
      rHandTarget = add3(rShoulder, v3(5, BONE.UPPER_ARM + BONE.FOREARM - 4, 4));
      if (isDumbbell) {
        equipment = { type: 'dumbbells', l: lHandTarget, r: rHandTarget };
      }
    }
  }

  // Solve 2-Bone IK for Arms and Legs (exact constant bone lengths)
  const lArm = solveIK3D(lShoulder, lHandTarget, BONE.UPPER_ARM, BONE.FOREARM, lElbowPole);
  const rArm = solveIK3D(rShoulder, rHandTarget, BONE.UPPER_ARM, BONE.FOREARM, rElbowPole);
  const lLeg = solveIK3D(lHip, lFootTarget, BONE.THIGH, BONE.SHIN, lKneePole);
  const rLeg = solveIK3D(rHip, rFootTarget, BONE.THIGH, BONE.SHIN, rKneePole);

  // Compute primary joint angle for HUD
  let angleDeg = 90;
  if (hudJoint === 'Knee') angleDeg = jointAngleDeg(lHip, lLeg.mid, lLeg.end);
  else if (hudJoint === 'Elbow') angleDeg = jointAngleDeg(lShoulder, lArm.mid, lArm.end);
  else if (hudJoint === 'Hip') angleDeg = jointAngleDeg(chest, pelvis, lLeg.mid);
  else if (hudJoint === 'Shoulder') angleDeg = jointAngleDeg(pelvis, lShoulder, lArm.mid);
  else if (hudJoint === 'Spine') angleDeg = Math.round(90 + spineAngleX * 57.3);
  else angleDeg = Math.round(180 - p * 25);

  return {
    head,
    neckTop,
    chest,
    midSpine,
    pelvis,
    lShoulder,
    rShoulder,
    lElbow: lArm.mid,
    rElbow: rArm.mid,
    lHand: lArm.end,
    rHand: rArm.end,
    lHip,
    rHip,
    lKnee: lLeg.mid,
    rKnee: rLeg.mid,
    lAnkle: lLeg.end,
    rAnkle: rLeg.end,
    lToe: add3(lLeg.end, v3(0, 4, 11)),
    rToe: add3(rLeg.end, v3(0, 4, 11)),
    equipment,
    bench,
    hudJoint,
    angleDeg,
  };
}

// ============================================
// ANATOMICAL MUSCLE & SKELETON RENDERER
// ============================================

function getMuscleRole(group, muscles = []) {
  const m0 = (muscles[0] || '').toLowerCase();
  const syn = muscles.slice(1).map((m) => m.toLowerCase());

  const match = (target, list) => {
    if (group === 'chest') return list.includes('chest');
    if (group === 'shoulders') return list.includes('shoulders') || list.includes('delts');
    if (group === 'back') return list.includes('back') || list.includes('lats');
    if (group === 'biceps') return list.includes('biceps') || list.includes('arms');
    if (group === 'triceps') return list.includes('triceps') || list.includes('arms');
    if (group === 'quads') return list.includes('quads') || list.includes('full body');
    if (group === 'hamstrings') return list.includes('hamstrings') || list.includes('glutes');
    if (group === 'calves') return list.includes('calves');
    if (group === 'core') return list.includes('abs') || list.includes('core') || list.includes('obliques');
    return false;
  };

  if (match(group, m0)) return 'primary';
  if (syn.some((s) => match(group, s))) return 'synergist';
  return 'inactive';
}

function getMusclePalette(role, phase) {
  const pulse = 0.85 + phase * 0.15;
  if (role === 'primary') {
    return {
      fillStart: '#be123c',
      fillMid: '#f43f5e',
      fillEnd: '#881337',
      stroke: `rgba(253, 164, 175, ${0.85 * pulse})`,
      fiber: `rgba(255, 228, 230, ${0.32 * pulse})`,
      glow: `rgba(244, 63, 94, ${0.45 * pulse})`,
    };
  }
  if (role === 'synergist') {
    return {
      fillStart: '#b45309',
      fillMid: '#f59e0b',
      fillEnd: '#78350f',
      stroke: 'rgba(252, 211, 77, 0.7)',
      fiber: 'rgba(254, 243, 199, 0.25)',
      glow: 'rgba(245, 158, 11, 0.28)',
    };
  }
  return {
    fillStart: '#1e293b',
    fillMid: '#3b495e',
    fillEnd: '#0f172a',
    stroke: 'rgba(148, 163, 184, 0.35)',
    fiber: 'rgba(148, 163, 184, 0.14)',
    glow: null,
  };
}

/**
 * Draws an anatomically tapered muscle belly between p1 and p2
 * with quadratic curvature (belly bulge at t=0.4) and directional fiber striations.
 */
function drawTaperedMuscle(ctx, p1, p2, rStart, rBelly, rEnd, palette) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;

  const avgScale = (p1.scale + p2.scale) * 0.5;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const rs = rStart * p1.scale;
  const rb = rBelly * avgScale;
  const re = rEnd * p2.scale;

  const bellyX = p1.x + dx * 0.42;
  const bellyY = p1.y + dy * 0.42;

  ctx.save();
  if (palette.glow) {
    ctx.shadowBlur = 14 * avgScale;
    ctx.shadowColor = palette.glow;
  }

  ctx.beginPath();
  ctx.moveTo(p1.x + nx * rs, p1.y + ny * rs);
  ctx.quadraticCurveTo(bellyX + nx * rb, bellyY + ny * rb, p2.x + nx * re, p2.y + ny * re);
  ctx.lineTo(p2.x - nx * re, p2.y - ny * re);
  ctx.quadraticCurveTo(bellyX - nx * rb, bellyY - ny * rb, p1.x - nx * rs, p1.y - ny * rs);
  ctx.closePath();

  const grad = ctx.createLinearGradient(
    bellyX - nx * rb,
    bellyY - ny * rb,
    bellyX + nx * rb,
    bellyY + ny * rb
  );
  grad.addColorStop(0, palette.fillEnd);
  grad.addColorStop(0.45, palette.fillMid);
  grad.addColorStop(1, palette.fillStart);

  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.2 * avgScale;
  ctx.stroke();

  // Muscle fiber striations
  ctx.shadowBlur = 0;
  ctx.strokeStyle = palette.fiber;
  ctx.lineWidth = 0.9 * avgScale;
  for (const frac of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(p1.x + nx * rs * frac, p1.y + ny * rs * frac);
    ctx.quadraticCurveTo(
      bellyX + nx * rb * frac * 1.15,
      bellyY + ny * rb * frac * 1.15,
      p2.x + nx * re * frac,
      p2.y + ny * re * frac
    );
    ctx.stroke();
  }

  ctx.restore();
}

function drawJointCapsule(ctx, p, radius, isHighlighted) {
  const r = radius * p.scale;
  ctx.save();
  const grad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
  grad.addColorStop(0, isHighlighted ? '#fecdd3' : '#cbd5e1');
  grad.addColorStop(0.6, isHighlighted ? '#e11d48' : '#475569');
  grad.addColorStop(1, '#0f172a');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isHighlighted ? 'rgba(253, 164, 175, 0.8)' : 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1 * p.scale;
  ctx.stroke();
  ctx.restore();
}

function drawAnatomicalHead(ctx, pHead, pNeck) {
  const r = BONE.HEAD_R * pHead.scale;
  ctx.save();
  const grad = ctx.createRadialGradient(pHead.x - r * 0.25, pHead.y - r * 0.3, r * 0.1, pHead.x, pHead.y, r * 1.1);
  grad.addColorStop(0, '#94a3b8');
  grad.addColorStop(0.55, '#334155');
  grad.addColorStop(1, '#0f172a');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(pHead.x, pHead.y, r * 0.86, r * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 1.2 * pHead.scale;
  ctx.stroke();

  // Subtle cranial / jawline anatomical contour
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.2)';
  ctx.beginPath();
  ctx.moveTo(pHead.x - r * 0.5, pHead.y);
  ctx.quadraticCurveTo(pHead.x, pHead.y + r * 0.9, pHead.x + r * 0.5, pHead.y);
  ctx.stroke();
  ctx.restore();
}

// ============================================
// MAIN FRAME RENDERER
// ============================================
export function renderAnatomicalFrame({
  ctx,
  width,
  height,
  exercise,
  phase,
  rotX,
  rotY,
}) {
  const centerX = width / 2;
  const centerY = height / 2 + 6;
  const pattern = classifyExercisePattern(exercise);
  const muscles = exercise?.muscles || ['Full Body'];

  ctx.clearRect(0, 0, width, height);

  // 1. Medical Biomechanics Lab Background
  const bg = ctx.createRadialGradient(centerX, centerY - 30, 30, centerX, centerY, width * 0.8);
  bg.addColorStop(0, '#131d2e');
  bg.addColorStop(0.65, '#0b101b');
  bg.addColorStop(1, '#06080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 3D Perspective Projection
  const fov = 390;
  const project = (pt) => {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const x1 = pt.x * cosY - pt.z * sinY;
    const z1 = pt.x * sinY + pt.z * cosY;

    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const y2 = pt.y * cosX - z1 * sinX;
    const z2 = pt.y * sinX + z1 * cosX;

    const dist = 420;
    const scale = fov / Math.max(120, dist + z2);
    return { x: centerX + x1 * scale, y: centerY + y2 * scale, scale, z: z2 };
  };

  // 2. 3D Perspective Floor Grid
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  const floorY = 108;
  for (let i = -120; i <= 120; i += 30) {
    const a = project(v3(i, floorY, -120));
    const b = project(v3(i, floorY, 120));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    const c = project(v3(-120, floorY, i));
    const d = project(v3(120, floorY, i));
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }
  ctx.restore();

  // Compute Anatomical Pose
  const pose = computeAnatomicalPose(pattern, phase, exercise);

  // Plumb-line center of mass reference
  const pTopPlumb = project(v3(0, -110, 0));
  const pBotPlumb = project(v3(0, floorY, 0));
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
  ctx.beginPath();
  ctx.moveTo(pTopPlumb.x, pTopPlumb.y);
  ctx.lineTo(pBotPlumb.x, pBotPlumb.y);
  ctx.stroke();
  ctx.restore();

  // Project all joints
  const p = {
    head: project(pose.head),
    neckTop: project(pose.neckTop),
    chest: project(pose.chest),
    midSpine: project(pose.midSpine),
    pelvis: project(pose.pelvis),
    lShoulder: project(pose.lShoulder),
    rShoulder: project(pose.rShoulder),
    lElbow: project(pose.lElbow),
    rElbow: project(pose.rElbow),
    lHand: project(pose.lHand),
    rHand: project(pose.rHand),
    lHip: project(pose.lHip),
    rHip: project(pose.rHip),
    lKnee: project(pose.lKnee),
    rKnee: project(pose.rKnee),
    lAnkle: project(pose.lAnkle),
    rAnkle: project(pose.rAnkle),
    lToe: project(pose.lToe),
    rToe: project(pose.rToe),
  };

  // Muscle palettes
  const palChest = getMusclePalette(getMuscleRole('chest', muscles), phase);
  const palShoulders = getMusclePalette(getMuscleRole('shoulders', muscles), phase);
  const palBack = getMusclePalette(getMuscleRole('back', muscles), phase);
  const palBiceps = getMusclePalette(getMuscleRole('biceps', muscles), phase);
  const palTriceps = getMusclePalette(getMuscleRole('triceps', muscles), phase);
  const palQuads = getMusclePalette(getMuscleRole('quads', muscles), phase);
  const palCalves = getMusclePalette(getMuscleRole('calves', muscles), phase);
  const palCore = getMusclePalette(getMuscleRole('core', muscles), phase);
  const palNeutral = getMusclePalette('inactive', phase);

  // Determine upper-arm combined highlight (biceps or triceps)
  const armRole =
    getMuscleRole('biceps', muscles) === 'primary' || getMuscleRole('triceps', muscles) === 'primary'
      ? 'primary'
      : getMuscleRole('biceps', muscles) === 'synergist' || getMuscleRole('triceps', muscles) === 'synergist'
        ? 'synergist'
        : 'inactive';
  const palUpperArm = armRole === 'primary' ? (getMuscleRole('biceps', muscles) === 'primary' ? palBiceps : palTriceps) : armRole === 'synergist' ? palBiceps : palNeutral;

  // Build Depth-Sorted Render Queue (Painter's Algorithm)
  const drawList = [];
  const pushItem = (z, fn) => drawList.push({ z, fn });

  // Bench / Mat
  if (pose.bench) {
    const bTop = project(v3(pose.bench.x, pose.bench.y, pose.bench.z - 32));
    const bBot = project(v3(pose.bench.x, pose.bench.y, pose.bench.z + 32));
    const bLeg1 = project(v3(pose.bench.x, floorY, pose.bench.z - 22));
    const bLeg2 = project(v3(pose.bench.x, floorY, pose.bench.z + 22));
    pushItem((bTop.z + bBot.z) / 2 + 12, () => {
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4 * bTop.scale;
      ctx.beginPath();
      ctx.moveTo(bTop.x, bTop.y);
      ctx.lineTo(bLeg1.x, bLeg1.y);
      ctx.moveTo(bBot.x, bBot.y);
      ctx.lineTo(bLeg2.x, bLeg2.y);
      ctx.stroke();

      drawTaperedMuscle(ctx, bTop, bBot, 13, 14, 13, {
        fillStart: '#0f172a',
        fillMid: '#1e293b',
        fillEnd: '#090d16',
        stroke: 'rgba(100, 116, 139, 0.5)',
        fiber: 'rgba(255,255,255,0.03)',
        glow: null,
      });
      ctx.restore();
    });
  }

  // Torso (Upper Chest/Back + Core/Abs)
  const torsoZ = (p.chest.z + p.pelvis.z) / 2;
  const torsoPal =
    getMuscleRole('chest', muscles) === 'primary'
      ? palChest
      : getMuscleRole('back', muscles) === 'primary'
        ? palBack
        : getMuscleRole('chest', muscles) === 'synergist'
          ? palChest
          : palNeutral;
  pushItem(torsoZ, () => {
    // Pelvis / Core
    drawTaperedMuscle(ctx, p.midSpine, p.pelvis, 14.5, 13.5, 15, palCore);
    // Ribcage / Pecs / Lats
    drawTaperedMuscle(ctx, p.chest, p.midSpine, 19.5, 18.5, 14, torsoPal);
    // Clavicle skeletal landmark
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.6 * p.chest.scale;
    ctx.beginPath();
    ctx.moveTo(p.lShoulder.x, p.lShoulder.y);
    ctx.lineTo(p.chest.x, p.chest.y);
    ctx.lineTo(p.rShoulder.x, p.rShoulder.y);
    ctx.stroke();
    ctx.restore();
  });

  // Neck & Head
  pushItem((p.head.z + p.neckTop.z) / 2, () => {
    drawTaperedMuscle(ctx, p.chest, p.neckTop, 7, 5.5, 5, palNeutral);
    drawAnatomicalHead(ctx, p.head, p.neckTop);
  });

  // Thighs & Calves & Feet
  pushItem((p.lHip.z + p.lKnee.z) / 2, () => {
    drawTaperedMuscle(ctx, p.lHip, p.lKnee, 12.5, 13.5, 8.5, palQuads);
    drawJointCapsule(ctx, p.lKnee, 7.5, getMuscleRole('quads', muscles) === 'primary');
  });
  pushItem((p.rHip.z + p.rKnee.z) / 2, () => {
    drawTaperedMuscle(ctx, p.rHip, p.rKnee, 12.5, 13.5, 8.5, palQuads);
    drawJointCapsule(ctx, p.rKnee, 7.5, getMuscleRole('quads', muscles) === 'primary');
  });
  pushItem((p.lKnee.z + p.lAnkle.z) / 2, () => {
    drawTaperedMuscle(ctx, p.lKnee, p.lAnkle, 8, 9.5, 4.5, palCalves);
    drawTaperedMuscle(ctx, p.lAnkle, p.lToe, 4.5, 5, 3.5, palNeutral);
  });
  pushItem((p.rKnee.z + p.rAnkle.z) / 2, () => {
    drawTaperedMuscle(ctx, p.rKnee, p.rAnkle, 8, 9.5, 4.5, palCalves);
    drawTaperedMuscle(ctx, p.rAnkle, p.rToe, 4.5, 5, 3.5, palNeutral);
  });

  // Shoulders & Arms
  pushItem((p.lShoulder.z + p.lElbow.z) / 2, () => {
    drawJointCapsule(ctx, p.lShoulder, 9.5, getMuscleRole('shoulders', muscles) === 'primary');
    drawTaperedMuscle(ctx, p.lShoulder, p.lElbow, 8.5, 9.5, 6, palUpperArm);
    drawJointCapsule(ctx, p.lElbow, 5.8, armRole === 'primary');
  });
  pushItem((p.rShoulder.z + p.rElbow.z) / 2, () => {
    drawJointCapsule(ctx, p.rShoulder, 9.5, getMuscleRole('shoulders', muscles) === 'primary');
    drawTaperedMuscle(ctx, p.rShoulder, p.rElbow, 8.5, 9.5, 6, palUpperArm);
    drawJointCapsule(ctx, p.rElbow, 5.8, armRole === 'primary');
  });
  pushItem((p.lElbow.z + p.lHand.z) / 2, () => {
    drawTaperedMuscle(ctx, p.lElbow, p.lHand, 6, 6.8, 3.8, palNeutral);
    drawJointCapsule(ctx, p.lHand, 4.5, false);
  });
  pushItem((p.rElbow.z + p.rHand.z) / 2, () => {
    drawTaperedMuscle(ctx, p.rElbow, p.rHand, 6, 6.8, 3.8, palNeutral);
    drawJointCapsule(ctx, p.rHand, 4.5, false);
  });

  // Equipment
  if (pose.equipment) {
    const eq = pose.equipment;
    if (eq.type === 'barbell' || eq.type === 'pulldown-bar') {
      const pL = project(add3(eq.l, v3(-26, 0, 0)));
      const pR = project(add3(eq.r, v3(26, 0, 0)));
      pushItem((pL.z + pR.z) / 2 - 2, () => {
        ctx.save();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 4 * ((pL.scale + pR.scale) / 2);
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();

        if (eq.type === 'barbell') {
          for (const platePt of [pL, pR]) {
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.5 * platePt.scale;
            ctx.beginPath();
            ctx.ellipse(platePt.x, platePt.y, 6 * platePt.scale, 22 * platePt.scale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      });
    } else if (eq.type === 'dumbbells') {
      for (const handPt of [eq.l, eq.r]) {
        const pH = project(handPt);
        pushItem(pH.z - 2, () => {
          ctx.save();
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.4 * pH.scale;
          ctx.beginPath();
          ctx.roundRect(pH.x - 10 * pH.scale, pH.y - 7 * pH.scale, 20 * pH.scale, 14 * pH.scale, 3 * pH.scale);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
      }
    } else if (eq.type === 'pullup-bar') {
      const pL = project(v3(-55, eq.y, 0));
      const pR = project(v3(55, eq.y, 0));
      pushItem((pL.z + pR.z) / 2, () => {
        ctx.save();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 5 * pL.scale;
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
        ctx.restore();
      });
    } else if (eq.type === 'cable-high' || eq.type === 'cable-row') {
      const anchor = eq.type === 'cable-high' ? project(v3(0, -110, 20)) : project(v3(0, 18, 95));
      const pL = project(eq.l);
      const pR = project(eq.r);
      pushItem((pL.z + pR.z) / 2, () => {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(anchor.x, anchor.y);
        ctx.lineTo(pL.x, pL.y);
        ctx.moveTo(anchor.x, anchor.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  // Sort back-to-front (largest z first) and render
  drawList.sort((a, b) => b.z - a.z);
  for (const item of drawList) {
    item.fn();
  }

  // 3. Biomechanical HUD Overlay (Joint Angle + Legend)
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(12, 12, 132, 42, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('BIOMECHANICAL ROM', 22, 27);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${pose.hudJoint}: ${pose.angleDeg}°`, 22, 44);

  // Legend at bottom-left
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.beginPath();
  ctx.roundRect(12, height - 34, 210, 22, 8);
  ctx.fill();

  const legendItems = [
    { color: '#f43f5e', label: 'Primary', x: 24 },
    { color: '#f59e0b', label: 'Synergist', x: 88 },
    { color: '#64748b', label: 'Skeletal', x: 158 },
  ];
  ctx.font = '600 10px system-ui, sans-serif';
  for (const it of legendItems) {
    ctx.fillStyle = it.color;
    ctx.beginPath();
    ctx.arc(it.x, height - 23, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(it.label, it.x + 8, height - 19.5);
  }
  ctx.restore();
}
