import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

let sceneView = null;
let polling = false;
let timer = null;
let lastState = null;
let lastFrame = null;
let lastFrameAt = 0;
let cameraFailed = false;
let spatialAudio = null;
let tagAudioPosition = null;
let mockPose = null;
let liveTipPose = null;
let imuPoseEnabled = false;
let tagRotationEnabled = true;
const imuEnabled = {head: true, pointer: true};
const imuZero = {};
let latestImuAttitudes = {};
let latestImuAt = -Infinity;
let imuAnchor = null;
const imuTranslation = {started: Infinity, streams: {}};
let manualWand = null;
let motionTest = null;
const timeline = [];
const signalHistory = {events: [], cursor: 0, generation: '', offset: null, baselines: {}};
const signalTrackNames = {tag: 'Tag pose', camera: 'Camera frames', head: 'Head IMU', wand: 'Wand IMU', tof: 'ToF range'};
let signalTracks = Object.keys(signalTrackNames).map(key => ({key, visible: key !== 'tof'}));
const signalMotionViews = new Map();
const signalAxisColors = ['#ff7479', '#80dd89', '#80acff'];
const sensorTimeline = [];
const accelerationViews = new Map();
const timelineWindowMs = 15000;
let tagSmoothingMs = 100;
const sceneFloorZ = -1.145;
const sceneFloorHalfSize = 3;
const previewSoundColor = '#ff45d1';
const wandColor = '#8be67b';
const tofRayColor = '#ff3848';
const modelDefaults = {wandSize: 72, tofFore: 44, tofHeight: -60, earWidth: 160, earFore: -12, earHeight: -10, cameraFore: 100, cameraSide: 0, cameraHeight: 25};
const modelDimensions = {...modelDefaults};
const trackingColors = { observed: '#68dac4', predicted: '#ffce67', lost: '#ff7888', offline: '#65738d' };
const byId = document.getElementById.bind(document);

/** Write a text value without interpreting telemetry as HTML. @param {string} id Element ID. @param {string} value Display text. @returns {void} */
function text(id, value) { byId(id).textContent = value; }
/** Validate a finite three-component vector. @param {unknown} v Candidate vector in the caller's units/frame. @returns {boolean} Whether all three components are finite. */
function vector(v) { return Array.isArray(v) && v.length === 3 && v.every(Number.isFinite); }
/** Format XYZ components in their supplied units/frame. @param {number[]} v XYZ vector. @param {string} unit Display unit. @returns {string} Formatted vector or unavailable marker. */
function xyz(v, unit = '') { return vector(v) ? `${v.map(fixed).join(' / ')} ${unit}`.trim() : 'Not reported'; }
/** Format a finite scalar to two decimals. @param {number} n Scalar in caller units. @returns {string} Decimal text. */
function fixed(n) { return n.toFixed(2); }
/** Set a status label and color. @param {string} id Element ID. @param {string} label Status text. @param {string} tone Semantic status color. @returns {void} */
function status(id, label, tone = 'off') { text(id, label); byId(id).dataset.tone = tone; }
/** Extract ZYX Euler angles from a row-major body-to-reference matrix. @param {number[]} m Unitless 3×3 rotation. @returns {number[]|null} Roll/pitch/yaw in degrees, or null. */
function euler(m) {
  if (!Array.isArray(m) || m.length !== 9 || !m.every(Number.isFinite)) return null;
  return [Math.atan2(m[7], m[8]), Math.asin(Math.max(-1, Math.min(1, -m[6]))), Math.atan2(m[3], m[0])].map(degrees);
}
/** Convert radians to degrees. @param {number} n Angle in radians. @returns {number} Angle in degrees. */
function degrees(n) { return n * 180 / Math.PI; }
/** Convert standard gravity units to m/s². @param {number} n Acceleration in g. @returns {number} Acceleration in m/s². */
function acceleration(n) { return n * 9.80665; }
/** Render one IMU in its published reference frame. @param {string} key Card prefix. @param {object} sensor Sensor telemetry. @param {boolean} online API availability. @returns {void} */
function renderImu(key, sensor, online) {
  const angles = displayImuAngles(key, sensor);
  const valid = vector(angles);
  const age = key === 'head' ? sensor.age_s : sensor.sample_age_s;
  const fresh = online && (key === 'head' ? sensor.fresh === true : sensor.imu_fresh === true) && (!Number.isFinite(age) || age <= .25);
  const received = valid || Number.isInteger(sensor.sequence);
  status(`${key}-status`, fresh ? 'Live' : received ? 'Stale' : 'No data', fresh ? 'good' : received ? 'warn' : 'off');
  /** Render one Euler component in degrees. @param {string} axis Euler axis name. @param {number} index Component index. @returns {void} */
  function renderAngle(axis, index) {
    text(`${key}-${axis}`, valid ? `${angles[index].toFixed(1)}°` : '—');
  }
  ['roll', 'pitch', 'yaw'].forEach(renderAngle);
  const cube = byId(`${key}-cube`);
  cube.hidden = !valid;
  byId(`${key}-orientation-empty`).hidden = valid;
  if (valid) {
    const [roll, pitch, yaw] = angles;
    cube.style.transform = `rotateX(-22deg) rotateY(28deg) rotateZ(${-yaw}deg) rotateY(${pitch}deg) rotateX(${-roll}deg)`;
    cube.style.opacity = fresh ? '1' : '.35';
  }
  const accel = vector(sensor.accel_mps2) ? sensor.accel_mps2 : vector(sensor.accel_g) ? sensor.accel_g.map(acceleration) : null;
  renderAccelerationViews(key, vector(sensor.accel_g) ? sensor.accel_g : accel?.map(value => value / 9.80665), fresh);
  text(`${key}-accel`, xyz(accel));
  text(`${key}-gyro`, xyz(sensor.gyro_dps));
  const frame = imuZero[key] ? 'Orientation relative to zero' : key === 'pointer' && (sensor.matrix_pointer_inertial || sensor.euler_deg) ? 'Local IMU frame · yaw unregistered' : 'Published sensor frame';
  if (key === 'head') {
    const bridge = sensor.source === 'head-usb' || sensor.source === 'espnow-bridge';
    byId('head-bridge').hidden = !bridge;
    text('head-serial', bridge ? `${sensor.protocol ?? 'H1'} #${sensor.sequence} · ${sensor.device} · ${sensor.baud} baud` : 'Waiting for head USB data');
    const raw = Array.isArray(sensor.values) && sensor.values.every(Number.isFinite) ? sensor.values.map(fixed).join(' / ') : '—';
    const temperature = Number.isFinite(sensor.temperature_c) ? ` · ${sensor.temperature_c.toFixed(1)} °C` : '';
    text('head-raw', bridge ? `${raw}${temperature}` : '—');
    if (bridge) {
      text('head-detail', fresh ? imuZero.head ? 'Orientation relative to zero' : valid && sensor.orientation_reference === 'startup-relative' ? 'Yaw relative to startup' : '' : 'Head samples stale');
      return;
    }
  }
  text(`${key}-detail`, `${frame}${Number.isFinite(age) ? ` · ${(age * 1000).toFixed(0)} ms old` : ''}${!online ? ' · connection lost' : ''}.`);
}
/** Add XY, XZ and YZ plots in each IMU's published sensor frame. */
function configureAccelerationViews() {
  const names = ['X', 'Y', 'Z'];
  const colors = ['#be9cff', '#6ce4de', '#77acff'];
  for (const key of ['head', 'pointer']) {
    const container = byId(`${key}-accel-views`);
    container.setAttribute('data-stale', '');
    const plots = [[0, 1], [0, 2], [1, 2]].map(([x, y]) => {
      const plot = document.createElement('div');
      plot.className = 'accel-plot';
      plot.setAttribute('role', 'img');
      plot.setAttribute('aria-label', `${names[x]} and ${names[y]} acceleration`);
      plot.style.setProperty('--axis-horizontal', colors[x]);
      plot.style.setProperty('--axis-vertical', colors[y]);
      const horizontal = document.createElement('span'), vertical = document.createElement('span'), dot = document.createElement('span');
      horizontal.className = 'accel-axis accel-axis-horizontal';
      vertical.className = 'accel-axis accel-axis-vertical';
      horizontal.textContent = `+${names[x]}`;
      vertical.textContent = `+${names[y]}`;
      dot.className = 'accel-dot';
      plot.append(horizontal, vertical, dot);
      container.append(plot);
      return {x, y, dot};
    });
    accelerationViews.set(key, {container, plots, baseline: null, previous: null, time: 0, timer: null});
  }
}

/** Position the orthogonal dots for a sensor-frame acceleration vector in g. */
function placeAccelerationDots(plots, values) {
  for (const {x, y, dot} of plots) {
    dot.style.left = `${50 + 43 * Math.max(-1, Math.min(1, values[x] / 1.5))}%`;
    dot.style.top = `${50 - 43 * Math.max(-1, Math.min(1, values[y] / 1.5))}%`;
  }
}

