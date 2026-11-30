/* Ертегілер әлемі — home page field: felt balls (киіз доп) with Kazakh ornament,
   pearls (інжу) and gold beads that gather in the hero, fall onto the steppe,
   assemble into a шаңырақ (the crown of the yurt) and finally fly past the
   camera, all driven by scroll progress. Physics follow the Gravity brief. */
import * as THREE from 'three';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// Palettes: emerald & pearl (default), gold & sun, sky & crystal, tulip.
export const THEMES = {
  emerald: { name: 'Изумруд пен інжу', desc: 'Терең изумруд шарлар, жұмсақ інжу жарқылы.', color: '#0E8A65' },
  gold: { name: 'Алтын мен күн', desc: 'Алтын сақадай жылы, күн нұрлы шарлар.', color: '#E8A817' },
  sky: { name: 'Көгілдір аспан', desc: 'Кең даланың мөлдір, көгілдір аспаны.', color: '#4FB4F0' },
  tulip: { name: 'Қызғалдақ', desc: 'Көктемгі далада гүлдеген қызғалдақ.', color: '#E85D75' },
};
function paletteOf(hex) {
  const h = hex.toLowerCase();
  const P = (a, b, c, d, e) => ({ pastel: new THREE.Color(a), light: new THREE.Color(b), medium: new THREE.Color(c), deep: new THREE.Color(d), glass: new THREE.Color(e) });
  if (h === '#0e8a65') return P('#E6F7EF', '#8FE0BE', '#0E8A65', '#06543D', '#3FC79A');
  if (h === '#e8a817') return P('#FFF8E3', '#FFE08A', '#E8A817', '#B67F00', '#FFC93C');
  if (h === '#4fb4f0') return P('#EEF8FF', '#B9E3FF', '#4FB4F0', '#1F7CC0', '#8FD3FF');
  if (h === '#e85d75') return P('#FFF1F3', '#FFC2CC', '#E85D75', '#B8304A', '#FF9AAB');
  const c = new THREE.Color(hex);
  return { pastel: c.clone().offsetHSL(0, -0.15, 0.25), light: c.clone().offsetHSL(0, -0.05, 0.12), medium: c.clone(), deep: c.clone().offsetHSL(0.01, 0.1, -0.12), glass: c.clone() };
}

