import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

/** Look up a sensor page element by ID. */
const element = (id) => document.getElementById(id);
const history = [];
const windowMs = 15000;
const axisColors = ['#ffac80', '#77e8b4', '#b8acff'];
let latest;
let reader;
let usbActive = false;
let usbMessage;
let serialClock;
const gyroOrientation = new THREE.Quaternion();
const gyroStep = new THREE.Quaternion();
const gyroAxis = new THREE.Vector3();

/** Decode one P2 CSV row into sensor-frame vectors in g and °/s and range in metres. */
export function parseP2(line) {
  const fields = line.trim().split(',');
  if (fields.length !== 24 || fields[0] !== 'P2') return null;
  const values = fields.slice(1).map((field) => field.trim() ? Number(field) : NaN);
  if (!values.every(Number.isFinite)) return null;
  const [sequence, timestamp, boot] = values;
  const [distance, status, age, flags] = values.slice(18, 22);
  return {
    sequence, timestamp, boot,
    gyro: flags & 2 ? values.slice(11, 14) : null,
    accel: flags & 2 ? values.slice(14, 17) : null,
    range: flags & 4 && status === 0 && distance > 0 && age >= 0 && age <= 250 ? distance / 1000 : null,
  };
}

/** Check that a reading contains three finite sensor-frame components. */
function isVector(value) {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

/** Record one sample on the browser's monotonic timeline, in milliseconds. */
function record(sample, time, source) {
  if (!latest || latest.source !== source || latest.boot !== sample.boot) {
    gyroOrientation.identity();
  } else if (latest.gyro && sample.gyro) {
    const dt = Number.isFinite(sample.timestamp) && Number.isFinite(latest.timestamp)
      ? (sample.timestamp - latest.timestamp) / 1e6
      : (time - latest.time) / 1000;
    integrateGyro(latest.gyro, sample.gyro, dt);
  }
  latest = { ...sample, time, received: performance.now(), source };
  history.push(latest);
  usbMessage = undefined;
}

/** Integrate consecutive gyro rates in local XYZ degrees per second over a gap in seconds. */
function integrateGyro(previous, current, dt) {
  if (dt <= 0 || dt > .25) return;
  gyroAxis.set(...current).add(new THREE.Vector3(...previous)).multiplyScalar(.5);
  const angle = THREE.MathUtils.degToRad(gyroAxis.length()) * dt;
  if (angle === 0) return;
  gyroStep.setFromAxisAngle(gyroAxis.normalize(), angle);
  gyroOrientation.multiply(gyroStep).normalize();
}

/** Read USB P2 telemetry at 460800 baud while the selected port is open. */
async function connectUsb() {
  let port;
  let opened = false;
  usbActive = true;
  element('usb').disabled = true;
  usbMessage = 'Choose the wand serial port.';
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 460800, bufferSize: 16384 });
    opened = true;
    history.length = 0;
    latest = serialClock = undefined;
    usbMessage = 'USB connected · waiting for P2 packets.';
    const decoder = new TextDecoder();
    reader = port.readable.getReader();
    element('disconnect').disabled = false;
    let pending = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (pending + decoder.decode(value, { stream: true })).split('\n');
      pending = lines.pop().slice(-2048);
      for (const line of lines) {
        const sample = parseP2(line);
        if (!sample) continue;
        const deviceMs = sample.timestamp / 1000;
        if (!serialClock || serialClock.boot !== sample.boot || deviceMs < serialClock.deviceMs) {
          history.length = 0;
          serialClock = { boot: sample.boot, deviceMs, browserMs: performance.now() };
        }
        record(sample, serialClock.browserMs + deviceMs - serialClock.deviceMs, 'USB · 460800 baud');
      }
    }
    usbMessage = 'USB disconnected.';
  } catch (error) {
    usbMessage = error.name === 'NotFoundError' ? 'No USB port selected.' : `USB unavailable · ${error.message}. Close Arduino Serial Monitor before connecting.`;
  } finally {
    reader?.releaseLock();
    reader = undefined;
    if (opened) {
      try { await port.close(); } catch { /* A removed device may already be closed. */ }
    }
    usbActive = false;
    element('usb').disabled = false;
    element('disconnect').disabled = true;
  }
}

/** Cancel the serial read so its owner can release and close the USB port. */
async function disconnectUsb() {
  element('disconnect').disabled = true;
  try { await reader?.cancel(); } catch { /* The serial read handles disconnect errors. */ }
}