/** Show acceleration changes above 0.08 g against a moving baseline, then recenter after the selected milliseconds. */
function renderAccelerationViews(key, sample, fresh) {
  const view = accelerationViews.get(key);
  const available = fresh && vector(sample);
  view.container.toggleAttribute('data-stale', !available);
  if (!available) {
    if (view.baseline) {
      clearTimeout(view.timer);
      placeAccelerationDots(view.plots, [0, 0, 0]);
      view.baseline = null;
    }
    return;
  }
  const now = performance.now();
  if (!view.baseline) {
    view.baseline = sample.slice();
    view.previous = sample.slice();
    view.time = now;
    return;
  }
  const delta = sample.map((value, index) => value - view.baseline[index]);
  const change = Math.hypot(...sample.map((value, index) => value - view.previous[index]));
  const weight = 1 - Math.exp(-(now - view.time) / 550);
  for (let index = 0; index < 3; index += 1) view.baseline[index] += delta[index] * weight;
  view.time = now;
  if (change < .08) return;
  view.previous = sample.slice();
  placeAccelerationDots(view.plots, delta);
  clearTimeout(view.timer);
  const requested = byId('accel-snap-ms').valueAsNumber;
  const duration = Number.isFinite(requested) ? Math.max(20, Math.min(2000, requested)) : 100;
  view.timer = setTimeout(() => placeAccelerationDots(view.plots, [0, 0, 0]), duration);
}
/** Draw tag visibility only from fresh camera reports. @param {object} camera Camera telemetry. @param {boolean} fresh Camera frame freshness. @returns {void} */
function renderTags(camera, fresh) {
  const configured = Array.isArray(camera.target_marker_ids) ? camera.target_marker_ids.filter(Number.isInteger) : [];
  const seen = Array.isArray(camera.marker_ids) ? camera.marker_ids.filter(Number.isInteger) : [];
  const ids = [...new Set([...configured, ...seen])];
  byId('tags').replaceChildren();
  for (const id of ids) {
    const row = document.createElement('div'); row.className = 'tag-row';
    const visible = fresh && camera.position_fresh === true && seen.includes(id);
    row.dataset.visible = String(visible);
    const label = document.createElement('strong'); label.textContent = `ID ${id}`;
    const value = document.createElement('span'); value.textContent = !fresh ? 'Unknown' : visible ? 'Visible' : 'Not visible';
    row.append(label, value); byId('tags').append(row);
  }
  if (!ids.length) text('tags', 'No configured tag IDs reported.');
  status('tag-status', fresh ? 'Live camera' : 'Unknown', fresh ? 'good' : 'off');
}
/** Build the listener facing +X, with the camera optical origin at the brow and a separate ear-midpoint marker. */
function createListener() {
  const listener = new THREE.Group();
  const ears = [];
  const head = new THREE.MeshStandardMaterial({ color: '#64bafa', roughness: .8 });
  const clothing = new THREE.MeshStandardMaterial({ color: '#35649a', roughness: .9 });
  const detail = new THREE.MeshStandardMaterial({ color: '#173050', roughness: .85 });
  const sphere = new THREE.SphereGeometry(1, 20, 14);
  const earPad = new THREE.CylinderGeometry(.037, .037, .025, 24);
  const earCap = new THREE.CylinderGeometry(.028, .028, .008, 24);
  const padMaterial = new THREE.MeshStandardMaterial({color: '#751656', roughness: .75});
  const capMaterial = new THREE.MeshStandardMaterial({color: previewSoundColor, emissive: '#5b0748', roughness: .48});

  /** Place an ellipsoid with its center and radii expressed in listener-frame metres. */
  function addPart(material, center, radii) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.position.fromArray(center);
    mesh.scale.fromArray(radii);
    listener.add(mesh);
    return mesh;
  }

  addPart(head, [0, 0, 0], [.095, .078, .115]);
  addPart(head, [.09, 0, -.014], [.024, .018, .024]);
  addPart(head, [-.014, 0, -.13], [.047, .047, .073]);
  addPart(clothing, [-.017, 0, -.36], [.115, .201, .225]);
  addPart(clothing, [-.011, 0, -.59], [.106, .155, .117]);
  for (const side of [-1, 1]) {
    const ear = addPart(head, [0, 0, 0], [.024, .016, .033]);
    const pad = new THREE.Mesh(earPad, padMaterial);
    const cap = new THREE.Mesh(earCap, capMaterial);
    ears.push({side, ear, pad, cap});
    listener.add(pad, cap);
    addPart(detail, [.088, side * .034, .015], [.006, .012, .006]);
    addPart(clothing, [-.02, side * .195, -.435], [.058, .055, .187]).rotation.x = side * .13;
    addPart(head, [-.004, side * .235, -.62], [.039, .032, .073]);
    addPart(clothing, [-.021, side * .083, -.83], [.067, .067, .254]);
    addPart(detail, [.02, side * .083, -1.095], [.103, .065, .05]);
  }
  const headUnit = new THREE.Mesh(new THREE.BoxGeometry(.027, .038, .026), new THREE.MeshStandardMaterial({color: wandColor}));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .008, 16), new THREE.MeshStandardMaterial({color: '#102036'}));
  lens.rotation.z = -Math.PI / 2;
  const center = new THREE.Mesh(new THREE.SphereGeometry(.009, 12, 8), new THREE.MeshBasicMaterial({color: '#c19aff', depthTest: false}));
  center.renderOrder = 3;
  listener.add(headUnit, lens, center);
  listener.userData.mounts = {ears, headUnit, lens, center};
  return listener;
}
/** Create an orbitable scene in metres with +X forward, +Y left and +Z up. @returns {object} Scene objects; throws if WebGL initialization fails. */
function createScene() {
  const canvas = byId('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#090b0e');
  const camera = new THREE.PerspectiveCamera(45, 1, .01, 100); camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true;
  const grid = new THREE.GridHelper(2 * sceneFloorHalfSize, 24, '#5669a3', '#252d46'); grid.rotation.x = Math.PI / 2; grid.position.z = sceneFloorZ; scene.add(grid);
  const listener = createListener();
  scene.add(listener, new THREE.HemisphereLight('#e4f0ff', '#495875', 2));
  const keyLight = new THREE.DirectionalLight('#f0f6ff', 2);
  keyLight.position.set(2, -3, 4); scene.add(keyLight);
  const probe = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(.072, .072, .072), new THREE.MeshBasicMaterial({ transparent: true }));
  cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(cube.geometry), new THREE.LineBasicMaterial({ color: '#dce3ff', transparent: true })));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.026, .033, .158, 8), new THREE.MeshBasicMaterial({ transparent: true }));
  grip.rotation.x = Math.PI / 2;
  grip.position.z = -.111;
  grip.userData.shade = .48;
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(.014, .017, .03, 12), new THREE.MeshBasicMaterial({ transparent: true }));
  emitter.rotation.z = -Math.PI / 2;
  emitter.userData.shade = .75;
  probe.add(cube, grip, emitter); scene.add(probe);
  const hit = makeLaserTip(); scene.add(hit);
  const testSource = new THREE.Mesh(new THREE.SphereGeometry(.035, 16, 12), new THREE.MeshBasicMaterial({color: previewSoundColor}));
  testSource.visible = false; scene.add(testSource);
  const tipPulse = new THREE.Group();
  const waveGeometry = new THREE.RingGeometry(.9, 1, 48);
  for (let index = 0; index < 3; index += 1) {
    const material = new THREE.MeshBasicMaterial({color: previewSoundColor, transparent: true, depthWrite: false, side: THREE.DoubleSide});
    tipPulse.add(new THREE.Mesh(waveGeometry, material));
  }
  const pulseCenter = new THREE.Mesh(new THREE.SphereGeometry(.014, 12, 8), new THREE.MeshBasicMaterial({color: previewSoundColor}));
  tipPulse.add(pulseCenter);
  tipPulse.visible = false;
  scene.add(tipPulse);
  const baseline = makeLine(wandColor, scene, true), beam = makeLine(tofRayColor, scene, true), sight = makeLine(previewSoundColor, scene, true);
  const mockBeam = makeLine('#ffce67', scene);
  const mockMarker = hit.clone();
  scene.add(mockMarker);
  const obstacles = createVirtualObstacles(scene);
  const view = {
    renderer, scene, camera, controls, listener, probe, emitter, hit, testSource, tipPulse, tipPulseAt: -Infinity, baseline, beam, sight,
    targetPosition: new THREE.Vector3(), targetRotation: new THREE.Quaternion(),
    headCenter: new THREE.Vector3(), rayOrigin: new THREE.Vector3(), tip: new THREE.Vector3(), mockOrigin: new THREE.Vector3(), mockTip: new THREE.Vector3(), range: null,
    tracking: false, lastObservedPosition: null, lastObservedRotation: new THREE.Quaternion(),
    obstacles,
  };
  applyModelDimensions(view);
  resetView(view); hideGeometry(view);
  let lastFrameTime = null;
  /** Resize the renderer to its CSS container in pixels. @returns {void} */
  function resizeScene() {
    const { width, height } = canvas.parentElement.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false); camera.aspect = width / Math.max(1, height); camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resizeScene); observer.observe(canvas.parentElement);
  const gizmo = createWandGizmo(view, canvas);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const manualEuler = new THREE.Euler(0, 0, 0, 'ZYX');
  const audioDistance = byId('scene-audio-distance');
  /** Smooth the camera-frame pose over elapsed milliseconds and render one frame. */
  function drawScene(frameTime) {
    const elapsed = lastFrameTime === null ? 0 : frameTime - lastFrameTime;
    lastFrameTime = frameTime;
    sight.visible = false;
    if (manualWand) {
      advanceMotionTest(frameTime);
      probe.visible = true;
      probe.position.copy(manualWand);
      manualWandRotation(probe.quaternion, manualEuler);
      lineBetween(baseline, view.headCenter, probe.position);
      if (motionTest && frameTime >= motionTest.nextAudio) {
        motionTest.nextAudio = frameTime + 75;
        const tip = mockTip(byId('mock-range').valueAsNumber, view.mockTip, view.mockOrigin);
        playSpatialSource(tip, .18);
        if (frameTime >= motionTest.nextPulse) {
          motionTest.nextPulse = frameTime + 825;
          emitTipPulse(view, tip, frameTime);
        }
      }
    } else if (view.tracking) {
      const weight = poseWeight(elapsed, view.inertialPose ? 50 : tagSmoothingMs);
      probe.position.lerp(view.targetPosition, weight);
      probe.quaternion.slerp(view.targetRotation, weight);
      lineBetween(baseline, view.headCenter, probe.position);
      if (view.range !== null) {
        probeTip(view, view.range);
        hit.position.copy(view.tip);
        hit.visible = true;
        lineBetween(beam, view.rayOrigin, view.tip);
        lineBetween(sight, view.headCenter, view.tip);
      }
    }
    mockBeam.visible = false;
    obstacles.group.visible = byId('virtual-obstacles').checked;
    const box = obstacles.group.visible ? obstacles.group.children[obstacles.selected] : null;
    const gizmoPosition = box?.position ?? manualWand;
    gizmo.group.visible = Boolean(gizmoPosition);
    if (gizmoPosition) gizmo.group.position.copy(gizmoPosition);
    gizmo.group.scale.setScalar(box ? Math.max(1, .6 * Math.max(...obstacles.definitions[obstacles.selected][1]) / .23) : 1);
    gizmo.translation.visible = Boolean(box) || byId('gizmo-mode').value === 'translate';
    gizmo.rotation.visible = !gizmo.translation.visible;
    mockMarker.visible = Boolean(manualWand || view.tracking) && byId('mock-ray').checked;
    if (mockMarker.visible) {
      mockTip(byId('mock-range').valueAsNumber, view.mockTip, view.mockOrigin);
      mockMarker.position.copy(view.mockTip);
      lineBetween(mockBeam, view.mockOrigin, view.mockTip);
      if (view.range === null) lineBetween(sight, view.headCenter, view.mockTip);
    }
    testSource.visible = Boolean(!motionTest && spatialAudio?.showTestSource && spatialAudio.context.currentTime < spatialAudio.testUntil);
    const testing = spatialAudio && spatialAudio.context.currentTime < spatialAudio.testUntil;
    const source = motionTest ? view.mockTip : testing ? testSource.position : mockMarker.visible ? view.mockTip : hit.visible ? view.tip : null;
    const distanceLabel = source ? `${source.distanceTo(view.headCenter).toFixed(2)} m` : '—';
    if (audioDistance.textContent !== distanceLabel) audioDistance.textContent = distanceLabel;
    const pulseTime = frameTime - view.tipPulseAt;
    tipPulse.visible = pulseTime >= 0 && pulseTime < 900;
    if (tipPulse.visible) {
      tipPulse.quaternion.copy(camera.quaternion);
      for (let index = 0; index < 3; index += 1) {
        const wave = tipPulse.children[index];
        const progress = (pulseTime - index * 105) / 680;
        wave.visible = progress >= 0 && progress < 1;
        if (!wave.visible) continue;
        wave.scale.setScalar(reducedMotion.matches ? .16 + index * .055 : .05 + .36 * progress);
        wave.material.opacity = .86 * (1 - progress);
      }
    }
    controls.update(); renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(drawScene);
  return view;
}

/** Create a 10 cm camera-facing laser-tip sprite with a hot center and a fading red halo. */
function makeLaserTip() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#fff1b5');
  glow.addColorStop(.18, '#ffb85f');
  glow.addColorStop(.34, '#ff2c3e');
  glow.addColorStop(.67, '#ff183d64');
  glow.addColorStop(1, '#ff183d00');
  context.fillStyle = glow;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: texture, transparent: true, depthWrite: false}));
  sprite.scale.setScalar(.10);
  return sprite;
}

/** Return the midpoint between the modeled ears in camera-frame metres. */
function headCenterPosition(target) {
  const {earFore, earHeight, cameraFore, cameraSide, cameraHeight} = modelDimensions;
  return target.set((earFore - cameraFore) / 1000, -cameraSide / 1000, (earHeight - cameraHeight) / 1000);
}

/** Apply the millimetre model settings while retaining the brow camera as the tracking origin. */
function applyModelDimensions(view) {
  const {wandSize, tofFore, tofHeight, earWidth, earFore, earHeight, cameraFore, cameraSide, cameraHeight} = modelDimensions;
  const scale = wandSize / modelDefaults.wandSize;
  view.probe.scale.setScalar(scale);
  view.emitter.position.set((tofFore / 1000 - .015 * scale) / scale, 0, tofHeight / 1000 / scale);
  const {ears, headUnit, lens, center} = view.listener.userData.mounts;
  const x = earFore / 1000, z = earHeight / 1000;
  for (const {side, ear, pad, cap} of ears) {
    ear.position.set(x, side * earWidth / 2000, z);
    pad.position.set(x, ear.position.y + side * .014, z);
    cap.position.set(x, ear.position.y + side * .028, z);
  }
  headUnit.position.set(cameraFore / 1000 - .011, cameraSide / 1000, cameraHeight / 1000);
  lens.position.set(cameraFore / 1000 + .001, cameraSide / 1000, cameraHeight / 1000);
  view.listener.position.set(-cameraFore / 1000, -cameraSide / 1000, -cameraHeight / 1000);
  center.position.set(x, 0, z);
  headCenterPosition(view.headCenter);
}

/** Start a sound pulse at a camera-frame point using animation-clock milliseconds. */
function emitTipPulse(view, point, time) {
  view.tipPulse.position.copy(point);
  view.tipPulseAt = time;
}
/** Add camera-frame translation handles for obstacles and translation or rotation for the virtual wand. */
function createWandGizmo(view, canvas) {
  const group = new THREE.Group();
  const translation = new THREE.Group(), rotation = new THREE.Group();
  group.add(translation, rotation);
  group.visible = false;
  view.scene.add(group);
  const raycaster = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  const rings = [];
  const handles = [
    [new THREE.Vector3(1, 0, 0), '#ff7888'],
    [new THREE.Vector3(0, 1, 0), '#68dac4'],
    [new THREE.Vector3(0, 0, 1), '#64bafa'],
  ].map(([axis, color]) => {
    const arrow = new THREE.ArrowHelper(axis, new THREE.Vector3(), .23, color, .06, .035);
    arrow.line.material.depthTest = arrow.cone.material.depthTest = false;
    arrow.line.renderOrder = arrow.cone.renderOrder = 5;
    const handle = new THREE.Mesh(new THREE.SphereGeometry(.032, 12, 8), new THREE.MeshBasicMaterial({color, depthTest: false}));
    handle.position.copy(axis).multiplyScalar(.23);
    handle.userData.axis = axis;
    handle.renderOrder = 5;
    translation.add(arrow, handle);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.24, .012, 10, 64), new THREE.MeshBasicMaterial({color, depthTest: false}));
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    ring.userData.axis = axis;
    ring.renderOrder = 5;
    rotation.add(ring);
    rings.push(ring);
    return handle;
  });
  let drag = null;
  let boxClick = null;
  /** Cast from a pointer in canvas CSS pixels into the camera frame. */
  function castPointer(event, rect) {
    cursor.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    raycaster.setFromCamera(cursor, view.camera);
  }
  /** Start an axis drag and reserve the pointer from orbit controls. */
  function startDrag(event) {
    if (drag || event.button !== 0) return;
    boxClick = null;
    const rect = canvas.getBoundingClientRect();
    castPointer(event, rect);
    const {obstacles} = view;
    const boxIndex = obstacles.group.visible ? obstacles.selected : null;
    const box = obstacles.group.children[boxIndex];
    const position = box?.position ?? (motionTest ? null : manualWand);
    const rotating = !box && byId('gizmo-mode').value === 'rotate';
    const hit = position && raycaster.intersectObjects(rotating ? rings : handles)[0];
    if (!hit) {
      if (obstacles.group.visible) {
        const obstacle = raycaster.intersectObjects(obstacles.group.children, false)[0];
        if (obstacle) boxClick = {id: event.pointerId, x: event.clientX, y: event.clientY, index: obstacle.object.userData.boxIndex};
      }
      return;
    }
    const axis = hit.object.userData.axis;
    const start = position.clone();
    if (rotating) {
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(axis, start);
      const initial = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
      if (!initial || initial.distanceToSquared(start) < 1e-6) return;
      drag = {id: event.pointerId, axis, start, plane, initial: initial.sub(start).normalize(), orientation: view.probe.quaternion.clone()};
    } else {
      const projected = start.clone().project(view.camera);
      const handleLength = .23 * group.scale.x;
      const end = start.clone().addScaledVector(axis, handleLength).project(view.camera);
      const pixels = new THREE.Vector2((end.x - projected.x) * rect.width / 2, (projected.y - end.y) * rect.height / 2);
      if (pixels.lengthSq() < 16) return;
      drag = {id: event.pointerId, axis, start, pixels, handleLength, x: event.clientX, y: event.clientY, boxIndex: box ? boxIndex : null};
    }
    view.controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  /** Translate in metres or rotate around the selected camera-frame axis in radians. */
  function moveDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const box = view.obstacles.group.children[drag.boxIndex];
    if (drag.boxIndex == null && (!manualWand || motionTest)) return;
    if (drag.plane) {
      castPointer(event, canvas.getBoundingClientRect());
      const point = raycaster.ray.intersectPlane(drag.plane, new THREE.Vector3());
      if (!point || point.distanceToSquared(drag.start) < 1e-6) return;
      const next = point.sub(drag.start).normalize();
      const angle = Math.atan2(drag.axis.dot(new THREE.Vector3().crossVectors(drag.initial, next)), drag.initial.dot(next));
      const orientation = new THREE.Quaternion().setFromAxisAngle(drag.axis, angle).multiply(drag.orientation);
      const angles = new THREE.Euler().setFromQuaternion(orientation, 'ZYX');
      byId('manual-roll').value = degrees(angles.x);
      byId('manual-pitch').value = -degrees(angles.y);
      byId('manual-yaw').value = degrees(angles.z);
      return;
    }
    const delta = cursor.set(event.clientX - drag.x, event.clientY - drag.y);
    const metres = drag.handleLength * delta.dot(drag.pixels) / drag.pixels.lengthSq();
    if (box && view.obstacles.group.visible && view.obstacles.selected === drag.boxIndex) {
      const position = drag.start.clone().addScaledVector(drag.axis, metres).clampScalar(-20, 20);
      moveObstacle(view.obstacles, drag.boxIndex, position);
    } else if (drag.boxIndex == null) manualWand.copy(drag.start).addScaledVector(drag.axis, metres);
  }
  /** Restore orbit controls after a captured pointer ends or is lost. */
  function endDrag(event) {
    if (event.pointerId === boxClick?.id) {
      if (event.type === 'pointerup' && Math.hypot(event.clientX - boxClick.x, event.clientY - boxClick.y) < 5) {
        view.obstacles.select?.(boxClick.index);
      }
      boxClick = null;
    }
    if (event.pointerId !== drag?.id) return;
    if (drag.boxIndex != null) view.obstacles.commitMove?.();
    drag = null;
    view.controls.enabled = true;
  }
  canvas.addEventListener('pointerdown', startDrag, true);
  canvas.addEventListener('pointermove', moveDrag);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  return {group, translation, rotation};
}