// Felt texture: white base with a band of ram-horn (қошқар мүйіз) motifs; the material
// colour multiplies it, so the ornament reads as darker embroidery in any palette.
function feltTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  const horn = (x, y, s) => {
    g.beginPath(); g.moveTo(x, y + 12 * s); g.lineTo(x, y);
    g.bezierCurveTo(x, y - 13 * s, x - 15 * s, y - 13 * s, x - 15 * s, y - 2 * s); g.bezierCurveTo(x - 15 * s, y + 6 * s, x - 5 * s, y + 6 * s, x - 5 * s, y);
    g.moveTo(x, y); g.bezierCurveTo(x, y - 13 * s, x + 15 * s, y - 13 * s, x + 15 * s, y - 2 * s); g.bezierCurveTo(x + 15 * s, y + 6 * s, x + 5 * s, y + 6 * s, x + 5 * s, y);
    g.stroke();
  };
  g.strokeStyle = 'rgba(40,18,0,.42)'; g.lineWidth = 5;
  for (let i = 0; i < 8; i++) horn(32 + i * 64, 136, 1.5);
  g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 100); g.lineTo(512, 100); g.moveTo(0, 166); g.lineTo(512, 166); g.stroke();
  g.lineWidth = 2.6;
  for (let i = 0; i < 16; i++) { horn(16 + i * 32, 62, 0.55); horn(16 + i * 32, 206, 0.55); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// The шаңырақ silhouette: an outer ring plus the crossed bars (күләштер).
function inShanyraq(x, y) {
  const r = Math.hypot(x, y);
  if (r > 1.02) return false;
  if (r >= 0.74) return true;
  const bars = [-0.34, 0, 0.34];
  const d1 = (x + y) / Math.SQRT2, d2 = (x - y) / Math.SQRT2;
  return bars.some((o) => Math.abs(d1 - o) < 0.07 || Math.abs(d2 - o) < 0.07);
}

export function createField(container, canvas, control, mousePos, ballColor, onReady) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 11);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const hemiLight = new THREE.HemisphereLight(0xffffff, new THREE.Color(ballColor), 1.6);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(-6, 10, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048; keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.5; keyLight.shadow.camera.far = 30;
  keyLight.shadow.camera.left = -8; keyLight.shadow.camera.right = 8; keyLight.shadow.camera.top = 8; keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0003; keyLight.shadow.radius = 12.0;
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xffffff, 1.25); rimLight.position.set(8, 7, -8); scene.add(rimLight);
  const frontLight = new THREE.DirectionalLight(0xffffff, 0.4); frontLight.position.set(0, 0, 11); scene.add(frontLight);
  const sideBounceLight = new THREE.DirectionalLight(0xffffff, 0.3); sideBounceLight.position.set(-9, -2, 4); scene.add(sideBounceLight);

  let viewportWidth = 10, viewportHeight = 6;
  const updateFrustumBounds = () => {
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    viewportHeight = 2 * Math.tan(fovRad / 2) * camera.position.z;
    viewportWidth = viewportHeight * (container.clientWidth / container.clientHeight);
  };
  updateFrustumBounds();
  const isMobile = window.innerWidth < 768;
  const ballCount = isMobile ? 54 : 96;

  // Scroll-driven palettes: chosen hero colour → gold → sky.
  const palette = paletteOf(ballColor);
  const palHero = palette, palMid = paletteOf(ballColor.toLowerCase() === '#e8a817' ? '#0e8a65' : '#e8a817'), palEnd = paletteOf('#4fb4f0');
  const ROLES = ['pastel', 'light', 'medium', 'deep', 'glass'];
  const curPal = { pastel: new THREE.Color(), light: new THREE.Color(), medium: new THREE.Color(), deep: new THREE.Color(), glass: new THREE.Color() };

  const sphereGeometry = new THREE.SphereGeometry(1, 48, 48);
  const felt = feltTexture();
  const balls = [];
  for (let i = 0; i < ballCount; i++) {
    let radius = 0.33;
    const rand = Math.random();
    if (rand < 0.3) radius = 0.27 + Math.random() * 0.12;
    else if (rand < 0.8) radius = 0.42 + Math.random() * 0.18;
    else radius = 0.66 + Math.random() * 0.21;
    let chosenColor = palette.medium, sphereMat, role = 'medium', fixed = false;
    const kind = Math.random();
    const isGlass = kind < 0.12;
    if (isGlass) {
      // translucent glass beads (no transmission pass: cheaper to compile and draw)
      sphereMat = new THREE.MeshPhysicalMaterial({ color: palette.glass, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, emissive: palette.glass, emissiveIntensity: 0.18, transparent: true, opacity: 0.62 });
      role = 'glass';
    } else if (kind < 0.3) {
      // інжу: pearls with a soft rainbow sheen
      sphereMat = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.6, sheenRoughness: 0.3, sheenColor: new THREE.Color('#FFE2F0'), emissive: '#FFF3E0', emissiveIntensity: 0.2, transparent: true });
      role = 'pearl'; fixed = true; radius *= 0.8;
    } else if (kind < 0.4) {
      // алтын моншақ: small gold beads
      sphereMat = new THREE.MeshPhysicalMaterial({ color: '#E9B43C', roughness: 0.26, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: '#7A5200', emissiveIntensity: 0.18, transparent: true });
      role = 'gold'; fixed = true; radius *= 0.62;
    } else {
      // киіз доп: felt balls embroidered with ram-horn ornament
      const colorRand = Math.random();
      if (colorRand < 0.12) { chosenColor = palette.pastel; role = 'pastel'; } else if (colorRand < 0.38) { chosenColor = palette.light; role = 'light'; } else if (colorRand < 0.78) { chosenColor = palette.medium; role = 'medium'; } else { chosenColor = palette.deep; role = 'deep'; }
      sphereMat = new THREE.MeshPhysicalMaterial({ color: chosenColor, map: felt, roughness: 0.8, metalness: 0.0, sheen: 0.55, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffffff'), emissive: chosenColor, emissiveIntensity: 0.06, transparent: true });
    }
    const group = new THREE.Group();
    const sphereMesh = new THREE.Mesh(sphereGeometry, sphereMat);
    sphereMesh.scale.setScalar(radius); sphereMesh.castShadow = true; sphereMesh.receiveShadow = true;
    group.add(sphereMesh); group.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); scene.add(group);
    balls.push({ id: i, radius, mass: Math.pow(radius, 3), position: new THREE.Vector3(), velocity: new THREE.Vector3(), meshGroup: group, sphere: sphereMesh, material: sphereMat, role, isGlass, fixed, visualScale: radius, shapeTarget: new THREE.Vector3() });
  }
  // Soft studio reflections for pearls and gold (optional: the field works without them).
  import('three/addons/environments/RoomEnvironment.js').then((m) => {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new m.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
  }).catch(() => {});
  let shapeScale = 1;

  // Spread the balls evenly over the silhouette (farthest-point picks) and shrink
  // them so their total area fills it; the biggest balls take the outer ring.
  const assignShapeTargets = () => {
    const S = Math.min(viewportWidth * 0.28, viewportHeight * 0.36);
    const baseCY = -viewportHeight * 0.02;
    const cand = [];
    for (let k = 0; k < 2400; k++) { const x = Math.random() * 2.1 - 1.05, y = Math.random() * 2.1 - 1.05; if (inShanyraq(x, y)) cand.push([x, y]); }
    const area = (cand.length / 2400) * (2.1 * S) ** 2;
    const ballArea = balls.reduce((s, b) => s + Math.PI * b.radius * b.radius, 0);
    shapeScale = Math.max(0.22, Math.min(1, Math.sqrt(0.82 * area / ballArea)));
    const picked = [cand[0]];
    const dist = cand.map((p) => Math.hypot(p[0] - cand[0][0], p[1] - cand[0][1]));
    while (picked.length < balls.length) {
      let bi = 0;
      for (let k = 1; k < cand.length; k++) if (dist[k] > dist[bi]) bi = k;
      const p = cand[bi]; picked.push(p);
      for (let k = 0; k < cand.length; k++) dist[k] = Math.min(dist[k], Math.hypot(cand[k][0] - p[0], cand[k][1] - p[1]));
    }
    picked.sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]));
    balls.slice().sort((a, b) => b.radius - a.radius).forEach((b, i) => {
      b.shapeTarget.set(picked[i][0] * S, picked[i][1] * S + baseCY, (Math.random() - 0.5) * 0.35);
    });
  };
  assignShapeTargets();

  const scatterFar = (withInwardVelocity) => {
    const R = Math.max(viewportWidth, viewportHeight) * 1.5;
    for (const b of balls) {
      const a = Math.random() * Math.PI * 2;
      const px = Math.cos(a) * R * 1.25, py = Math.sin(a) * R * 0.85, pz = (Math.random() - 0.5) * 4;
      b.position.set(px, py, pz); b.meshGroup.position.copy(b.position);
      if (withInwardVelocity) b.velocity.set(-px, -py, -pz).normalize().multiplyScalar(0.08 + Math.random() * 0.05); else b.velocity.set(0, 0, 0);
    }
  };
  scatterFar(false);

  const params = { rebound: -0.3, mouseRepelForce: 0.05, mouseRepelRadius: 4.4, centerAttractForce: 0.0035, bounciness: 0.02 };
  const mouseProjVec = new THREE.Vector3(), mouseWorld3D = new THREE.Vector3();
  const updateMouse3D = () => {
    mouseProjVec.set(mousePos.x, mousePos.y, 0.5); mouseProjVec.unproject(camera);
    const dir = mouseProjVec.sub(camera.position).normalize();
    const distance = -camera.position.z / dir.z;
    mouseWorld3D.copy(camera.position).add(dir.multiplyScalar(distance));
  };

  let raf = 0, localStarted = false, entranceStart = 0, reportedReady = false, mouseSpeed = 0;
  const clock = new THREE.Clock();
  const diffVec = new THREE.Vector3(), collideDiff = new THREE.Vector3(), relVel = new THREE.Vector3(), deltaPos = new THREE.Vector3(), rotAxis = new THREE.Vector3(), prevMouseWorld = new THREE.Vector3();

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const time = clock.getElapsedTime();
    updateMouse3D();
    if (control.started && !localStarted) { localStarted = true; entranceStart = time; scatterFar(true); }
    if (!localStarted) { renderer.render(scene, camera); if (!reportedReady) { reportedReady = true; onReady(); } return; }

    const progress = control.progress;
    const heroF = 1 - smoothstep(0.30, 0.80, progress);
    const dropRaw = smoothstep(0.40, 0.95, progress);
    const flyF = smoothstep(2.7, 3.45, progress);
    const shapeF = smoothstep(1.40, 2.05, progress) * (1 - smoothstep(2.55, 3.0, progress));
    const dropF = dropRaw * (1 - smoothstep(1.25, 1.75, progress));

    const bMid = smoothstep(0.55, 1.05, progress), bEnd = smoothstep(1.40, 1.95, progress);
    for (const role of ROLES) curPal[role].copy(palHero[role]).lerp(palMid[role], bMid).lerp(palEnd[role], bEnd);
    hemiLight.groundColor.copy(curPal.medium);

    const entranceT = easeOutCubic(clamp01((time - entranceStart) / 2.2));
    const attractionBoost = lerp(7.5, 1, entranceT);
    const isMouseInteracting = Math.abs(mousePos.x) < 0.99 || Math.abs(mousePos.y) < 0.99;
    mouseSpeed = isMouseInteracting ? Math.min(3, mouseWorld3D.distanceTo(prevMouseWorld)) : 0;
    prevMouseWorld.copy(mouseWorld3D);

    let damping = 0.91;
    damping = lerp(damping, 0.992, dropF); damping = lerp(damping, 0.90, shapeF); damping = lerp(damping, 0.985, flyF);
    const camZ = camera.position.z;
    const clusterActive = Math.max(heroF, entranceT < 1 ? 1 : 0);

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (heroF > 0.01) {
        b.velocity.x += Math.sin(time * 0.4 + b.id * 1.5) * 0.0004 * b.radius * heroF;
        b.velocity.y += Math.cos(time * 0.5 + b.id * 1.2) * 0.0004 * b.radius * heroF;
        b.velocity.z += Math.sin(time * 0.35 + b.id) * 0.0001 * heroF;
      }
      const clusterStrength = params.centerAttractForce * attractionBoost * clusterActive;
      if (clusterStrength > 0.00001) {
        b.velocity.x += (0 - b.position.x) * clusterStrength * 0.38;
        b.velocity.y += (0 - b.position.y) * clusterStrength * 1.85;
        b.velocity.z += (0 - b.position.z) * clusterStrength * 1.8;
      }
      if (dropF > 0.001) b.velocity.y -= 0.011 * dropF;
      if (shapeF > 0.001) {
        const k = 0.06 * shapeF;
        b.velocity.x += (b.shapeTarget.x - b.position.x) * k;
        b.velocity.y += (b.shapeTarget.y - b.position.y) * k;
        b.velocity.z += (b.shapeTarget.z - b.position.z) * k;
      }
      if (flyF > 0.001) {
        const stagger = (b.id * 0.6180339887) % 1;
        const local = smoothstep(stagger * 0.55, stagger * 0.55 + 0.45, flyF);
        b.velocity.z += 0.05 * local; b.velocity.x += b.position.x * 0.006 * local; b.velocity.y += b.position.y * 0.006 * local;
      }
      if (isMouseInteracting) {
        diffVec.subVectors(b.position, mouseWorld3D);
        const rawDist = diffVec.length();
        const down = mousePos.isDown;
        const R = down ? params.mouseRepelRadius * 1.4 : params.mouseRepelRadius;
        const F = down ? params.mouseRepelForce * 1.7 : params.mouseRepelForce;
        if (rawDist < R && rawDist > 0.0001) {
          const ratio = rawDist / R;
          const smoothFactor = 1.0 - (ratio * ratio * (3.0 - 2.0 * ratio));
          const push = smoothFactor * F * (1 + mouseSpeed * 3.2);
          diffVec.normalize(); diffVec.z *= 0.12; diffVec.normalize();
          b.velocity.addScaledVector(diffVec, push);
        }
      }
      b.velocity.multiplyScalar(damping);
      b.position.addScaledVector(b.velocity, 1);
      if (!b.fixed) { const c = b.isGlass ? curPal.glass : curPal[b.role]; b.material.color.copy(c); b.material.emissive.copy(c); }
      const baseOp = b.isGlass ? 0.62 : 1;
      b.material.opacity = baseOp * (flyF > 0.001 ? 1 - smoothstep(camZ - 2.6, camZ - 0.3, b.position.z) : 1);
      const targetVis = b.radius * (1 - (1 - shapeScale) * shapeF);
      b.visualScale += (targetVis - b.visualScale) * 0.12;
      b.sphere.scale.setScalar(b.visualScale);
    }

    const collideScale = 0.28 * (1 - 0.93 * shapeF) * (1 - flyF);
    for (let step = 0; step < 4; step++) {
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const b1 = balls[i], b2 = balls[j];
          collideDiff.subVectors(b2.position, b1.position);
          const dist = collideDiff.length(), minDist = b1.visualScale + b2.visualScale;
          if (dist < minDist && dist > 0.001) {
            const overlap = minDist - dist;
            collideDiff.multiplyScalar(1 / dist);
            const totalMass = b1.mass + b2.mass;
            b1.position.addScaledVector(collideDiff, -overlap * (b2.mass / totalMass) * collideScale);
            b2.position.addScaledVector(collideDiff, overlap * (b1.mass / totalMass) * collideScale);
            relVel.subVectors(b2.velocity, b1.velocity);
            const velAlongNormal = relVel.dot(collideDiff);
            if (velAlongNormal < -0.0001) {
              const impulse = -(1 + params.bounciness) * velAlongNormal / (1 / b1.mass + 1 / b2.mass);
              b1.velocity.addScaledVector(collideDiff, -impulse / b1.mass);
              b2.velocity.addScaledVector(collideDiff, impulse / b2.mass);
            }
          }
        }
      }
    }

    const xBound = viewportWidth / 2 - 0.2, topY = viewportHeight / 2 - 0.05, floorY = -viewportHeight / 2 + 0.05, zBound = 2.0;
    const restitution = 0.30 + 0.35 * dropF, contain = flyF < 0.5, zContain = flyF < 0.02;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i], r = b.visualScale;
      if (contain) {
        if (b.position.x < -xBound - r) { b.position.x = -xBound - r; b.velocity.x *= params.rebound; } else if (b.position.x > xBound + r) { b.position.x = xBound + r; b.velocity.x *= params.rebound; }
        if (b.position.y - r < floorY) { b.position.y = floorY + r; if (b.velocity.y < 0) b.velocity.y = -b.velocity.y * restitution; if (dropF > 0.3) { b.velocity.x *= 0.86; b.velocity.z *= 0.86; } }
        if (b.position.y + r > topY) { b.position.y = topY - r; if (b.velocity.y > 0) b.velocity.y *= params.rebound; }
      }
      if (zContain) { if (b.position.z < -zBound) { b.position.z = -zBound; b.velocity.z *= params.rebound; } else if (b.position.z > zBound) { b.position.z = zBound; b.velocity.z *= params.rebound; } }
      deltaPos.copy(b.position).sub(b.meshGroup.position);
      if (deltaPos.lengthSq() > 0.000001) { rotAxis.set(deltaPos.y, -deltaPos.x, 0).normalize(); b.meshGroup.rotateOnWorldAxis(rotAxis, (deltaPos.length() / b.radius) * 0.95); }
      b.meshGroup.position.copy(b.position);
    }
    renderer.render(scene, camera);
    if (!reportedReady) { reportedReady = true; onReady(); }
  };
  frame();

  const handleResize = () => {
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height; camera.updateProjectionMatrix();
    renderer.setSize(width, height); updateFrustumBounds(); assignShapeTargets();
  };
  const ro = new ResizeObserver(handleResize); ro.observe(container);

  return {
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      balls.forEach((b) => b.material.dispose()); felt.dispose(); sphereGeometry.dispose(); if (scene.environment) scene.environment.dispose(); renderer.dispose();
    },
  };
}