/** Poll the existing Pi server for fresh wand data when USB capture is inactive. */
async function pollPi() {
  try {
    if (usbActive) return;
    const response = await fetch('./state', { cache: 'no-store', signal: AbortSignal.timeout(1000) });
    if (!response.ok || usbActive) return;
    const { pointer } = await response.json();
    if (usbActive || !pointer || !(pointer.imu_fresh || pointer.tof_fresh)) return;
    const now = performance.now();
    if (latest?.source !== 'Pi') history.length = 0;
    if (latest?.source === 'Pi' && pointer.sequence !== undefined && pointer.sequence === latest.sequence && pointer.boot === latest.boot) return;
    record({
      sequence: pointer.sequence, boot: pointer.boot, timestamp: pointer.timestamp_us,
      accel: pointer.imu_fresh && isVector(pointer.accel_g) ? pointer.accel_g : null,
      gyro: pointer.imu_fresh && isVector(pointer.gyro_dps) ? pointer.gyro_dps : null,
      range: pointer.tof_fresh && Number.isFinite(pointer.range_m) && pointer.range_m > 0 ? pointer.range_m : null,
    }, now, 'Pi');
  } catch {
    // Local static serving has no Pi endpoint.
  } finally {
    setTimeout(pollPi, location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 300 : 65);
  }
}

/** Format live XYZ components in sensor order. */
function formatVector(value) {
  return value?.map((n, axis) => `${'XYZ'[axis]} ${n.toFixed(2)}`).join('  ·  ') ?? '—';
}

/** Plot the last 15 seconds of a scalar or sensor-frame vector with gaps for stale data. */
function drawPlot(key, now, minimumSpan) {
  const canvas = element(key);
  const context = canvas.getContext('2d');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio, 2);
  if (width < 65 || height < 40) return;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  const left = 44;
  const right = width - 12;
  const bottom = height - 22;
  const top = 10;
  const scalar = key === 'range';
  const colors = scalar ? ['#75ddff'] : axisColors;
  let limit = minimumSpan;
  for (const sample of history) {
    const values = scalar ? [sample.range] : sample[key] ?? [];
    for (const value of values) if (value !== null) limit = Math.max(limit, Math.abs(value) * 1.08);
  }
  const x = (time) => right + (time - now) * (right - left) / windowMs;
  const low = scalar ? 0 : -limit;
  const y = (value) => bottom - (value - low) * (bottom - top) / (limit - low);
  context.font = '12px system-ui';
  context.strokeStyle = '#2c3b53';
  context.fillStyle = '#a4b5cd';
  context.lineWidth = 1;
  for (const value of [low, (low + limit) / 2, limit]) {
    const line = y(value);
    context.fillText(value.toFixed(key === 'gyro' ? 0 : 1), 2, line + 4);
    context.beginPath();
    context.moveTo(left, line);
    context.lineTo(right, line);
    context.stroke();
  }
  for (const seconds of [-15, -10, -5, 0]) {
    const line = x(now + seconds * 1000);
    context.fillText(seconds ? `${seconds}s` : '0s', Math.min(line, right - 12), height - 4);
    context.beginPath();
    context.moveTo(line, top);
    context.lineTo(line, bottom);
    context.stroke();
  }
  context.save();
  context.beginPath();
  context.rect(left, top, right - left, bottom - top);
  context.clip();
  for (const [axis, color] of colors.entries()) {
    let previousTime = -Infinity;
    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = 1.6;
    for (const sample of history) {
      const value = scalar ? sample.range : sample[key]?.[axis];
      if (!Number.isFinite(value)) {
        previousTime = -Infinity;
        continue;
      }
      if (sample.time - previousTime > 250) context.moveTo(x(sample.time), y(value));
      else context.lineTo(x(sample.time), y(value));
      previousTime = sample.time;
    }
    context.stroke();
  }
  context.restore();
}