/** Build a toggleable set of camera-frame obstacle boxes sized in metres. */
function createVirtualObstacles(scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  let definitions = [
    [[1.65, 0, -.1], [.14, 1.05, .85]],
    [[.95, .9, -.45], [.5, .42, .95]],
    [[1.15, -.9, -.66], [.65, .55, .55]],
  ];
  try {
    const saved = JSON.parse(localStorage.getItem('auris.obstacles'));
    if (Array.isArray(saved) && saved.every(box => Array.isArray(box) && box.length === 2 && validObstacle(...box))) definitions = saved;
  } catch { /* Use the built-in boxes if storage is unavailable. */ }
  const obstacles = {group, definitions, boxes: [], selected: null, ray: new THREE.Ray(), hit: new THREE.Vector3()};
  buildObstacleMeshes(obstacles);
  return obstacles;
}

/** Validate a box centre and positive XYZ dimensions in camera-frame metres. */
function validObstacle(center, size) {
  return vector(center) && center.every(value => Math.abs(value) <= 20) &&
    vector(size) && size.every(value => value >= .05 && value <= 10);
}

/** Rebuild rendered boxes and collision bounds after an editor change. Dispose replaced geometry. */
function buildObstacleMeshes(obstacles) {
  const {group, definitions} = obstacles;
  for (const mesh of group.children) {
    for (const part of [mesh, ...mesh.children]) {
      part.geometry.dispose();
      part.material.dispose();
    }
  }
  group.clear();
  obstacles.boxes = definitions.map(([center, size], index) => {
    const geometry = new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color:'#47898a', transparent:true, opacity:.29, depthWrite:false}));
    mesh.userData.boxIndex = index;
    mesh.position.fromArray(center);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({color: index === obstacles.selected ? '#ffaf48' : '#61cbc0'})));
    group.add(mesh);
    return new THREE.Box3().setFromCenterAndSize(mesh.position, new THREE.Vector3().fromArray(size));
  });
}
/** Translate one obstacle in camera-frame metres and update its ray-intersection bounds in place. */
function moveObstacle(obstacles, index, position) {
  const mesh = obstacles.group.children[index];
  obstacles.boxes[index].translate(position.clone().sub(mesh.position));
  mesh.position.copy(position);
  position.toArray(obstacles.definitions[index][0]);
}

/** Bind box selection, metre inputs, and add/remove actions to the 3D scene. */
function configureObstacleEditor() {
  const form = byId('obstacle-form');
  if (!sceneView) {
    for (const input of form.elements) input.disabled = true;
    text('obstacle-status', 'The obstacle editor requires WebGL.');
    return;
  }
  const obstacles = sceneView.obstacles;
  const {definitions} = obstacles;
  const selection = byId('obstacle-box');
  const centreFields = ['obstacle-x', 'obstacle-y', 'obstacle-z'].map(byId);
  const sizeFields = ['obstacle-width', 'obstacle-depth', 'obstacle-height'].map(byId);
  /** Populate the editor fields for the selected zero-based box index. */
  function showFields() {
    const box = definitions[selection.value];
    const values = box?.flat() ?? [];
    byId('obstacle-fields').disabled = !box;
    selection.disabled = !box;
    for (const [index, field] of [...centreFields, ...sizeFields].entries()) field.value = values[index] ?? '';
    text('obstacle-status', '');
  }
  /** Replace the selector options and select the requested zero-based box index. */
  function listBoxes(index) {
    selection.replaceChildren();
    for (let item = 0; item < definitions.length; item += 1) {
      const option = document.createElement('option');
      option.value = String(item);
      option.textContent = `Box ${item + 1}`;
      selection.append(option);
    }
    if (definitions.length) selection.value = String(index);
    showFields();
  }
  /** Apply the current box definitions to collision and drawing and retain them for this origin. */
  function saveBoxes(message) {
    buildObstacleMeshes(obstacles);
    persistBoxes(message);
  }
  /** Save camera-frame box definitions for the current dashboard origin. */
  function persistBoxes(message) {
    try { localStorage.setItem('auris.obstacles', JSON.stringify(definitions)); } catch { /* The scene remains editable. */ }
    text('obstacle-status', message);
  }
  /** Highlight a box by zero-based index and synchronize the editor selection. */
  function selectBox(index) {
    obstacles.selected = definitions[index] ? index : null;
    if (obstacles.selected !== null) selection.value = String(obstacles.selected);
    for (const [item, mesh] of obstacles.group.children.entries()) {
      mesh.children[0].material.color.set(item === obstacles.selected ? '#ffaf48' : '#61cbc0');
    }
    byId('clear-obstacle').hidden = obstacles.selected === null;
    showFields();
  }
  obstacles.select = selectBox;
  obstacles.commitMove = () => {
    showFields();
    persistBoxes('Box moved.');
  };
  selection.addEventListener('change', () => selectBox(Number(selection.value)));
  byId('clear-obstacle').addEventListener('click', () => selectBox(null));
  byId('add-obstacle').addEventListener('click', () => {
    definitions.push([[1, .55, -.45], [.4, .4, .5]]);
    byId('virtual-obstacles').checked = true;
    syncTrackingTools();
    listBoxes(definitions.length - 1);
    saveBoxes('Box added.');
    selectBox(definitions.length - 1);
  });
  byId('remove-obstacle').addEventListener('click', () => {
    const index = Number(selection.value);
    definitions.splice(index, 1);
    selectBox(null);
    listBoxes(Math.min(index, definitions.length - 1));
    saveBoxes('Box removed.');
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!definitions.length) return;
    const center = centreFields.map(input => input.valueAsNumber);
    const size = sizeFields.map(input => input.valueAsNumber);
    if (!validObstacle(center, size)) return;
    definitions[selection.value] = [center, size];
    saveBoxes('Box updated.');
  });
  listBoxes(0);
}
/** Create a ray with optional style controls. Dash lengths are expressed in metres. */
function makeLine(color, scene, configurable = false) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage));
  if (configurable) geometry.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(2), 1).setUsage(THREE.DynamicDrawUsage));
  const material = configurable ? new THREE.LineDashedMaterial({color, dashSize: 1, gapSize: 0, transparent: true, depthWrite: false})
    : new THREE.LineBasicMaterial({color});
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false; scene.add(line); return line;
}
/** Set a line's endpoints in the head frame. @param {THREE.Line} line Target line. @param {THREE.Vector3} a Start in metres. @param {THREE.Vector3} b End in metres. @returns {void} */
function lineBetween(line, a, b) {
  const positions = line.geometry.getAttribute('position');
  positions.setXYZ(0, a.x, a.y, a.z);
  positions.setXYZ(1, b.x, b.y, b.z);
  positions.needsUpdate = true; line.visible = true;
  const distances = line.geometry.getAttribute('lineDistance');
  if (distances) {
    distances.setX(1, a.distanceTo(b));
    distances.needsUpdate = true;
  }
}

/** Load and apply per-line colors, opacity percentages, and dash styles for this dashboard address. */
function configureLineAppearance() {
  const defaults = [
    ['beam', 'ToF ray', tofRayColor, 100, 'solid', '#ff7888'],
    ['sight', 'Head to tip', previewSoundColor, 28, 'dashed', '#68dac4'],
    ['baseline', 'Head to wand', wandColor, 28, 'dashed', '#c19aff'],
  ];
  const patterns = {solid: [1, 0], dashed: [.065, .04], dotted: [.012, .025]};
  const storageKey = 'auris.lineAppearance';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch { /* Apply defaults. */ }
  const form = byId('line-appearance');
  const controls = defaults.map(([key, name, color, opacity, style, oldColor]) => {
    const group = document.createElement('fieldset');
    group.innerHTML = '<legend></legend><label>Color <input type="color"></label>' +
      '<label>Opacity <input type="range" min="0" max="100" step="1"><output></output></label>' +
      '<label>Style <select><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></label>';
    group.querySelector('legend').textContent = name;
    const [picker, slider, select] = group.querySelectorAll('input, select');
    const output = group.querySelector('output');
    const values = saved[key] ?? {};
    const previousDefault = saved.palette !== 2 && values.color === oldColor;
    picker.value = !previousDefault && /^#[0-9a-f]{6}$/i.test(values.color) ? values.color : color;
    slider.value = Number.isFinite(values.opacity) ? Math.max(0, Math.min(100, values.opacity)) : opacity;
    select.value = Object.hasOwn(patterns, values.style) ? values.style : style;
    form.append(group);
    return {key, picker, slider, select, output, color, opacity, style};
  });

  /** Apply form values to the WebGL materials and optionally save the browser preference. */
  function applyStyles(persist) {
    const values = {palette: 2};
    for (const {key, picker, slider, select, output} of controls) {
      const opacity = slider.valueAsNumber;
      const style = select.value;
      output.value = `${opacity}%`;
      const material = sceneView?.[key]?.material;
      if (material) {
        material.color.set(picker.value);
        material.opacity = opacity / 100;
        [material.dashSize, material.gapSize] = patterns[style];
      }
      values[key] = {color: picker.value, opacity, style};
    }
    if (persist) {
      try { localStorage.setItem(storageKey, JSON.stringify(values)); } catch { /* Keep the current render. */ }
    }
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', () => applyStyles(true));
  byId('reset-line-appearance').addEventListener('click', () => {
    for (const {picker, slider, select, color, opacity, style} of controls) {
      picker.value = color;
      slider.value = opacity;
      select.value = style;
    }
    applyStyles(true);
  });
  applyStyles(false);
}

/** Bind, validate and save model measurement sliders in millimetres for this dashboard address. */
function configureModelDimensions() {
  const sections = [
    ['Wand · from cube center', [['wandSize', 'Cube edge', 20, 160], ['tofFore', 'ToF forward', -20, 140], ['tofHeight', 'ToF height', -180, 40]]],
    ['Ears · relative to head model', [['earWidth', 'Ear spacing', 100, 230], ['earFore', 'Ear forward', -80, 65], ['earHeight', 'Ear height', -65, 65]]],
    ['Camera + IMU · relative to head model', [['cameraFore', 'Camera forward', 45, 155], ['cameraSide', 'Camera left', -65, 65], ['cameraHeight', 'Camera height', -50, 90]]],
  ];
  const storageKey = 'auris.modelDimensions';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch { /* Apply defaults. */ }
  const form = byId('model-dimensions');
  const controls = [];
  for (const [title, fields] of sections) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    group.append(legend);
    for (const [key, name, min, max] of fields) {
      const label = document.createElement('label');
      const slider = document.createElement('input'), output = document.createElement('output');
      label.textContent = name;
      slider.type = 'range';
      slider.min = min;
      slider.max = max;
      slider.step = 1;
      slider.value = Number.isFinite(saved[key]) ? Math.max(min, Math.min(max, Math.round(saved[key]))) : modelDefaults[key];
      label.append(slider, output);
      group.append(label);
      controls.push({key, slider, output});
    }
    form.append(group);
  }

  /** Apply all dimensions in millimetres and optionally persist the new browser preference. */
  function applyDimensions(persist) {
    for (const {key, slider, output} of controls) {
      modelDimensions[key] = slider.valueAsNumber;
      output.value = `${modelDimensions[key]} mm`;
    }
    if (sceneView) applyModelDimensions(sceneView);
    if (persist) {
      try { localStorage.setItem(storageKey, JSON.stringify(modelDimensions)); } catch { /* Keep the current model. */ }
    }
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', () => applyDimensions(true));
  byId('reset-model-dimensions').addEventListener('click', () => {
    for (const {key, slider} of controls) slider.value = modelDefaults[key];
    applyDimensions(true);
  });
  applyDimensions(false);
}

/** Return the interpolation weight for an elapsed time and filter time constant in milliseconds. */
function poseWeight(elapsed, duration) { return duration === 0 ? 1 : 1 - Math.exp(-Math.max(0, elapsed) / duration); }

/** Restore and save the camera pose time constant in milliseconds for this browser. */
function configureTagSmoothing() {
  const slider = byId('tag-smoothing');
  const storageKey = 'auris.tagSmoothingMs';
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isFinite(saved)) slider.value = Math.max(0, Math.min(500, saved));
  } catch { /* Apply the default value. */ }
  /** Apply the current slider value and optionally store it. */
  function update(persist) {
    tagSmoothingMs = slider.valueAsNumber;
    byId('tag-smoothing-value').value = `${tagSmoothingMs} ms`;
    if (persist) {
      try { localStorage.setItem(storageKey, JSON.stringify(tagSmoothingMs)); } catch { /* Keep the selected value. */ }
    }
  }
  slider.addEventListener('input', () => update(true));
  update(false);
}
/** Compute the ray tip in camera-frame metres from the displayed wand pose and ToF range. */
function probeTip(view, range) {
  const {position, quaternion} = view.probe;
  rayMountPosition(view.rayOrigin, position, quaternion);
  return view.tip.set(range, 0, 0).applyQuaternion(quaternion).add(view.rayOrigin);
}
/** Transform the model's forward-facing emitter offset into camera-frame metres. */
function rayMountPosition(target, cubePosition, rotation) {
  return target.set(modelDimensions.tofFore / 1000, 0, modelDimensions.tofHeight / 1000).applyQuaternion(rotation).add(cubePosition);
}
/** Compute a live ray endpoint from the reported cube pose when the 3D renderer is unavailable. */
function publishedTip(placement) {
  const rotation = placement.orientation ?? cameraWandRotation(placement);
  const origin = rayMountPosition(new THREE.Vector3(), new THREE.Vector3().fromArray(placement.origin_m), rotation);
  return new THREE.Vector3(placement.range_m, 0, 0).applyQuaternion(rotation).add(origin);
}
/** Restore the default orbit camera. @param {object} view Scene bundle. @returns {void} */
function resetView(view) { view.camera.position.set(2.4, -3.4, 1.35); view.controls.target.set(.55, 0, -.28); view.controls.update(); }
/** Hide unavailable probe and hit geometry. @param {object} view Scene bundle. @returns {void} */
function hideGeometry(view) {
  view.tracking = false;
  view.range = null;
  for (const key of ['probe', 'hit', 'baseline', 'beam', 'sight']) view[key].visible = false;
}
/** Color the wand by tracking state and draw a translucent outline at the last pose on loss. */
function colorProbe(view, trackingState, opacity) {
  for (const part of view.probe.children) {
    part.material.color.set(wandColor).multiplyScalar(part.userData.shade ?? 1);
    part.material.opacity = opacity;
    part.material.wireframe = trackingState === 'lost';
    if (part.children.length) part.children[0].material.opacity = opacity * .75;
  }
}
/** Start a soft harmonic tone through an HRTF panner with the listener at the camera origin. */
async function enableSpatialAudio() {
  try {
    if (!spatialAudio) {
      const context = new AudioContext();
      const signal = context.createBufferSource();
      signal.buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = signal.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) {
        const phase = 2 * Math.PI * i / context.sampleRate;
        samples[i] = .65 * Math.sin(330 * phase) + .23 * Math.sin(660 * phase) + .12 * Math.sin(990 * phase);
      }
      signal.loop = true;
      const gain = context.createGain();
      const preview = context.createGain();
      const panner = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse' });
      gain.gain.value = 0;
      preview.gain.value = byId('audio-volume').valueAsNumber / 100;
      signal.connect(gain).connect(panner).connect(preview).connect(context.destination);
      signal.start();
      spatialAudio = { context, gain, panner, preview, testUntil: 0, wandEnabled: false };
    }
    await spatialAudio.context.resume();
    return spatialAudio.context.state === 'running';
  } catch (error) { text('audio-status', error.message); }
  return false;
}
/** Apply the browser headphone preview volume from the 0–100% slider. */
function updatePreviewVolume() {
  const percent = byId('audio-volume').valueAsNumber;
  text('audio-volume-value', `${percent}%`);
  if (spatialAudio) spatialAudio.preview.gain.setTargetAtTime(percent / 100, spatialAudio.context.currentTime, .025);
}
/** Position a source in camera-frame metres and schedule its fade-out in seconds. */
function playSpatialSource(hit, duration) {
  const { context, gain, panner } = spatialAudio;
  const now = context.currentTime;
  if (hit) {
    panner.positionX.setTargetAtTime(-hit.y, now, .03);
    panner.positionY.setTargetAtTime(hit.z, now, .03);
    panner.positionZ.setTargetAtTime(-hit.x, now, .03);
  }
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(hit ? .075 : 0, now, .045);
  if (hit) gain.gain.setTargetAtTime(0, now + duration, .055);
}
/** Toggle automatic sound from the ToF hit while keeping manual tests available. */
async function enableWandAudio() {
  if (!(await enableSpatialAudio())) return;
  spatialAudio.wandEnabled = !spatialAudio.wandEnabled;
  const button = byId('enable-audio');
  button.setAttribute('aria-pressed', String(spatialAudio.wandEnabled));
  button.textContent = spatialAudio.wandEnabled ? 'Wand audio on' : 'Wand audio off';
  if (!spatialAudio.wandEnabled) renderSpatialAudio();
}
/** Play a brief HRTF test at the selected point, independently of the wand and ToF. */
async function testSpatialAudio(event) {
  const label = event.currentTarget.dataset.audioPosition;
  if (motionTest || !(await enableSpatialAudio()) || motionTest) return;
  const point = label === 'tag' ? tagAudioPosition : [0.65, label === 'left' ? 0.75 : -0.75, 0];
  if (!point) return;
  playAudioTest(new THREE.Vector3().fromArray(point), label === 'tag' ? 'Testing at tag center' : `Testing ${label}`);
}
/** Play a 600 ms headphone test at a camera-frame point in metres, with an optional sound marker. */
function playAudioTest(hit, message, showMarker = true) {
  spatialAudio.testUntil = spatialAudio.context.currentTime + .7;
  spatialAudio.showTestSource = showMarker;
  if (sceneView) sceneView.testSource.position.copy(hit);
  playSpatialSource(hit, .6);
  text('audio-status', message);
}
/** Build the manual wand quaternion from its roll, pitch and yaw controls in degrees. */
function manualWandRotation(target, euler = new THREE.Euler(0, 0, 0, 'ZYX')) {
  return target.setFromEuler(euler.set(THREE.MathUtils.degToRad(byId('manual-roll').valueAsNumber),
    -THREE.MathUtils.degToRad(byId('manual-pitch').valueAsNumber), THREE.MathUtils.degToRad(byId('manual-yaw').valueAsNumber)));
}
/** Compute a simulated tip and emitter origin in camera-frame metres, clipping on virtual surfaces. */
function mockTip(distance, target, origin = new THREE.Vector3()) {
  let rotation;
  if (manualWand) {
    rotation = manualWandRotation(new THREE.Quaternion());
    rayMountPosition(origin, manualWand, rotation);
  } else if (sceneView?.tracking) {
    rotation = sceneView.probe.quaternion;
    rayMountPosition(origin, sceneView.probe.position, rotation);
  } else {
    rotation = mockPose.orientation ?? cameraWandRotation(mockPose);
    rayMountPosition(origin, new THREE.Vector3().fromArray(mockPose.origin_m), rotation);
  }
  target.set(1, 0, 0).applyQuaternion(rotation);
  if (sceneView?.obstacles && byId('virtual-obstacles').checked) {
    distance = obstacleRange(sceneView.obstacles, origin, target, distance);
  }
  distance = floorRange(origin, target, distance);
  return target.multiplyScalar(distance).add(origin);
}
/** Limit a downward camera-frame ray to the visible floor, in metres. */
function floorRange(origin, direction, distance) {
  if (direction.z >= -1e-9 || origin.z < sceneFloorZ) return distance;
  const hit = (sceneFloorZ - origin.z) / direction.z;
  if (hit >= distance || Math.abs(origin.x + direction.x * hit) > sceneFloorHalfSize ||
      Math.abs(origin.y + direction.y * hit) > sceneFloorHalfSize) return distance;
  return hit;
}
/** Limit a camera-frame ray to the nearest virtual obstacle, in metres. */
function obstacleRange({boxes, ray, hit}, origin, direction, distance) {
  ray.set(origin, direction);
  for (const box of boxes) {
    if (ray.intersectBox(box, hit)) distance = Math.min(distance, origin.distanceTo(hit));
  }
  return distance;
}
/** Update the mock range readout in metres and gate the audio test on a wand pose. */
function updateMockControls() {
  const enabled = byId('mock-ray').checked;
  const range = byId('mock-range');
  range.disabled = !enabled;
  byId('test-mock-tip').disabled = !enabled || !(manualWand || mockPose) || Boolean(motionTest);
  byId('tool-fire').disabled = Boolean(motionTest) || (byId('test-mock-tip').disabled && (!liveTipPose || Boolean(manualWand)));
  text('mock-range-value', `${range.valueAsNumber.toFixed(2)} m`);
  text('mock-ray-status', enabled && !manualWand ? !mockPose ? 'Waiting for wand pose.' : mockPose.predicted ? 'Predicted wand pose' : '' : '');
  syncTrackingTools();
}
/** Play a headphone test and show a magenta wave at the displayed mock or live ToF tip. */
async function fireTip(mockOnly = false) {
  const control = byId(mockOnly ? 'test-mock-tip' : 'tool-fire');
  if (control.disabled || !(await enableSpatialAudio()) || control.disabled) return;
  const useMock = !byId('test-mock-tip').disabled;
  const tip = useMock ? mockTip(byId('mock-range').valueAsNumber, new THREE.Vector3())
    : sceneView?.tracking && sceneView.range !== null ? probeTip(sceneView, sceneView.range)
    : publishedTip(liveTipPose);
  if (sceneView) emitTipPulse(sceneView, tip, performance.now());
  playAudioTest(tip, useMock ? 'Testing mock tip' : 'Testing live ToF tip', false);
}
/** Switch the scene between tracked and virtual wand poses, preserving the live sensor feed. */
function toggleManualWand() {
  const override = byId('manual-wand');
  if (override.checked && sceneView) {
    manualWand = sceneView.tracking ? sceneView.probe.position.clone() : new THREE.Vector3(.65, 0, -.2);
    byId('mock-ray').checked = true;
    hideGeometry(sceneView);
    colorProbe(sceneView, 'predicted', 1);
    status('scene-message', 'Virtual wand · pose override', 'warn');
  } else {
    override.checked = false;
    if (motionTest) stopMotionTest('Motion test stopped.');
    if (sceneView && manualWand) hideGeometry(sceneView);
    manualWand = null;
  }
  for (const id of ['manual-yaw', 'manual-pitch', 'manual-roll', 'gizmo-mode', 'test-pattern', 'run-pattern']) byId(id).disabled = !manualWand;
  text('manual-status', sceneView ? '' : 'The pose override requires WebGL.');
  updateMockControls();
}

/** Return a camera-frame position in metres and yaw in degrees at normalized test progress 0–1. */
function motionPose(pattern, progress) {
  const phase = progress * 2 * Math.PI;
  if (pattern === 'orbit') return { x: .8 * Math.cos(phase), y: .8 * Math.sin(phase), z: -.15, yaw: degrees(Math.atan2(Math.sin(phase), Math.cos(phase))) };
  if (pattern === 'vertical') return { x: .7, y: 0, z: .65 * Math.sin(phase), yaw: 0 };
  return { x: .7, y: .8 * Math.sin(phase), z: -.15, yaw: 0 };
}

/** Advance the selected six-second motion pattern using animation-clock milliseconds. */
function advanceMotionTest(frameTime) {
  if (!motionTest) return;
  motionTest.start ??= frameTime;
  const progress = Math.min(1, (frameTime - motionTest.start) / 6000);
  const pose = motionPose(motionTest.pattern, progress);
  manualWand.set(pose.x, pose.y, pose.z);
  byId('manual-yaw').value = pose.yaw;
  byId('manual-pitch').value = 0;
  byId('manual-roll').value = 0;
  if (progress === 1) stopMotionTest('Motion test complete.');
}

/** Stop the moving audio source and return control of the virtual pose to the operator. */
function stopMotionTest(message) {
  motionTest = null;
  playSpatialSource(null, 0);
  byId('run-pattern').textContent = 'Run audio test';
  for (const id of ['manual-yaw', 'manual-pitch', 'manual-roll', 'test-pattern']) byId(id).disabled = !manualWand;
  text('manual-status', message);
  updateMockControls();
}

/** Start or stop a six-second spatial audio test at the moving mock ray tip. */
async function toggleMotionTest() {
  if (motionTest) { stopMotionTest('Motion test stopped.'); return; }
  const button = byId('run-pattern');
  button.disabled = true;
  const ready = await enableSpatialAudio();
  button.disabled = !manualWand;
  if (!ready || !manualWand) return;
  const selector = byId('test-pattern');
  motionTest = {pattern: selector.value, start: null, nextAudio: 0, nextPulse: 0};
  spatialAudio.testUntil = 0;
  byId('mock-ray').checked = true;
  button.textContent = 'Stop audio test';
  for (const id of ['manual-yaw', 'manual-pitch', 'manual-roll', 'test-pattern']) byId(id).disabled = true;
  text('manual-status', `Running ${selector.selectedOptions[0].textContent} · 6 s`);
  updateMockControls();
}
/** Reflect the current scene and test state in the toolbar's toggle buttons. */
function syncTrackingTools() {
  byId('tool-wand').setAttribute('aria-pressed', String(Boolean(manualWand)));
  byId('tool-ray').setAttribute('aria-pressed', String(byId('mock-ray').checked));
  byId('tool-obstacles').setAttribute('aria-pressed', String(byId('virtual-obstacles').checked));
  byId('tool-sweep').setAttribute('aria-pressed', String(motionTest?.pattern === 'sweep'));
  byId('tool-sweep').title = motionTest?.pattern === 'sweep' ? 'Stop left–right sweep' : 'Run left–right sweep';
  byId('tool-imu-pose').setAttribute('aria-pressed', String(imuPoseEnabled));
  byId('tool-imu-pose').title = imuPoseEnabled ? 'Return to automatic tag and IMU tracking' : 'Disable tag input and drive wand position and rotation with the IMUs';
  byId('tool-tag-rotation').setAttribute('aria-pressed', String(tagRotationEnabled && !imuPoseEnabled));
  byId('tool-tag-rotation').disabled = imuPoseEnabled;
  byId('tool-head-imu').setAttribute('aria-pressed', String(imuEnabled.head));
  byId('tool-wand-imu').setAttribute('aria-pressed', String(imuEnabled.pointer));
  byId('tool-zero-imu').disabled = !latestImuAttitudes.head && !latestImuAttitudes.pointer;
}

/** Connect toolbar shortcuts to the same controls and actions used by Spatial audio. */
function configureTrackingTools() {
  byId('tool-wand').addEventListener('click', () => byId('manual-wand').click());
  byId('tool-ray').addEventListener('click', () => byId('mock-ray').click());
  byId('tool-obstacles').addEventListener('click', () => byId('virtual-obstacles').click());
  byId('tool-fire').addEventListener('click', () => fireTip());
  byId('tool-imu-pose').addEventListener('click', () => {
    imuPoseEnabled = !imuPoseEnabled;
    if (imuPoseEnabled && manualWand) byId('manual-wand').click();
    if (imuAnchor) {
      rebaseImuPose();
      imuAnchor.observed = false;
    }
    else resetImuTranslation();
    syncTrackingTools();
  });
  byId('tool-tag-rotation').addEventListener('click', () => {
    tagRotationEnabled = !tagRotationEnabled;
    if (tagRotationEnabled && imuAnchor) imuAnchor.observed = false;
    syncTrackingTools();
  });
  for (const [id, key] of [['tool-head-imu', 'head'], ['tool-wand-imu', 'pointer']]) {
    byId(id).addEventListener('click', () => {
      if (imuAnchor) {
        rebaseImuPose();
      }
      imuEnabled[key] = !imuEnabled[key];
      syncTrackingTools();
    });
  }
  byId('tool-zero-imu').addEventListener('click', zeroImuAttitudes);
  document.addEventListener('keydown', fireTipShortcut);
  byId('virtual-obstacles').addEventListener('change', syncTrackingTools);
  for (const id of ['tool-wand', 'tool-obstacles', 'tool-sweep', 'reset-view']) byId(id).disabled = !sceneView;
  byId('tool-sweep').addEventListener('click', () => {
    if (motionTest?.pattern === 'sweep') return stopMotionTest('Motion test stopped.');
    if (motionTest) stopMotionTest('Motion test stopped.');
    if (!manualWand) byId('manual-wand').click();
    if (byId('run-pattern').disabled) return;
    byId('test-pattern').value = 'sweep';
    toggleMotionTest();
  });
  syncTrackingTools();
}