/** Build an orbitable Z-up cube scene. Throws if WebGL is unavailable. */
function createScene(canvasId, resetId, showBeam) {
  const canvas = element(canvasId);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1424');
  const camera = new THREE.PerspectiveCamera(47, 1, .01, 120);
  camera.up.set(0, 0, 1);
  const distance = showBeam ? 1 : 1.6;
  camera.position.set(1.5 * distance, -1.8 * distance, 1.25 * distance);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0, showBeam ? 0 : .5);
  controls.update();
  controls.saveState();
  element(resetId).addEventListener('click', () => controls.reset());
  const grid = new THREE.GridHelper(showBeam ? 6 : 16, showBeam ? 24 : 16, 0x435572, 0x26364e);
  grid.rotation.x = Math.PI / 2;
  grid.position.z = showBeam ? -.23 : 0;
  scene.add(grid);
  const cube = new THREE.Group();
  scene.add(cube, new THREE.AxesHelper(showBeam ? .48 : 2));
  const width = showBeam ? .25 : .4;
  const geometry = new THREE.BoxGeometry(width, width, width);
  const faces = [0x75ddff, 0x284667, 0x77e8b4, 0x294b4c, 0xb8acff, 0x41416a];
  cube.add(new THREE.Mesh(geometry, faces.map((color) => new THREE.MeshBasicMaterial({ color }))));
  cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: 0xeef4ff })));
  const beam = showBeam
    ? new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(width / 2, 0, 0), 1, 0x75ddff)
    : null;
  if (beam) cube.add(beam);
  return { renderer, scene, camera, controls, cube, beam };
}

/** Draw the anchored gyro cube and metre-scale ray, or translate the acceleration cube by one scene unit per g. */
function renderScene(view, sample) {
  const { renderer, scene, camera, controls, cube, beam } = view;
  const { clientWidth: width, clientHeight: height } = renderer.domElement;
  if (!width || !height) return;
  const dpr = renderer.getPixelRatio();
  if (renderer.domElement.width !== Math.floor(width * dpr) || renderer.domElement.height !== Math.floor(height * dpr)) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  if (beam) {
    cube.visible = Boolean(sample?.gyro || sample?.range);
    cube.quaternion.copy(gyroOrientation);
    beam.visible = Boolean(sample?.range);
    if (beam.visible) {
      const range = sample.range;
      beam.setLength(range, Math.min(range * .3, .09), Math.min(range * .22, .055));
    }
  } else {
    cube.visible = Boolean(sample?.accel);
    if (cube.visible) cube.position.set(...sample.accel);
  }
  controls.update();
  renderer.render(scene, camera);
}

/** Start input polling and redraw live graphs and the scene at up to 30 Hz. */
function start() {
  let view;
  let accelView;
  try { view = createScene('pose', 'reset', true); } catch { element('reset').disabled = true; }
  try { accelView = createScene('accel-pose', 'reset-accel', false); } catch { element('reset-accel').disabled = true; }
  const usb = element('usb');
  usb.disabled = !navigator.serial;
  if (usb.disabled) usb.title = 'Use Chrome or Edge on localhost to connect USB directly.';
  usb.addEventListener('click', connectUsb);
  element('disconnect').addEventListener('click', disconnectUsb);
  pollPi();
  setInterval(() => {
    const now = performance.now();
    while (history.length && history[0].time < now - windowMs - 250) history.shift();
    const sample = latest && now - latest.received <= 500 ? latest : null;
    const status = usbMessage ?? (sample ? `Live · ${sample.source}` : latest ? `Signal lost · ${latest.source}` : 'Waiting for Pi telemetry or a USB connection.');
    if (element('connection').textContent !== status) element('connection').textContent = status;
    element('accel-now').textContent = formatVector(sample?.accel);
    element('gyro-now').textContent = formatVector(sample?.gyro);
    element('range-now').textContent = Number.isFinite(sample?.range) ? `${sample.range.toFixed(3)} m` : '—';
    element('pose-status').textContent = !view ? '3D requires WebGL.' : !sample ? 'Waiting for fresh wand data.' : `${sample.gyro ? 'Gyro live' : 'Gyro unavailable'} · ${sample.range ? sample.range.toFixed(3) + ' m' : 'No valid ToF range'}`;
    element('accel-status').textContent = !accelView ? '3D requires WebGL.' : sample?.accel ? formatVector(sample.accel) + ' g' : 'Waiting for acceleration.';
    drawPlot('accel', now, 1);
    drawPlot('gyro', now, 50);
    drawPlot('range', now, .2);
    if (view) renderScene(view, sample);
    if (accelView) renderScene(accelView, sample);
  }, 33);
}

if (typeof document !== 'undefined') start();