/** Resize the right toolbar in CSS pixels, showing labels once the width can accommodate them. */
function configureToolbarWidth() {
  const toolbar = byId('tracking-tools');
  const separator = byId('toolbar-resizer');
  const parent = toolbar.parentElement;
  const storageKey = 'auris.toolbarWidth';
  let preferred = 42;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isFinite(saved)) preferred = Math.max(42, Math.min(216, saved));
  } catch { /* Use icon-only mode. */ }
  for (const button of toolbar.querySelectorAll('button')) {
    const name = document.createElement('span');
    name.className = 'tool-name';
    name.textContent = button.id === 'tool-fire' ? 'Trigger' : button.getAttribute('aria-label');
    name.setAttribute('aria-hidden', 'true');
    button.append(name);
  }
  let actual = 42;
  let drag = null;
  /** Apply the preferred width while retaining room for the 3D canvas on smaller screens. */
  function sizeToolbar() {
    const limit = Math.max(42, Math.min(216, parent.clientWidth - 120));
    actual = Math.max(42, Math.min(limit, Math.round(preferred)));
    parent.style.setProperty('--toolbar-width', `${actual}px`);
    toolbar.toggleAttribute('data-expanded', actual >= 100);
    separator.setAttribute('aria-valuemax', String(limit));
    separator.setAttribute('aria-valuenow', String(actual));
  }
  /** Store the selected width without making the viewport-dependent clamp permanent. */
  function saveWidth() {
    try { localStorage.setItem(storageKey, JSON.stringify(preferred)); } catch { /* Keep the current width. */ }
  }
  separator.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    drag = {id: event.pointerId, x: event.clientX, width: actual};
    separator.setPointerCapture(event.pointerId);
    separator.setAttribute('data-dragging', '');
  });
  separator.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    preferred = Math.max(42, Math.min(216, drag.width + drag.x - event.clientX));
    sizeToolbar();
  });
  separator.addEventListener('lostpointercapture', () => {
    drag = null;
    separator.removeAttribute('data-dragging');
    saveWidth();
  });
  separator.addEventListener('keydown', event => {
    const next = {ArrowLeft: actual + 16, ArrowRight: actual - 16, Home: 42, End: 216}[event.key];
    if (!Number.isFinite(next)) return;
    event.preventDefault();
    preferred = Math.max(42, Math.min(216, next));
    sizeToolbar(); saveWidth();
  });
  new ResizeObserver(sizeToolbar).observe(parent);
  sizeToolbar();
}

/** Fire the current tip with F while allowing typing and browser shortcuts. */
function fireTipShortcut(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
      event.key.toLowerCase() !== 'f' || event.target?.closest?.('input:not([type=checkbox], [type=radio], [type=range], [type=button]), select, textarea, [contenteditable]:not([contenteditable=false])') ||
      byId('tool-fire').disabled) return;
  event.preventDefault();
  fireTip();
}

/** Convert a valid camera placement to the displayed wand rotation, with local +X along the beam. */
function cameraWandRotation(placement) {
  const m = placement.matrix_tag;
  if (euler(m)) {
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
      -m[2], -m[1], -m[0], 0, -m[5], -m[4], -m[3], 0,
      -m[8], -m[7], -m[6], 0, 0, 0, 0, 1)).normalize();
  }
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3().fromArray(placement.beam).normalize());
}

/** Return whether the scene uses IMU rotation instead of the camera's tag rotation. */
function usesImuRotation() { return imuPoseEnabled || !tagRotationEnabled; }

/** Read a published sensor-frame attitude in degrees as a sensor-to-inertial quaternion. */
function sensorAttitude(sensor) {
  if (!sensor) return null;
  const angles = sensor.euler_deg ?? euler(sensor.matrix_pointer_inertial ?? sensor.matrix_head);
  if (!vector(angles)) return null;
  const rotation = new THREE.Euler(...angles.map(THREE.MathUtils.degToRad), 'ZYX');
  return {rotation: new THREE.Quaternion().setFromEuler(rotation), boot: sensor.boot, device: sensor.device};
}

/** Check whether two attitudes belong to the same serial stream and boot. */
function sameImuStream(first, second) { return first.boot === second.boot && first.device === second.device; }

/** Return the published or zero-relative roll, pitch and yaw for an IMU, in degrees. */
function displayImuAngles(key, sensor) {
  const angles = sensor.euler_deg ?? euler(sensor.matrix_pointer_inertial ?? sensor.matrix_head);
  const zero = imuZero[key];
  if (!zero) return angles;
  const attitude = sensorAttitude(sensor);
  if (!attitude) return angles;
  if (!sameImuStream(zero, attitude)) {
    delete imuZero[key];
    return angles;
  }
  const relative = zero.rotation.clone().invert().multiply(attitude.rotation);
  const {x, y, z} = new THREE.Euler().setFromQuaternion(relative, 'ZYX');
  return [x, y, z].map(value => Math.abs(value) < 1e-8 ? 0 : degrees(value));
}

/** Save the current fresh attitudes as the operator's flat reference for each available IMU. */
function zeroImuAttitudes() {
  if (performance.now() - latestImuAt > 300) return;
  const {head, pointer} = latestImuAttitudes;
  if (head) imuZero.head = head;
  if (pointer) imuZero.pointer = pointer;
  if (!head && !pointer) return;
  if ((usesImuRotation() || mockPose?.inertial) && imuAnchor) {
    rebaseImuPose();
    imuAnchor.rotation.identity();
    imuAnchor.lastRotation.identity();
    imuAnchor.attitudes = {...latestImuAttitudes};
  }
  text('imu-zero-status', head && pointer ? 'Head and wand IMUs zeroed.' : head ? 'Head IMU zeroed. Wand IMU unavailable.' : 'Wand IMU zeroed. Head IMU unavailable.');
}

/** Preserve the current pose as the integration reference when an enabled IMU changes. */
function rebaseImuPose(attitudes = latestImuAttitudes) {
  imuAnchor.rotation.copy(imuAnchor.lastRotation);
  if (imuAnchor.lastOrigin) imuAnchor.origin = imuAnchor.lastOrigin;
  imuAnchor.attitudes = {...latestImuAttitudes};
  resetImuTranslation();
}

/** Find the most recent same-stream IMU attitudes near the camera capture time, in browser milliseconds. */
function imuAttitudesAt(capturedAt, current) {
  const result = {...current};
  for (const [key, kind] of [['head', 'head'], ['pointer', 'wand']]) {
    if (!current[key]) continue;
    const event = signalHistory.events.findLast(item => item[2] === kind && item[1] + signalHistory.offset <= capturedAt &&
      item[1] + signalHistory.offset >= capturedAt - 45 && item[3]?.[4] === current[key].boot && item[3]?.[5] === current[key].device);
    if (event && vector(event[3][3])) {
      result[key] = sensorAttitude({euler_deg: event[3][3], boot: event[3][4], device: event[3][5]});
    }
  }
  return result;
}

/** Re-anchor on a fresh tag frame and propagate pose with the selected IMUs between observations. */
function imuWandPlacement(state, online, rangeFresh) {
  latestImuAttitudes = {
    head: online && state.head?.fresh === true ? sensorAttitude(state.head) : null,
    pointer: online && state.pointer?.imu_fresh === true ? sensorAttitude(state.pointer) : null,
  };
  latestImuAt = performance.now();
  if (!online) { imuAnchor = null; resetImuTranslation(); return null; }
  const camera = state.placement ?? {};
  const observed = !imuPoseEnabled && state.camera?.position_fresh === true && vector(camera.origin_m) &&
    vector(camera.beam) && Math.hypot(...camera.beam) > 1e-6;
  const frame = state.camera?.frame_count;
  const active = {
    head: imuEnabled.head ? latestImuAttitudes.head : null,
    pointer: imuEnabled.pointer ? latestImuAttitudes.pointer : null,
  };
  const selected = Object.keys(active).filter(key => active[key]);
  const wandAvailable = !imuEnabled.pointer || Boolean(active.pointer);
  const newObservation = observed && (!imuAnchor || frame !== imuAnchor.frame || !imuAnchor.observed);
  if (newObservation) {
    const rotation = tagRotationEnabled ? cameraWandRotation(camera) : imuAnchor?.lastRotation.clone() ?? new THREE.Quaternion();
    const age = Number.isFinite(state.camera?.age_s) ? Math.max(0, Math.min(.25, state.camera.age_s)) : 0;
    const capturedAt = latestImuAt - age * 1000;
    const reference = tagRotationEnabled ? imuAttitudesAt(capturedAt, active) : {...active};
    imuAnchor = {attitudes: reference, origin: camera.origin_m, lastOrigin: camera.origin_m, rotation, lastRotation: rotation.clone(), frame, observed: true};
    resetImuTranslation(capturedAt);
    for (const event of signalHistory.events) integrateImuTranslation(event);
    if (tagRotationEnabled) return {...camera, tagObserved: true};
  }
  if (!imuAnchor && imuPoseEnabled && active.pointer) {
    const origin = [.65, 0, -.2];
    const angles = displayImuAngles('pointer', state.pointer);
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles.map(THREE.MathUtils.degToRad), 'ZYX'));
    imuAnchor = {attitudes: {...active}, origin, lastOrigin: origin, rotation, lastRotation: rotation.clone(), observed: false, localStart: true};
    resetImuTranslation(latestImuAt);
  }
  if (!imuAnchor) return null;
  imuAnchor.observed = observed;
  if (!imuPoseEnabled && observed && tagRotationEnabled && (!selected.length || !wandAvailable)) return {...camera, tagObserved: true};
  if (!observed && (!selected.length || !wandAvailable)) return null;
  if (selected.some(key => !imuAnchor.attitudes[key] || !sameImuStream(active[key], imuAnchor.attitudes[key])) ||
      Object.keys(active).some(key => !active[key] && imuAnchor.attitudes[key])) {
    rebaseImuPose(active);
  }
  const orientation = imuAnchor.rotation.clone();
  if (active.head) orientation.premultiply(active.head.rotation.clone().invert().multiply(imuAnchor.attitudes.head.rotation));
  if (active.pointer) orientation.multiply(imuAnchor.attitudes.pointer.rotation.clone().invert()).multiply(active.pointer.rotation);
  orientation.normalize();
  imuAnchor.lastRotation.copy(orientation);
  const position = inertialWandOrigin(imuAnchor, active, imuTranslation.streams).toArray();
  imuAnchor.lastOrigin = position;
  const poseSource = imuPoseEnabled ? imuAnchor.localStart ? 'IMU only · local start' : 'IMU only' : !observed ? 'IMU fallback · tag occluded'
    : tagRotationEnabled ? 'IMU between tag frames' : selected.length ? 'Tag position · IMU rotation' : 'Tag position · rotation held';
  return {origin_m: position, beam: new THREE.Vector3(1, 0, 0).applyQuaternion(orientation).toArray(), orientation,
    inertial: true, poseSource, usable: rangeFresh, range_m: state.pointer?.range_m, sounding: state.pointer?.button === true};
}

/** Identify the wand pose and range sources displayed in the scene and the separate IMU feed. */
function renderWandSources(state, placement, online, poseValid, lastKnown, liveRange) {
  const poseLabel = state.placement?.matrix_tag ? 'AprilTag' : 'Pi tracking';
  text('wand-pose-source', manualWand ? 'Simulated · virtual wand' : poseValid
    ? placement.poseSource ?? `${poseLabel} · live` : lastKnown ? 'Last tracked pose · IMU unavailable' : imuPoseEnabled ? 'Waiting for wand IMU' : 'Tag anchor required');
  const mockRange = byId('mock-ray').checked && (manualWand || poseValid);
  text('wand-range-source', mockRange ? liveRange ? 'Mock ray + live ToF' : 'Mock ray' : liveRange ? 'Live ToF' : '—');
  text('wand-imu-source', online && state.pointer?.imu_fresh === true ? 'Live telemetry' : state.pointer?.source ? 'Stale telemetry' : 'Unavailable');
}
/** Play armed wand audio while a fresh hit is present and give manual tests priority. */
function renderSpatialAudio(hit = null) {
  if (!spatialAudio || motionTest || spatialAudio.context.currentTime < spatialAudio.testUntil) return;
  const source = spatialAudio.wandEnabled ? hit : null;
  playSpatialSource(source, .25);
  text('audio-status', source ? 'Trigger active' : spatialAudio.wandEnabled ? 'Wand audio enabled' : '');
}
/** Render validated head-relative placement, never inventing an origin. @param {object} state API snapshot. @param {boolean} online API availability. @returns {void} */
function renderGeometry(state, online) {
  const cameraPlacement = state.placement ?? {}, pointer = state.pointer ?? {};
  const rangeFresh = online && pointer.tof_fresh === true && Number.isFinite(pointer.range_m) && pointer.range_m >= 0 && (!Number.isFinite(pointer.range_age_ms) || pointer.range_age_ms <= 250);
  text('scene-tof-distance', rangeFresh ? `${Math.round(pointer.range_m * 1000)} mm` : '—');
  const p = imuWandPlacement(state, online, rangeFresh) ?? {};
  text('ray-distance', rangeFresh ? `${(pointer.range_m * 100).toFixed(1)} cm` : 'Unavailable / stale');
  text('probe-position', 'Unavailable'); text('hit-distance', 'Unavailable');
  const tagMode = state.camera?.dictionary_name === 'DICT_APRILTAG_36h11' &&
    state.camera?.target_marker_ids?.length === 1;
  byId('tag-pose').hidden = !tagMode;
  byId('wand-status').hidden = !tagMode;
  if (tagMode) {
    const attitude = euler(cameraPlacement.matrix_tag);
    const distance = state.camera.tag_distance_m;
    text('tag-pose', online && attitude && Number.isFinite(distance)
      ? `Camera to tag ${distance.toFixed(3)} m · tag roll/pitch/yaw ${xyz(attitude, '°')} · ${state.camera.calibration}`
      : 'Waiting for tag 11');
    const trigger = online && pointer.sample_age_s <= .25 ? (pointer.button ? 'held' : 'released') : 'unknown';
    const wandPort = pointer.device ? ` · Wand USB ${pointer.device} at ${pointer.baud} baud` : '';
    text('wand-status', `Trigger ${trigger} · ToF status ${pointer.range_status ?? '—'}${wandPort} · ${state.camera.error ?? 'Camera origin is the listener'}`);
  }
  const poseValid = online && vector(p.origin_m) && vector(p.beam) && Math.hypot(...p.beam) > 1e-6;
  mockPose = poseValid ? p : null;
  const predicted = poseValid && p.predicted === true;
  tagAudioPosition = tagMode && online && state.camera.position_fresh && vector(cameraPlacement.origin_m) ? cameraPlacement.origin_m : null;
  document.querySelector('[data-audio-position="tag"]').disabled = !tagAudioPosition;
  const lastKnown = !poseValid && online && Boolean(sceneView?.lastObservedPosition);
  const valid = poseValid && !predicted && p.usable === true && Number.isFinite(p.range_m) && p.range_m >= 0;
  liveTipPose = valid ? p : null;
  updateMockControls();
  renderWandSources(state, p, online, poseValid, lastKnown, valid && !manualWand);
  if (manualWand) {
    status('scene-message', 'Virtual wand · pose override', 'warn');
    renderSpatialAudio();
    return;
  }
  if (!poseValid && sceneView) {
    hideGeometry(sceneView);
    if (lastKnown) {
      sceneView.probe.position.copy(sceneView.lastObservedPosition);
      sceneView.probe.quaternion.copy(sceneView.lastObservedRotation);
      sceneView.probe.visible = true;
      colorProbe(sceneView, 'lost', .56);
    }
  }
  if (poseValid) {
    text('probe-position', xyz(p.origin_m, 'm · X/Y/Z'));
    if (sceneView) {
      const view = sceneView;
      const opacity = p.inertial && !state.camera?.position_fresh ? .78 : 1;
      colorProbe(view, predicted ? 'predicted' : 'observed', opacity);
      view.inertialPose = p.inertial === true;
      view.targetPosition.fromArray(p.origin_m);
      view.targetRotation.copy(p.orientation ?? cameraWandRotation(p));
      if (!view.tracking) {
        view.probe.position.copy(view.targetPosition);
        view.probe.quaternion.copy(view.targetRotation);
      }
      view.tracking = true;
      if (p.tagObserved) {
        view.lastObservedPosition ??= new THREE.Vector3();
        view.lastObservedPosition.copy(view.targetPosition);
        view.lastObservedRotation.copy(view.targetRotation);
      }
      view.probe.visible = true;
    }
  }
  const sceneStatus = !sceneView ? '3D unavailable' : !online ? 'Pi disconnected' : imuPoseEnabled
    ? poseValid ? 'IMU only · estimated pose' : 'IMU only · waiting for wand data' : p.inertial && !state.camera?.position_fresh
    ? 'Tag occluded · IMU pose estimate' : lastKnown ? 'Tag lost · IMU unavailable' : poseValid
      ? valid ? 'Tracking · ToF live' : 'Tracking · ToF unavailable' : 'Show the tag to anchor the wand';
  status('scene-message', sceneStatus, !online || lastKnown ? 'bad' : p.inertial && (imuPoseEnabled || !state.camera?.position_fresh) ? 'warn' : poseValid ? 'good' : 'off');
  if (!valid) {
    if (sceneView) {
      sceneView.range = null;
      for (const key of ['hit', 'beam', 'sight']) sceneView[key].visible = false;
    }
    renderSpatialAudio();
    return;
  }
  if (sceneView) sceneView.range = p.range_m;
  const hit = sceneView ? probeTip(sceneView, p.range_m) : publishedTip(p);
  renderSpatialAudio(p.sounding === true ? hit : null);
  text('ray-distance', `${(p.range_m * 100).toFixed(1)} cm`);
  text('probe-position', xyz(p.origin_m, 'm · X/Y/Z'));
  const headCenter = sceneView?.headCenter ?? headCenterPosition(new THREE.Vector3());
  text('hit-distance', `${(hit.distanceTo(headCenter) * 100).toFixed(1)} cm`);
}
/** Render camera health using progression of the frame counter. @param {object} camera Camera telemetry. @param {boolean} online API availability. @returns {boolean} Whether camera frames are fresh. */
function renderCamera(camera, online) {
  const now = performance.now();
  if (Number.isFinite(camera.frame_count) && camera.frame_count > 0 && camera.frame_count !== lastFrame) { lastFrame = camera.frame_count; lastFrameAt = now; }
  const fresh = online && lastFrameAt > 0 && now - lastFrameAt < 1500;
  const image = byId('camera-feed');
  if (fresh && !image.getAttribute('src') && !cameraFailed) image.src = '/camera';
  image.hidden = !fresh || cameraFailed;
  byId('camera-message').hidden = fresh && !cameraFailed;
  text('camera-message', cameraFailed ? 'Camera stream unavailable · refresh to retry' : 'Waiting for fresh camera frames');
  status('camera-status', fresh && !cameraFailed ? 'Live' : 'Unavailable / stale', fresh && !cameraFailed ? 'good' : 'off');
  text('camera-detail', `Frames: ${camera.frame_count ?? '—'} · accepted poses: ${camera.detection_count ?? '—'} · read failures: ${camera.read_failures ?? '—'}`);
  return fresh;
}
/** Record one dashboard sample and redraw the rolling timeline in browser-clock milliseconds. */
function renderTimeline(state, online, rtt) {
  const now = performance.now();
  const camera = state.camera ?? {};
  const pointer = state.pointer ?? {};
  const observed = online && camera.position_fresh === true;
  const previous = timeline.at(-1);
  const sample = {
    time: now,
    pose: !online ? 'offline' : observed ? 'observed' : state.placement?.predicted ? 'predicted' : 'lost',
    frame: online && Number.isFinite(camera.frame_count) ? camera.frame_count : null,
    tag: observed && Number.isFinite(camera.tag_distance_m) ? camera.tag_distance_m : null,
    range: online && pointer.tof_fresh === true && Number.isFinite(pointer.range_m) ? pointer.range_m : null,
    rtt: online && Number.isFinite(rtt) ? rtt : null,
  };
  sample.frameArrived = sample.frame !== null && sample.frame > (previous?.frame ?? sample.frame);
  timeline.push(sample);
  while (timeline.length > 1 && timeline[1].time < now - timelineWindowMs) timeline.shift();
  text('timeline-distance', [
    sample.tag === null ? '' : `Tag ${sample.tag.toFixed(2)} m`,
    sample.range === null ? '' : `ToF ${sample.range.toFixed(2)} m`,
  ].filter(Boolean).join(' · '));
  drawTimeline(now);
  drawLatency(now);
  drawSignalTimeline(now);
}

/** Fetch each retained Pi event once, translating Pi monotonic milliseconds to the browser clock. */
async function pollSignalHistory() {
  const started = performance.now();
  try {
    const params = new URLSearchParams({after: signalHistory.cursor, generation: signalHistory.generation});
    const response = await fetch(`/signal-history?${params}`, {cache: 'no-store', signal: AbortSignal.timeout(2000)});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (!Number.isFinite(payload.now_ms) || !Number.isSafeInteger(payload.cursor) || !Array.isArray(payload.events)) throw new Error('Invalid event history');
    const received = performance.now();
    const offset = (started + received) / 2 - payload.now_ms;
    if (payload.generation !== signalHistory.generation) {
      if (signalHistory.generation && imuAnchor) rebaseImuPose();
      signalHistory.events = [];
      signalHistory.offset = null;
      signalHistory.baselines = {};
    }
    signalHistory.generation = payload.generation;
    signalHistory.cursor = payload.cursor;
    signalHistory.offset = signalHistory.offset === null ? offset : signalHistory.offset + .15 * (offset - signalHistory.offset);
    for (const event of payload.events) {
      event[4] = estimateLinearAcceleration(event);
      integrateImuTranslation(event);
      signalHistory.events.push(event);
    }
    signalHistory.events = signalHistory.events.filter(event => event[1] >= payload.now_ms - timelineWindowMs);
    text('signal-status', 'Candles show XYZ totals and extremes per slice · mm is an estimate');
    drawSignalTimeline(received);
  } catch {
    text('signal-status', 'Pi event history unavailable');
  } finally {
    setTimeout(pollSignalHistory, imuAnchor ? 75 : 230);
  }
}

/** Rotate raw acceleration in g into the IMU's startup frame and estimate gravity-free acceleration in m/s². */
function estimateLinearAcceleration(event) {
  const [, time, kind, data] = event;
  if ((kind !== 'head' && kind !== 'wand') || !vector(data?.[2]) || !vector(data?.[3])) return null;
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...data[3].map(THREE.MathUtils.degToRad), 'ZYX'));
  const rotated = new THREE.Vector3().fromArray(data[2]).applyQuaternion(rotation).multiplyScalar(9.80665);
  const previous = signalHistory.baselines[kind];
  const source = `${data[4]}:${data[5]}`;
  if (!previous || time - previous.time > 250 || previous.source !== source) {
    signalHistory.baselines[kind] = {time, source, gravity: rotated};
    return [0, 0, 0];
  }
  const weight = 1 - Math.exp(-Math.max(0, time - previous.time) / 650);
  const delta = rotated.clone().sub(previous.gravity);
  previous.gravity.addScaledVector(delta, weight);
  previous.time = time;
  return delta.toArray();
}

/** Clear accumulated movement and accept only events newer than the reference, in browser milliseconds. */
function resetImuTranslation(reference = performance.now()) {
  imuTranslation.started = imuAnchor ? reference : Infinity;
  imuTranslation.streams = {};
}

/** Integrate fresh gravity-subtracted acceleration in the sensor startup frame into bounded metres. */
function integrateImuTranslation(event) {
  const [, time, kind, payload, values] = event;
  if (!imuAnchor || !vector(values) || time + signalHistory.offset < imuTranslation.started) return;
  const key = kind === 'wand' ? 'pointer' : kind;
  if (!imuEnabled[key]) return;
  const source = `${payload[4]}:${payload[5]}`;
  let stream = imuTranslation.streams[key];
  if (!stream || stream.source !== source) {
    stream = {source, time, position: new THREE.Vector3(), velocity: new THREE.Vector3(), quietSince: null};
    imuTranslation.streams[key] = stream;
    return;
  }
  const interval = (time - stream.time) / 1000;
  if (interval <= 0) return;
  stream.time = time;
  if (interval > .15) {
    stream.velocity.set(0, 0, 0);
    stream.quietSince = null;
    return;
  }
  const acceleration = new THREE.Vector3().fromArray(values).clampLength(0, 8);
  if (acceleration.length() < .19) {
    stream.quietSince ??= time;
    if (time - stream.quietSince >= 140 || stream.velocity.length() < .012) {
      stream.velocity.set(0, 0, 0);
      return;
    }
    acceleration.set(0, 0, 0);
  } else stream.quietSince = null;
  stream.position.addScaledVector(stream.velocity, interval).addScaledVector(acceleration, .5 * interval * interval);
  stream.velocity.multiplyScalar(Math.exp(-interval / .65)).addScaledVector(acceleration, interval).clampLength(0, .9);
  if (stream.position.lengthSq() > .8 ** 2) {
    stream.position.setLength(.8);
    const outward = stream.velocity.dot(stream.position) / stream.position.lengthSq();
    if (outward > 0) stream.velocity.addScaledVector(stream.position, -outward);
  }
}

/** Map the integrated head and wand translations from their startup frames to camera-frame metres. */
function inertialWandOrigin(anchor, attitudes, streams) {
  const origin = new THREE.Vector3().fromArray(anchor.origin);
  const headReference = anchor.attitudes.head;
  const wandReference = anchor.attitudes.pointer;
  if (attitudes.pointer && wandReference && streams.pointer) {
    origin.add(streams.pointer.position.clone().applyQuaternion(wandReference.rotation.clone().invert()).applyQuaternion(anchor.rotation));
  }
  if (attitudes.head && headReference) {
    if (streams.head) origin.sub(streams.head.position.clone().applyQuaternion(headReference.rotation.clone().invert()));
    origin.applyQuaternion(attitudes.head.rotation.clone().invert().multiply(headReference.rotation));
  }
  return origin;
}

/** Accumulate signed XYZ changes or estimate XYZ displacement in mm within each Pi-clock slice. */
function buildSignalCandles(samples, metric, sliceMs) {
  const candles = new Map();
  for (const [, time, , payload, acceleration] of samples) {
    const values = metric === 2 ? acceleration : payload?.[metric];
    if (!vector(values)) continue;
    const start = Math.floor(time / sliceMs) * sliceMs;
    if (!candles.has(start)) candles.set(start, {close: [0, 0, 0], low: [0, 0, 0], high: [0, 0, 0], velocity: [0, 0, 0], previousTime: time, count: 0});
    const candle = candles.get(start);
    const elapsed = (time - candle.previousTime) / 1000;
    const interval = elapsed > 0 && elapsed <= .25 ? elapsed : 0;
    if (elapsed > .25) candle.velocity.fill(0);
    for (let axis = 0; axis < 3; axis += 1) {
      if (metric === 2) {
        candle.close[axis] += 1000 * (candle.velocity[axis] * interval + values[axis] * interval * interval / 2);
        candle.velocity[axis] += values[axis] * interval;
      } else candle.close[axis] += values[axis];
      candle.low[axis] = Math.min(candle.low[axis], candle.close[axis]);
      candle.high[axis] = Math.max(candle.high[axis], candle.close[axis]);
    }
    candle.previousTime = time;
    candle.count += 1;
  }
  return candles;
}

/** Estimate short-window cube motion in millimetres from recent gravity-subtracted samples. */
function recentImuTravel(kind, now) {
  const events = signalHistory.events.filter(event => event[2] === kind && event[1] + signalHistory.offset >= now - 350 && event[4]);
  if (events.length === 0) return null;
  const shifted = events.map(event => [event[0], event[1] - events[0][1], ...event.slice(2)]);
  const candle = buildSignalCandles(shifted, 2, 1000).get(0);
  return candle?.close ?? null;
}

/** Draw ordered camera and IMU tracks with signed XYZ candles on the common millisecond ruler. */
function drawSignalTimeline(now) {
  drawSignalMotionViews(now);
  const canvas = byId('signal-plot');
  const {clientWidth: width, clientHeight: height} = canvas;
  if (width < 92 || height < 48) return;
  const scale = Math.min(devicePixelRatio, 2);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const windowMs = Number(byId('signal-window').value);
  const sliceMs = Number(byId('signal-slice').value);
  const metric = Number(byId('signal-metric').value);
  const unit = ['g', '°/s', 'mm est.'][metric];
  const left = Math.min(108, width * .34), right = width - 7, top = 18;
  const tracks = signalTracks.filter(track => track.visible);
  const lane = (height - top) / Math.max(1, tracks.length);
  const cutoff = now - windowMs;
  /** Convert browser-clock milliseconds to horizontal CSS pixels. */
  const x = time => left + (right - left) * (time - cutoff) / windowMs;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#101626'; ctx.fillRect(0, 0, width, height);
  ctx.font = '10px monospace';
  const ticks = width < 330 ? 2 : 5;
  for (let index = 0; index <= ticks; index += 1) {
    const px = left + (right - left) * index / ticks;
    ctx.textAlign = index === ticks ? 'right' : 'left';
    ctx.fillStyle = '#aab8d0'; ctx.fillText(Math.round((index / ticks - 1) * windowMs) + ' ms', px, 12);
  }
  ctx.textAlign = 'left';
  const visible = signalHistory.events.filter(event => event[1] + signalHistory.offset >= cutoff - sliceMs && event[1] + signalHistory.offset <= now);
  const lookup = new Map();
  for (const [index, {key}] of tracks.entries()) {
    const y = top + lane * index;
    const center = y + lane / 2;
    ctx.fillStyle = index % 2 ? '#101626' : '#151c30'; ctx.fillRect(0, y, width, lane);
    ctx.fillStyle = '#aab8d0'; ctx.fillText(signalTrackNames[key], 6, y + Math.min(12, lane - 1), left - 8);
    ctx.save(); ctx.beginPath(); ctx.rect(left, y, right - left, lane); ctx.clip();
    for (let tick = 0; tick <= ticks; tick += 1) {
      ctx.fillStyle = tick === ticks ? '#8ebfff' : '#303d62';
      ctx.fillRect(left + (right - left) * tick / ticks, y, 1, lane);
    }
    if (key === 'tag') {
      for (const [sampleIndex, sample] of timeline.entries()) {
        const start = Math.max(cutoff, sample.time);
        const end = Math.min(now, timeline[sampleIndex + 1]?.time ?? now, sample.time + 200);
        if (end <= start) continue;
        ctx.fillStyle = trackingColors[sample.pose];
        ctx.fillRect(x(start), y + lane * .32, Math.max(1, x(end) - x(start)), Math.max(2, lane * .36));
      }
    } else if (key === 'camera') {
      const bins = new Map();
      for (const [, time, kind, accepted] of visible) {
        if (kind !== 'camera') continue;
        const start = Math.floor(time / sliceMs) * sliceMs;
        bins.set(start, (bins.get(start) ?? 0) + 1);
        ctx.fillStyle = accepted ? '#68dac4' : '#7584a7';
        ctx.fillRect(x(time + signalHistory.offset), y + lane * .24, 1, lane * .52);
      }
      lookup.set(key, bins);
    } else if (key === 'tof') {
      ctx.strokeStyle = '#ff7479'; ctx.beginPath();
      let last = -Infinity;
      for (const sample of timeline) {
        if (sample.range === null) { last = -Infinity; continue; }
        const py = y + lane * (.9 - .8 * Math.min(1, sample.range / 4));
        if (sample.time - last > 250) ctx.moveTo(x(sample.time), py);
        else ctx.lineTo(x(sample.time), py);
        last = sample.time;
      }
      ctx.stroke();
    } else {
      const candles = buildSignalCandles(visible.filter(event => event[2] === key), metric, sliceMs);
      lookup.set(key, candles);
      const bound = Math.max(.01, ...[...candles.values()].map(candle => Math.max(...candle.high, ...candle.low.map(Math.abs))));
      const bodyWidth = Math.max(1, Math.min(7, (right - left) * sliceMs / windowMs * .22));
      const amplitude = lane * .42 / bound;
      ctx.fillStyle = '#445378'; ctx.fillRect(left, center, right - left, 1);
      for (const [start, candle] of candles) {
        const px = x(Math.min(now, start + signalHistory.offset + sliceMs / 2));
        for (let axis = 0; axis < 3; axis += 1) {
          const ax = px + (axis - 1) * bodyWidth;
          const high = center - candle.high[axis] * amplitude;
          const low = center - candle.low[axis] * amplitude;
          const close = center - candle.close[axis] * amplitude;
          ctx.fillStyle = signalAxisColors[axis];
          ctx.fillRect(ax, high, 1, Math.max(1, low - high));
          ctx.fillRect(ax - bodyWidth * .4, Math.min(center, close), bodyWidth * .8, Math.max(1, Math.abs(center - close)));
        }
      }
    }
    ctx.restore();
    if (key === 'head' || key === 'wand') {
      ctx.fillStyle = '#aab8d0'; ctx.fillText(unit, 6, y + Math.min(24, lane - 1));
    }
  }
  if (tracks.length === 0) {
    ctx.fillStyle = '#aab8d0'; ctx.fillText('Choose visible tracks from the menu.', 8, 36);
  }
  canvas.signalLayout = {now, left, right, top, lane, tracks, windowMs, sliceMs, unit, lookup};
}

/** Create an orthographic IMU cube and translucent world axes in a fixed, non-scrolling pane. */
function createSignalMotionView(key) {
  const canvas = byId(`signal-${key}-view`);
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1020');
  const camera = new THREE.OrthographicCamera(-.10, .10, .10, -.10, .01, 1);
  camera.position.set(.21, -.25, .19);
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 0, 0);
  const box = new THREE.BoxGeometry(.038, .038, .038);
  const materials = ['#ff898f', '#9c3c4d', '#94ef9f', '#438454', '#a6d7ff', '#244b9b'].map(color => new THREE.MeshBasicMaterial({color}));
  const cube = new THREE.Mesh(box, materials);
  cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({color: '#e4ecff', transparent: true, opacity: .65})));
  for (const [index, color] of signalAxisColors.entries()) {
    const from = new THREE.Vector3().setComponent(index, -.086);
    const to = new THREE.Vector3().setComponent(index, .086);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]),
      new THREE.LineBasicMaterial({color, transparent: true, opacity: .34, depthWrite: false})));
  }
  const origin = new THREE.Mesh(new THREE.SphereGeometry(.003, 8, 6), new THREE.MeshBasicMaterial({color: '#a7b8dc'}));
  scene.add(origin, cube);
  return {canvas, renderer, scene, camera, cube, width: 0, height: 0};
}

/** Update both cube panes from fresh orientation and the short-window motion estimate. */
function drawSignalMotionViews(now) {
  for (const [key, view] of signalMotionViews) {
    const {canvas, renderer, camera, cube, scene} = view;
    const {clientWidth: width, clientHeight: height} = canvas;
    if (!width || !height) continue;
    if (width !== view.width || height !== view.height) {
      renderer.setSize(width, height, false);
      const aspect = width / height;
      camera.right = .095 * Math.max(1, aspect);
      camera.left = -camera.right;
      camera.top = .095 * Math.max(1, 1 / aspect);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      view.width = width;
      view.height = height;
    }
    const sensor = key === 'head' ? 'head' : 'pointer';
    const fresh = latestImuAttitudes[sensor];
    const angles = lastState?.[sensor] ? displayImuAngles(sensor, lastState[sensor]) : null;
    const position = fresh ? recentImuTravel(key, now) : null;
    cube.visible = Boolean(fresh && vector(angles));
    if (cube.visible) {
      cube.rotation.set(...angles.map(THREE.MathUtils.degToRad), 'ZYX');
      cube.position.fromArray(position ?? [0, 0, 0]).multiplyScalar(.001).clampScalar(-.065, .065);
    }
    const motion = byId(`signal-${key}-motion`);
    const label = position ? `${position.map(value => value.toFixed(1)).join(' / ')} mm est.` : fresh ? 'Rotation only' : 'No fresh IMU';
    if (motion.textContent !== label) motion.textContent = motion.title = label;
    renderer.render(scene, camera);
  }
}

/** Bind timeline controls, restore track preferences and expose values for the slice under the pointer. */
function configureSignalTimeline() {
  const storageKey = 'auris.signalTracks';
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) {
      const order = new Map(saved.filter(track => track && Object.hasOwn(signalTrackNames, track.key)).map(track => [track.key, {key: track.key, visible: track.visible === true}]));
      signalTracks = [...order.values(), ...signalTracks.filter(track => !order.has(track.key))];
    }
  } catch { /* Keep the default track order. */ }
  const list = byId('signal-track-list');
  /** Store the current lane order and immediately redraw the timeline. */
  function saveTracks() {
    try { localStorage.setItem(storageKey, JSON.stringify(signalTracks)); } catch { /* Keep the current view. */ }
    drawSignalTimeline(performance.now());
  }
  /** Build visibility and reorder controls for each timeline track. */
  function listTracks() {
    list.replaceChildren();
    for (const [index, track] of signalTracks.entries()) {
      const row = document.createElement('div');
      row.className = 'signal-track-row';
      const label = document.createElement('label'), toggle = document.createElement('input');
      toggle.type = 'checkbox'; toggle.checked = track.visible;
      toggle.addEventListener('change', () => { track.visible = toggle.checked; saveTracks(); });
      label.append(toggle, ` ${signalTrackNames[track.key]}`);
      row.append(label);
      for (const [direction, symbol] of [[-1, '↑'], [1, '↓']]) {
        const target = index + direction;
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = symbol;
        button.title = `Move ${signalTrackNames[track.key]} ${direction === -1 ? 'up' : 'down'}`;
        button.setAttribute('aria-label', button.title);
        button.disabled = target < 0 || target >= signalTracks.length;
        button.addEventListener('click', () => {
          [signalTracks[index], signalTracks[target]] = [signalTracks[target], signalTracks[index]];
          listTracks(); saveTracks();
          list.children[target].querySelector('input').focus();
        });
        row.append(button);
      }
      list.append(row);
    }
  }
  listTracks();
  for (const key of ['head', 'wand']) {
    try { signalMotionViews.set(key, createSignalMotionView(key)); }
    catch { text(`signal-${key}-motion`, '3D unavailable'); }
  }
  for (const id of ['signal-window', 'signal-slice', 'signal-metric']) byId(id).addEventListener('change', () => drawSignalTimeline(performance.now()));
  byId('signal-plot').addEventListener('pointermove', inspectSignalSlice);
  byId('signal-plot').addEventListener('pointerleave', () => text('signal-detail', ''));
}

/** Show signed slice totals, frame counts or tag state for the lane under the pointer. */
function inspectSignalSlice(event) {
  const canvas = event.currentTarget;
  const layout = canvas.signalLayout;
  if (!layout) return;
  const {left, right, top, lane, tracks, now, windowMs, sliceMs, unit, lookup} = layout;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  const track = tracks[Math.floor((y - top) / lane)];
  if (!track || x < left || x > right) { text('signal-detail', ''); return; }
  const time = now - windowMs + windowMs * (x - left) / (right - left);
  const start = Math.floor((time - signalHistory.offset) / sliceMs) * sliceMs;
  const measurement = lookup.get(track.key)?.get(start);
  const sample = timeline.findLast(item => item.time <= time);
  const prefix = `${signalTrackNames[track.key]} · ${sliceMs} ms`;
  const detail = track.key === 'tag' ? sample?.pose : track.key === 'tof'
    ? Number.isFinite(sample?.range) ? `${Math.round(sample.range * 1000)} mm` : null
    : track.key === 'camera' ? `${measurement ?? 0} frames` : measurement
      ? `X ${measurement.close[0].toFixed(2)} · Y ${measurement.close[1].toFixed(2)} · Z ${measurement.close[2].toFixed(2)} ${unit} · ${measurement.count} samples` : null;
  text('signal-detail', `${prefix} · ${detail ?? 'No samples'}`);
}
/** Draw browser HTTP round-trip samples in milliseconds on the tracking timeline's time axis. */
function drawLatency(now) {
  const canvas = byId('latency-plot');
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio, 2);
  const pixelsWide = Math.round(width * scale), pixelsHigh = Math.round(height * scale);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ceiling = Math.max(10, Math.ceil(Math.max(...timeline.map(({rtt}) => rtt ?? 0)) / 10) * 10);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#0a0c0e';
  ctx.fillRect(0, 0, width, height);
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#adb9d7';
  ctx.fillText(`${ceiling} ms`, 5, 12);
  ctx.fillText('0 ms', 5, height - 5);
  ctx.strokeStyle = '#64bafa';
  ctx.beginPath();
  let previous = -Infinity;
  for (const sample of timeline) {
    if (sample.rtt === null) { previous = -Infinity; continue; }
    const x = width * (1 - (now - sample.time) / timelineWindowMs);
    const y = height - 5 - (height - 20) * sample.rtt / ceiling;
    if (sample.time - previous <= 250) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
    previous = sample.time;
  }
  ctx.stroke();
}
/** Plot tracking intervals, camera frame arrivals, and observed distances in metres. */
function drawTimeline(now) {
  const canvas = byId('timeline-plot');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio, 2);
  const pixels = Math.round(width * scale);
  if (canvas.width !== pixels || canvas.height !== Math.round(height * scale)) {
    canvas.width = pixels;
    canvas.height = Math.round(height * scale);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0a0c0e';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#191e31';
  ctx.fillRect(0, 0, width, 16);
  ctx.fillRect(0, 20, width, 14);
  const left = now - timelineWindowMs;
  /** Convert a browser-clock time in milliseconds to horizontal CSS pixels. */
  const x = (time) => ((time - left) / timelineWindowMs) * width;
  for (let index = 0; index < timeline.length; index += 1) {
    const sample = timeline[index];
    const end = Math.min(timeline[index + 1]?.time ?? now, sample.time + 250);
    if (end > left) {
      const start = Math.max(0, x(sample.time));
      ctx.fillStyle = trackingColors[sample.pose];
      ctx.fillRect(start, 3, Math.max(1, x(end) - start), 10);
    }
    if (sample.frameArrived) {
      ctx.fillStyle = '#8b9ebc';
      ctx.fillRect(x(sample.time), 22, 1, 10);
    }
  }
  const distanceTop = 39;
  const distanceBottom = height - 15;
  const maxDistance = Math.max(1, Math.ceil(Math.max(...timeline.flatMap(({tag, range}) => [tag ?? 0, range ?? 0]))));
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#adb9d7';
  ctx.strokeStyle = '#394468';
  ctx.beginPath();
  for (let seconds = 0; seconds <= 15; seconds += 5) {
    const px = Math.min(width - 1, x(left + seconds * 1000));
    ctx.moveTo(px, 0);
    ctx.lineTo(px, distanceBottom);
    ctx.textAlign = seconds === 0 ? 'left' : seconds === 15 ? 'right' : 'center';
    ctx.fillText(seconds === 15 ? 'now' : `−${15 - seconds}s`, px, height - 3);
  }
  ctx.moveTo(0, distanceBottom); ctx.lineTo(width, distanceBottom); ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillText(`${maxDistance} m`, width - 4, distanceTop + 8);
  for (const [key, color] of [['tag', '#64bafa'], ['range', '#c19aff']]) {
    ctx.beginPath();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    let last = null;
    for (const sample of timeline) {
      const distance = sample[key];
      if (distance === null) { last = null; continue; }
      const px = x(sample.time);
      const py = distanceBottom - distance / maxDistance * (distanceBottom - distanceTop);
      if (last !== null && sample.time - last <= 250) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      last = sample.time;
    }
    ctx.stroke();
  }
}
/** Return the magnitude of a three-axis vector in its published units, or null if unavailable. */
function sensorMagnitude(axes) {
  return vector(axes) ? Math.hypot(...axes) : null;
}

/** Plot fresh sensor samples over 15 s using browser-clock milliseconds and separate scales for g, °/s and m. */
function renderSensorTimeline(state, online) {
  const now = performance.now();
  const head = state.head ?? {};
  const wand = state.pointer ?? {};
  const headFresh = online && head.fresh === true;
  const wandFresh = online && wand.imu_fresh === true;
  const rangeFresh = online && wand.tof_fresh === true && Number.isFinite(wand.range_m) && wand.range_m >= 0;
  const sample = { time: now, values: [
    headFresh ? sensorMagnitude(head.accel_g) : null,
    headFresh ? sensorMagnitude(head.gyro_dps) : null,
    wandFresh ? sensorMagnitude(wand.accel_g) : null,
    wandFresh ? sensorMagnitude(wand.gyro_dps) : null,
    rangeFresh ? wand.range_m : null,
  ] };
  sensorTimeline.push(sample);
  while (sensorTimeline[0].time < now - timelineWindowMs) sensorTimeline.shift();
  drawSensorTrends(byId('head-sensor-trends'), now, [['Acceleration', 'g', '#64bafa', 0], ['Angular speed', '°/s', '#64bafa', 1]]);
  drawSensorTrends(byId('wand-sensor-trends'), now, [['Acceleration', 'g', '#c19aff', 2], ['Angular speed', '°/s', '#c19aff', 3], ['ToF range', 'm', '#f0bc69', 4]]);
}

/** Draw one IMU's selected history rows against browser-clock milliseconds. */
function drawSensorTrends(canvas, now, rows) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const density = Math.min(devicePixelRatio, 2);
  const pixelsWide = Math.round(width * density), pixelsHigh = Math.round(height * density);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.fillStyle = '#0a0c0e';
  ctx.fillRect(0, 0, width, height);
  ctx.font = '11px sans-serif';
  const plotLeft = 112;
  const plotWidth = Math.max(1, width - plotLeft - 8);
  const rowHeight = (height - 16) / rows.length;
  for (const [index, [label, unit, color, sampleIndex]] of rows.entries()) {
    const top = index * rowHeight;
    const bottom = top + rowHeight - 4;
    const maxValue = Math.max(1, Math.ceil(Math.max(...sensorTimeline.map(({values}) => values[sampleIndex] ?? 0))));
    ctx.fillStyle = color;
    ctx.fillText(label, 6, top + 14);
    ctx.fillStyle = '#adb9d7';
    ctx.fillText(`0–${maxValue} ${unit}`, 6, top + 29);
    ctx.fillStyle = '#394468';
    ctx.fillRect(plotLeft, bottom, plotWidth, 1);
    ctx.strokeStyle = color;
    ctx.beginPath();
    let previousTime = -Infinity;
    for (const point of sensorTimeline) {
      const value = point.values[sampleIndex];
      if (value === null) { previousTime = -Infinity; continue; }
      const x = plotLeft + plotWidth * (1 - (now - point.time) / timelineWindowMs);
      const y = bottom - (rowHeight - 9) * value / maxValue;
      if (point.time - previousTime <= 250) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      previousTime = point.time;
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#adb9d7';
  ctx.fillText('−15 s', plotLeft, height - 3);
  ctx.fillText('now', width - 28, height - 3);
}

/** Render a complete live or disconnected snapshot. @param {object} state Compute-unit state. @param {boolean} online API availability. @param {number} rtt Round trip milliseconds. @returns {void} */
function render(state, online, rtt = 0) {
  renderImu('head', state.head ?? {}, online); renderImu('pointer', state.pointer ?? {}, online);
  renderTags(state.camera ?? {}, renderCamera(state.camera ?? {}, online)); renderGeometry(state, online);
  renderTimeline(state, online, rtt);
  renderSensorTimeline(state, online);
  text('head-telemetry', `${xyz(state.head?.accel_g, 'g')} · ${xyz(state.head?.gyro_dps, '°/s')}`);
  text('wand-telemetry', `${xyz(state.pointer?.accel_g, 'g')} · ${xyz(state.pointer?.gyro_dps, '°/s')}`);
  const predictionAge = state.placement?.prediction_age_s;
  const tracking = !online ? 'Offline' : state.camera?.position_fresh ? 'Observed pose' : state.placement?.predicted ? 'Predicted pose' : 'Tag pose unavailable';
  text('camera-tracking', `${tracking}${online && state.placement?.predicted && Number.isFinite(predictionAge) ? ` · ${(predictionAge * 1000).toFixed(0)} ms since pose` : ''}`);
  status('connection-label', online ? state.mock ? 'Synthetic demo data' : 'Compute unit connected' : 'Compute unit offline');
  byId('connection').dataset.tone = online ? state.mock ? 'warn' : 'good' : 'bad';
  text('source', state.mock ? 'Synthetic data' : state.pointer?.source ?? state.source ?? 'Pi telemetry');
  if (online) { text('updated', new Date().toLocaleTimeString()); text('rtt', `${rtt.toFixed(1)} ms`); }
  else text('rtt', '—');
}
/** Poll without overlap and bound requests to 2.5 seconds. @returns {Promise<void>} Resolve after rendering; network errors become offline status. */
async function poll() {
  if (polling) return; polling = true;
  const started = performance.now();
  try {
    const response = await fetch('/state', { cache: 'no-store', signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const snapshot = await response.json();
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error('Invalid state snapshot');
    lastState = snapshot; render(lastState, true, performance.now() - started);
    byId('connection-label').removeAttribute('title');
  } catch (error) {
    render(lastState ?? {}, false);
    byId('connection-label').title = error.message;
  }
  finally { polling = false; timer = setTimeout(poll, 50); }
}
/** Read the Pi interface inventory from the current dashboard origin. */
async function readDeviceAddresses() {
  const response = await fetch('/device', { cache: 'no-store', signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error('Address service unavailable');
  const device = await response.json();
  if (!Array.isArray(device.addresses)) throw new Error('Invalid address inventory');
  return device;
}

/** Show the Pi's current interface addresses on demand. */
async function refreshAddresses() {
  try {
    const device = await readDeviceAddresses();
    const addresses = device.addresses.map(({interface: name, address}) =>
      `${name === 'tailscale0' ? 'Tailscale' : name}: ${address}`);
    text('device-addresses', [device.hostname, ...addresses].join(' · '));
  } catch {
    text('device-addresses', 'Address service unavailable');
  }
}

/** Return a canonical IPv4 address or null for a missing or invalid value. */
function connectionAddress(value) {
  if (typeof value !== 'string' || !/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return null;
  const octets = value.split('.').map(Number);
  return octets.every((octet) => octet <= 255) ? octets.join('.') : null;
}

const connectionSelect = byId('profile');
const connectionParams = new URLSearchParams(location.search);
const directEthernetAddress = '192.168.77.2';
const ethernetProxy = location.port === '8781' && ['127.0.0.1', 'localhost'].includes(location.hostname);
let currentLink = connectionParams.get('link');
if (ethernetProxy || location.hostname === directEthernetAddress) currentLink = 'ethernet';

/** Display the current link and HTTP endpoint in the connection controls. */
function showCurrentConnection() {
  connectionSelect.value = currentLink === 'wifi' || currentLink === 'ethernet' ? currentLink : '';
  text('telemetry-link', currentLink === 'wifi' ? 'Same Wi-Fi network' : currentLink === 'ethernet' ? 'Direct Ethernet' : location.host);
  if (connectionSelect.value) {
    const label = currentLink === 'wifi' ? 'Same Wi-Fi network' : 'Direct Ethernet';
    text('connection-help', `${label} · ${location.host}`);
  }
}
showCurrentConnection();

/** Identify the current link from the Pi's IPv4 inventory on an unlabelled dashboard URL. */
async function identifyCurrentConnection() {
  if (connectionSelect.value) return;
  try {
    const { addresses } = await readDeviceAddresses();
    const active = addresses.find((entry) => entry.address === location.hostname)?.interface;
    if (connectionSelect.disabled) return;
    if (active === 'wlan0') currentLink = 'wifi';
    if (active === 'eth0') currentLink = 'ethernet';
    showCurrentConnection();
  } catch { /* Leave the link unspecified when the Pi cannot identify it. */ }
}

/** Open the selected Pi interface so telemetry, camera and linked views share its origin. */
async function switchConnection() {
  const link = connectionSelect.value;
  if (link !== 'wifi' && link !== 'ethernet') return;
  const label = link === 'wifi' ? 'Wi-Fi' : 'Ethernet';
  connectionSelect.disabled = true;
  text('connection-help', `Looking up the Pi’s ${label} address…`);
  try {
    let addresses = [];
    try { ({ addresses } = await readDeviceAddresses()); } catch { /* Use addresses carried from the previous page. */ }
    let wifi = connectionAddress(addresses.find((entry) => entry.interface === 'wlan0')?.address)
      ?? connectionAddress(connectionParams.get('wifi'));
    let ethernet = connectionAddress(addresses.find((entry) => entry.interface === 'eth0')?.address)
      ?? connectionAddress(connectionParams.get('ethernet'));
    if (link === 'wifi' && !wifi) {
      wifi = connectionAddress(window.prompt('Enter the Raspberry Pi’s Wi-Fi IPv4 address')?.trim());
    }
    if (link === 'ethernet' && !ethernet) {
      ethernet = connectionAddress(window.prompt('Enter the Raspberry Pi’s Ethernet IPv4 address', directEthernetAddress)?.trim());
    }
    const address = link === 'wifi' ? wifi : ethernet;
    if (!address) throw new Error(`Select ${label} again and enter the Pi’s ${label} IPv4 address.`);

    const target = new URL(location.href);
    if (ethernetProxy) target.port = '8081';
    target.hostname = address;
    target.searchParams.set('link', link);
    if (wifi) target.searchParams.set('wifi', wifi);
    if (ethernet) target.searchParams.set('ethernet', ethernet);
    text('connection-help', `Opening ${label} at ${target.host}…`);
    location.assign(target.href);
  } catch (error) {
    connectionSelect.value = currentLink === 'wifi' || currentLink === 'ethernet' ? currentLink : '';
    text('connection-help', error.message);
  } finally {
    connectionSelect.disabled = false;
  }
}
/** Retry camera loading and request fresh telemetry and Pi addresses. */
function refresh() {
  clearTimeout(timer); cameraFailed = false; byId('camera-feed').removeAttribute('src');
  poll(); refreshAddresses();
}
/** Mark an unsuccessful camera stream unavailable. @returns {void} */
function cameraError() { cameraFailed = true; byId('camera-feed').hidden = true; byId('camera-message').hidden = false; text('camera-message', 'Camera stream unavailable · refresh to retry'); }
/** Reset the scene from the operator control. @returns {void} */
function reset() { if (sceneView) resetView(sceneView); }
/** Bind section checkboxes and restore the hidden panel IDs saved for this dashboard origin. */
function configureSectionVisibility() {
  const controls = [...document.querySelectorAll('[data-section]')];
  const key = 'auris.hiddenSections';
  let saved = [];
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(value)) {
      saved = value;
    }
  } catch { /* Use the default visibility when storage is unavailable. */ }
  for (const control of controls) {
    const panel = byId(control.dataset.section);
    control.checked = !saved.includes(panel.id);
    panel.hidden = !control.checked;
    control.addEventListener('change', () => {
      panel.hidden = !control.checked;
      const hidden = controls.filter((item) => !item.checked).map((item) => item.dataset.section);
      try { localStorage.setItem(key, JSON.stringify(hidden)); } catch { /* Keep the current page state. */ }
    });
  }
}
/** Bind each panel's title-bar button to its compact state. */
function configureSectionCollapse() {
  for (const button of document.querySelectorAll('.section-collapse')) {
    const panel = button.closest('section');
    const name = panel.getAttribute('aria-label') || panel.querySelector('h2').textContent;
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => {
      const collapsed = panel.toggleAttribute('data-collapsed');
      button.setAttribute('aria-expanded', String(!collapsed));
      button.setAttribute('aria-label', `${collapsed ? 'Expand' : 'Collapse'} ${name}`);
    });
  }
}
try { sceneView = createScene(); } catch { text('scene-message', '3D unavailable: WebGL is not supported'); }
configureLineAppearance();
configureModelDimensions();
configureSectionVisibility();
configureSectionCollapse();
configureObstacleEditor();
configureTrackingTools();
configureToolbarWidth();
configureAccelerationViews();
configureTagSmoothing();
configureSignalTimeline();
pollSignalHistory();
byId('refresh').addEventListener('click', refresh);
connectionSelect.addEventListener('change', switchConnection);
identifyCurrentConnection();
document.querySelector('.settings').addEventListener('toggle', (event) => {
  if (event.currentTarget.open) refreshAddresses();
});
byId('reset-view').addEventListener('click', reset);
byId('camera-feed').addEventListener('error', cameraError);
byId('enable-audio').addEventListener('click', enableWandAudio);
byId('audio-volume').addEventListener('input', updatePreviewVolume);
byId('mock-ray').addEventListener('change', updateMockControls);
byId('mock-range').addEventListener('input', updateMockControls);
byId('test-mock-tip').addEventListener('click', () => fireTip(true));
byId('manual-wand').addEventListener('change', toggleManualWand);
byId('run-pattern').addEventListener('click', toggleMotionTest);
for (const button of document.querySelectorAll('[data-audio-position]')) button.addEventListener('click', testSpatialAudio);
poll();

