// Sprite Workshop (v0.11, ADR-0024): a panel over the running game for whoever is making the art.
// Open with F9, the menu's Sprite Workshop button, or ?workshop in the address.
//
//   Sheet     load the manifest's sheet, bake one from the vector art, or import a PNG
//   Preview   every direction animating, on its anchor; compare with the vector art; tune anchor, scale, fps
//   Touch up  pencil, eraser, fill, picker, mirror drawing, onion skin, undo, frame copy and flip
//   ComfyUI   repaint the selected frame from its pose guide with your local ComfyUI (served from localhost,
//             ComfyUI started with --enable-cors-header), then fitted, shrunk and palette-locked here
//   Save      download the PNG, the manifest entry or the guides (.zip), or write straight into the repo
//             folder (Chrome: File System Access)
//
// Changes show in the world at once (the sheet is swapped in with setSprite); nothing is kept until you save.
import { ART, setSprite, getSprite, dropSprite, drawEntity, withVector, spriteKeys } from './art.js';
import { GUIDE_KEYS, DIRS, guideSpec, buildGuides, guideJSON, frameGuide, frameName } from './guides.js';

const $w = (s) => root.querySelector(s);
let root = null, prevMode = null, raf = 0;
const W = { key: 'hero', meta: null, sheet: null, source: '', anim: 'idle', dir: 'down', i: 0, tool: 'pencil', colour: [242, 193, 78, 255],
  mirrorDraw: false, onion: true, compare: false, inWorld: true, zoom: 3, undo: [], redo: [], clip: null, palette: [], ref: null, repo: null, bible: null,
  comfy: { url: 'http://127.0.0.1:8188', model: 'klein', busy: false } };

// ---------------------------------------------------------------- open / close
export function openWorkshop() {
  if (root) { root.hidden = false; return; }
  root = document.createElement('aside'); root.id = 'workshop'; root.setAttribute('aria-label', 'Sprite Workshop');
  document.body.appendChild(root);
  // keys typed in the workshop never reach the game
  root.addEventListener('keydown', (e) => { e.stopPropagation(); shortcut(e); });
  root.addEventListener('keyup', (e) => e.stopPropagation());
  try { Object.assign(W.comfy, JSON.parse(localStorage.getItem('sigilward.workshop') || '{}')); } catch (e) { /* defaults */ }
  loadPalette();
  render();
  pick(new URLSearchParams(location.search).get('workshop') || W.key);
  if (!raf) raf = requestAnimationFrame(tick);
}
export function closeWorkshop() {
  if (!root) return;
  root.remove(); root = null; cancelAnimationFrame(raf); raf = 0;
  if (prevMode) { ART.mode = prevMode; prevMode = null; }
}
const keys = () => [...new Set([...GUIDE_KEYS, ...spriteKeys()])];
const kept = new Map(); // key -> the sheet being worked on, so switching keys loses nothing

// ---------------------------------------------------------------- layout
function render() {
  const opts = keys().map((k) => `<option ${k === W.key ? 'selected' : ''}>${k}</option>`).join('');
  root.innerHTML = `<header><h2>Sprite Workshop</h2><label class="chk"><input type="checkbox" data-ws="inworld" ${W.inWorld ? 'checked' : ''}> Show in the world</label><button data-ws="close" aria-label="Close the workshop">Close</button></header>
  <section><h3>Sheet</h3><div class="wrowx"><select data-ws="key" aria-label="Sprite key">${opts}</select><span class="muted" id="wsrc"></span></div>
    <div class="row"><button data-ws="manifest">Manifest sheet</button><button data-ws="bake">Bake from vector</button><label class="file">Import PNG…<input type="file" accept="image/png,image/*" data-ws="import" hidden></label></div></section>
  <section><h3>Preview</h3><canvas id="wstage" width="400" height="190"></canvas>
    <div class="row"><select data-ws="anim" aria-label="Animation"></select><label class="chk"><input type="checkbox" data-ws="compare" ${W.compare ? 'checked' : ''}> Vector beside it</label><label>Zoom <select data-ws="zoom">${[2, 3, 4, 6].map((z) => `<option ${z === W.zoom ? 'selected' : ''}>${z}</option>`).join('')}</select></label></div>
    <div class="tune" id="wtune"></div></section>
  <section><h3>Touch up <small id="wframe"></small></h3>
    <div class="row"><select data-ws="dir" aria-label="Direction">${DIRS.map((d) => `<option>${d}</option>`).join('')}</select><button data-ws="prev" aria-label="Previous frame">◀</button><button data-ws="next" aria-label="Next frame">▶</button>
      <label class="chk"><input type="checkbox" data-ws="onion" ${W.onion ? 'checked' : ''}> Onion skin</label></div>
    <canvas id="wedit" width="400" height="400" tabindex="0" aria-label="Frame editor: draw with the chosen tool"></canvas>
    <div class="row tools">${[['pencil', 'Pencil', 'B'], ['eraser', 'Eraser', 'E'], ['fill', 'Fill', 'G'], ['picker', 'Pick colour', 'I']].map(([t, n, k]) => `<button data-ws="tool" data-k="${t}" class="${W.tool === t ? 'on' : ''}">${n} <kbd>${k}</kbd></button>`).join('')}
      <label class="chk"><input type="checkbox" data-ws="mirror" ${W.mirrorDraw ? 'checked' : ''}> Mirror</label></div>
    <div class="wpal" id="wpal"></div>
    <div class="row"><button data-ws="undo">Undo <kbd>Ctrl Z</kbd></button><button data-ws="redo">Redo</button><button data-ws="copy">Copy frame</button><button data-ws="paste">Paste</button><button data-ws="flip">Flip</button><button data-ws="clearf">Clear</button></div></section>
  <section><h3>ComfyUI <small>repaint this frame from its pose guide</small></h3>
    <div class="wrowx"><input data-ws="url" value="${W.comfy.url}" aria-label="ComfyUI address" spellcheck="false"><select data-ws="model" aria-label="Edit model"><option ${W.comfy.model === 'klein' ? 'selected' : ''}>klein</option><option ${W.comfy.model === 'qwen' ? 'selected' : ''}>qwen</option></select></div>
    <div class="row"><button data-ws="loadref">Hero image from art/refs</button><label class="file">Hero image…<input type="file" accept="image/*" data-ws="reffile" hidden></label><button data-ws="paint" class="primary">Repaint frame</button></div>
    <p class="muted" id="wcomfy">ComfyUI must run on this computer, started with <code>--enable-cors-header</code>, and the game served from localhost. Whole characters go faster with the comfyui-sprites skill's guide_sheets.py.</p></section>
  <section><h3>Save</h3><div class="row"><button data-ws="png">Download PNG</button><button data-ws="entry">Copy manifest entry</button><button data-ws="zip">Guides (.zip)</button></div>
    <div class="row"><button data-ws="repo">${W.repo ? 'Repo folder connected' : 'Connect repo folder'}</button><button data-ws="write" ${W.repo ? '' : 'disabled'}>Write sheet + manifest</button><button data-ws="writeguides" ${W.repo ? '' : 'disabled'}>Write guides</button></div>
    <p class="muted" id="wsave">Writing needs Chrome or Edge on localhost. Otherwise download and copy the files by hand, then run <code>node tools/lint-sprites.mjs</code>.</p></section>`;
  root.onclick = onClick; root.onchange = onChange;
  const ed = $w('#wedit');
  ed.addEventListener('pointerdown', (e) => { ed.setPointerCapture(e.pointerId); stroke(e, true); });
  ed.addEventListener('pointermove', (e) => { if (e.buttons) stroke(e, false); });
  ed.addEventListener('pointerup', () => { W.stroking = false; });
  refresh();
}
const say = (id, msg) => { const el = $w('#' + id); if (el) el.textContent = msg; };

function refresh() {
  if (!root || !W.meta) return;
  const m = W.meta, anims = Object.keys(m.anims || { idle: 1 });
  if (!anims.includes(W.anim)) W.anim = anims[0];
  const an = $w('[data-ws="anim"]'); an.innerHTML = anims.map((a) => `<option ${a === W.anim ? 'selected' : ''}>${a}</option>`).join('');
  const dsel = $w('[data-ws="dir"]'); dsel.disabled = (m.dirs || 1) !== 4; if ((m.dirs || 1) !== 4) W.dir = 'right'; dsel.value = W.dir;
  $w('#wtune').innerHTML = `<label>Anchor x <input type="number" data-ws="meta" data-k="anchorX" value="${m.anchorX}"></label><label>y <input type="number" data-ws="meta" data-k="anchorY" value="${m.anchorY}"></label>
    <label>Scale <input type="number" step="0.01" data-ws="meta" data-k="scale" value="${m.scale}"></label><label>${W.anim} fps <input type="number" data-ws="fps" value="${m.anims[W.anim].fps}"></label>`;
  say('wsrc', `${m.frameW}×${m.frameH} · ${W.source}`);
  say('wframe', `${W.anim} · ${W.dir} · frame ${W.i + 1} of ${m.anims[W.anim].frames}`);
  drawPalette(); drawEditor();
}

// ---------------------------------------------------------------- sheets in and out
function pick(key) {
  if (W.sheet) kept.set(W.key, { sheet: W.sheet, meta: W.meta, source: W.source, undo: W.undo, redo: W.redo });
  W.key = key; W.undo = []; W.redo = [];
  const k = kept.get(key), sp = getSprite(key);
  if (k) { Object.assign(W, k); W.i = 0; apply(); refresh(); }
  else if (sp && !sp.workshop) useImage(sp.img, structuredClone(sp.meta), 'manifest sheet');
  else bake();
  const sel = $w('[data-ws="key"]'); if (sel) sel.value = key;
}
function useImage(img, meta, source) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  W.sheet = c; W.meta = meta; W.source = source; W.i = 0;
  apply(); refresh();
}
function bake() {
  let g; try { g = buildGuides(W.key, { hi: 256 }); } catch (e) { say('wsrc', `No vector art draws ${W.key}`); return; }
  useImage(g.sheet, structuredClone(g.entry), 'baked from vector');
}
function apply() { // swap the sheet into the game (a fresh object, so recolour caches rebuild)
  if (!W.sheet) return;
  setSprite(W.key, W.sheet, W.meta); getSprite(W.key).workshop = true;
  if (W.inWorld && ART.mode !== 'sprites') { prevMode = prevMode || ART.mode; ART.mode = 'sprites'; }
}
function importPNG(file) {
  const img = new Image();
  img.onload = () => {
    const meta = W.meta ? structuredClone(W.meta) : structuredClone(buildGuides(W.key, { hi: 256 }).entry);
    const cols = Math.max(...Object.values(meta.anims).map((a) => a.frames)), rows = Math.max(...Object.values(meta.anims).map((a) => a.row)) + (meta.dirs || 1);
    const want = `${cols * meta.frameW}×${rows * meta.frameH}`;
    useImage(img, meta, `imported ${file.name}`);
    if (`${img.width}×${img.height}` !== want) say('wsrc', `${file.name} is ${img.width}×${img.height}; this layout expects ${want}`);
  };
  img.src = URL.createObjectURL(file);
}

// ---------------------------------------------------------------- frames
const an = () => W.meta.anims[W.anim];
function cell() {
  const di = (W.meta.dirs || 1) === 4 ? DIRS.indexOf(W.dir) : 0;
  return [W.i * W.meta.frameW, (an().row + di) * W.meta.frameH, W.meta.frameW, W.meta.frameH];
}
function snapshot() {
  const [x, y, w, h] = cell();
  W.undo.push({ x, y, d: W.sheet.getContext('2d').getImageData(x, y, w, h) }); if (W.undo.length > 80) W.undo.shift();
  W.redo = [];
}
function restore(from, to) {
  const s = from.pop(); if (!s) return;
  const c = W.sheet.getContext('2d');
  to.push({ x: s.x, y: s.y, d: c.getImageData(s.x, s.y, s.d.width, s.d.height) });
  c.putImageData(s.d, s.x, s.y); apply(); drawEditor();
}
function editorScale() { const c = $w('#wedit'); return Math.max(1, Math.floor(Math.min(c.width / W.meta.frameW, c.height / W.meta.frameH))); }
function drawEditor() {
  const c = $w('#wedit'); if (!c || !W.sheet) return;
  const x = c.getContext('2d'), z = editorScale(), [sx, sy, fw, fh] = cell();
  x.imageSmoothingEnabled = false;
  for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { x.fillStyle = (i + j) % 2 ? '#1d262e' : '#252f38'; x.fillRect(i * z, j * z, z, z); }
  x.clearRect(fw * z, 0, c.width, c.height); x.clearRect(0, fh * z, c.width, c.height);
  if (W.onion && W.i > 0) { x.globalAlpha = 0.28; x.drawImage(W.sheet, sx - fw, sy, fw, fh, 0, 0, fw * z, fh * z); x.globalAlpha = 1; }
  x.drawImage(W.sheet, sx, sy, fw, fh, 0, 0, fw * z, fh * z);
  if (z >= 6) { x.strokeStyle = 'rgba(255,255,255,.06)'; x.beginPath(); for (let i = 0; i <= fw; i++) { x.moveTo(i * z + 0.5, 0); x.lineTo(i * z + 0.5, fh * z); } for (let j = 0; j <= fh; j++) { x.moveTo(0, j * z + 0.5); x.lineTo(fw * z, j * z + 0.5); } x.stroke(); }
  const ax = W.meta.anchorX * z, ay = W.meta.anchorY * z;
  x.strokeStyle = '#7fe8ff'; x.beginPath(); x.moveTo(ax - 8, ay + 0.5); x.lineTo(ax + 8, ay + 0.5); x.moveTo(ax + 0.5, ay - 8); x.lineTo(ax + 0.5, ay + 8); x.stroke();
  say('wframe', `${W.anim} · ${W.dir} · frame ${W.i + 1} of ${an().frames}`);
}
function stroke(e, first) {
  const c = $w('#wedit'), r = c.getBoundingClientRect(), z = editorScale() * (r.width / c.width);
  const px = Math.floor((e.clientX - r.left) / z), py = Math.floor((e.clientY - r.top) / z), [sx, sy, fw, fh] = cell();
  if (px < 0 || py < 0 || px >= fw || py >= fh) return;
  const ctx = W.sheet.getContext('2d');
  if (W.tool === 'picker') { const d = ctx.getImageData(sx + px, sy + py, 1, 1).data; if (d[3]) W.colour = [...d]; drawPalette(); return; }
  if (first) snapshot();
  const put = (X) => {
    if (W.tool === 'eraser') ctx.clearRect(sx + X, sy + py, 1, 1);
    else { ctx.fillStyle = `rgba(${W.colour[0]},${W.colour[1]},${W.colour[2]},1)`; ctx.clearRect(sx + X, sy + py, 1, 1); ctx.fillRect(sx + X, sy + py, 1, 1); }
  };
  if (W.tool === 'fill') { if (first) flood(sx, sy, fw, fh, px, py); }
  else { put(px); if (W.mirrorDraw) { const mx = Math.round(2 * W.meta.anchorX - px - 1); if (mx >= 0 && mx < fw) put(mx); } }
  apply(); drawEditor();
}
function flood(sx, sy, fw, fh, px, py) {
  const ctx = W.sheet.getContext('2d'), im = ctx.getImageData(sx, sy, fw, fh), d = im.data, at = (x, y) => (y * fw + x) * 4;
  const t = d.slice(at(px, py), at(px, py) + 4), same = (p) => d[p] === t[0] && d[p + 1] === t[1] && d[p + 2] === t[2] && d[p + 3] === t[3];
  const col = W.colour; if (t[0] === col[0] && t[1] === col[1] && t[2] === col[2] && t[3] === 255) return;
  const st = [[px, py]];
  while (st.length) {
    const [x, y] = st.pop(); if (x < 0 || y < 0 || x >= fw || y >= fh) continue;
    const p = at(x, y); if (!same(p)) continue;
    d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255;
    st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  ctx.putImageData(im, sx, sy);
}

// ---------------------------------------------------------------- palette
async function loadPalette() {
  try {
    const img = new Image(); img.src = 'art/palette.png'; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data; W.palette = [];
    for (let p = 0; p < d.length; p += 4) W.palette.push([d[p], d[p + 1], d[p + 2]]);
  } catch (e) { W.palette = []; } // only in the repo, not in every deploy: the sheet's own colours still show
  drawPalette();
}
function sheetColours(limit = 40) {
  if (!W.sheet) return [];
  const d = W.sheet.getContext('2d').getImageData(0, 0, W.sheet.width, W.sheet.height).data, n = new Map();
  for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 200) { const k = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2]; n.set(k, (n.get(k) || 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k]) => [k >> 16, (k >> 8) & 255, k & 255]);
}
function drawPalette() {
  const el = $w('#wpal'); if (!el) return;
  const sw = (c, title) => `<button data-ws="col" data-v="${c.join(',')}" style="--c:rgb(${c.join(',')})" title="${title}" class="${c[0] === W.colour[0] && c[1] === W.colour[1] && c[2] === W.colour[2] ? 'on' : ''}"></button>`;
  el.innerHTML = `<small>In this sheet</small><div>${sheetColours().map((c) => sw(c, 'in this sheet')).join('')}</div>${W.palette.length ? `<small>Game palette</small><div>${W.palette.map((c) => sw(c, 'game palette')).join('')}</div>` : ''}`;
}

// ---------------------------------------------------------------- preview
function tick(now) {
  if (!root) return;
  raf = requestAnimationFrame(tick);
  const c = $w('#wstage'); if (!c || !W.meta || root.hidden) return;
  const x = c.getContext('2d'), t = now / 1000, z = W.zoom, m = W.meta;
  x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#3d6b34'; x.fillRect(0, 0, c.width, c.height);
  const dirs = (m.dirs || 1) === 4 ? DIRS : ['right', 'left'], face = { down: Math.PI / 2, left: Math.PI, right: 0, up: -Math.PI / 2 };
  const span = c.width / (dirs.length * (W.compare ? 2 : 1));
  const len = an().frames / (an().fps || 8), clock = an().loop === false ? t % (len + 0.6) : t;
  dirs.forEach((d, k) => {
    const e = { art: W.key, face: face[d], anim: W.anim, animClock: clock, animT: t, moving: W.anim === 'walk', hitT: 0, atkT: 0, kind: 'workshop' };
    const cx = span * (k * (W.compare ? 2 : 1) + 0.5), gy = c.height - 22;
    x.fillStyle = 'rgba(10,14,20,.3)'; x.beginPath(); x.ellipse(cx, gy, 14 * z * 0.6, 4 * z * 0.6, 0, 0, Math.PI * 2); x.fill();
    withVector('sprites', () => drawEntity(x, e, cx, gy, z * 0.55));
    if (W.compare) withVector('polished', () => drawEntity(x, { ...e, _oc: null }, cx + span, gy, z * 0.55));
    x.fillStyle = '#7fe8ff'; x.fillRect(cx - 3, gy, 7, 1);
  });
}

// ---------------------------------------------------------------- ComfyUI
async function comfy(path, opts) {
  const r = await fetch(W.comfy.url.replace(/\/$/, '') + path, opts);
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text().catch(() => '')}`.slice(0, 300));
  return r;
}
async function upload(canvasOrImg, name) {
  const c = canvasOrImg instanceof HTMLCanvasElement ? canvasOrImg : (() => { const k = document.createElement('canvas'); k.width = canvasOrImg.naturalWidth || canvasOrImg.width; k.height = canvasOrImg.naturalHeight || canvasOrImg.height; k.getContext('2d').drawImage(canvasOrImg, 0, 0); return k; })();
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  const fd = new FormData(); fd.append('image', blob, name); fd.append('overwrite', 'true');
  const j = await (await comfy('/upload/image', { method: 'POST', body: fd })).json();
  return j.subfolder ? `${j.subfolder}/${j.name}` : j.name;
}
// The same graphs as the comfyui-sprites skill (pipeline.py edit_prompt / edit_prompt_qwen)
function graph(model, text, names, size, seed, prefix) {
  const wf = {}, imgs = {};
  if (model === 'qwen') {
    Object.assign(wf, {
      clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } },
      vae: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
      unet: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_int8_convrot.safetensors', weight_dtype: 'default' } },
      shift: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['unet', 0], shift: 3.1 } },
      cfgnorm: { class_type: 'CFGNorm', inputs: { model: ['shift', 0], strength: 1 } },
      fast: { class_type: 'LoraLoaderModelOnly', inputs: { model: ['cfgnorm', 0], lora_name: 'Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', strength_model: 1 } },
    });
    names.forEach((n, i) => { wf['load' + i] = { class_type: 'LoadImage', inputs: { image: n } }; wf['scale' + i] = { class_type: 'ImageScaleToTotalPixels', inputs: { image: ['load' + i, 0], upscale_method: 'nearest-exact', megapixels: 1, resolution_steps: 1 } }; imgs['image' + (i + 1)] = ['scale' + i, 0]; });
    const qtext = text.replace(/\b[Ii]mage (\d)/g, 'Picture $1');
    wf.pos = { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['clip', 0], vae: ['vae', 0], prompt: qtext, ...imgs } };
    wf.neg = { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['clip', 0], vae: ['vae', 0], prompt: '', ...imgs } };
    wf.posm = { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['pos', 0], reference_latents_method: 'index_timestep_zero' } };
    wf.negm = { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['neg', 0], reference_latents_method: 'index_timestep_zero' } };
    wf.latent = { class_type: 'EmptySD3LatentImage', inputs: { width: size, height: size, batch_size: 1 } };
    wf.sample = { class_type: 'KSampler', inputs: { model: ['fast', 0], positive: ['posm', 0], negative: ['negm', 0], latent_image: ['latent', 0], seed, steps: 4, cfg: 1, sampler_name: 'euler', scheduler: 'simple', denoise: 1 } };
  } else {
    Object.assign(wf, {
      unet: { class_type: 'UNETLoader', inputs: { unet_name: 'flux-2-klein-4b-fp8.safetensors', weight_dtype: 'default' } },
      clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_4b.safetensors', type: 'flux2', device: 'default' } },
      vae: { class_type: 'VAELoader', inputs: { vae_name: 'flux2-vae.safetensors' } },
      pos: { class_type: 'CLIPTextEncode', inputs: { clip: ['clip', 0], text } },
      neg: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['pos', 0] } },
    });
    let pos = ['pos', 0], neg = ['neg', 0];
    names.forEach((n, i) => {
      wf['load' + i] = { class_type: 'LoadImage', inputs: { image: n } };
      wf['scale' + i] = { class_type: 'ImageScaleToTotalPixels', inputs: { image: ['load' + i, 0], upscale_method: 'nearest-exact', megapixels: 1, resolution_steps: 1 } };
      wf['enc' + i] = { class_type: 'VAEEncode', inputs: { pixels: ['scale' + i, 0], vae: ['vae', 0] } };
      wf['rp' + i] = { class_type: 'ReferenceLatent', inputs: { conditioning: pos, latent: ['enc' + i, 0] } };
      wf['rn' + i] = { class_type: 'ReferenceLatent', inputs: { conditioning: neg, latent: ['enc' + i, 0] } };
      pos = ['rp' + i, 0]; neg = ['rn' + i, 0];
    });
    Object.assign(wf, {
      latent: { class_type: 'EmptyFlux2LatentImage', inputs: { width: size, height: size, batch_size: 1 } },
      sched: { class_type: 'Flux2Scheduler', inputs: { steps: 4, width: size, height: size } },
      noise: { class_type: 'RandomNoise', inputs: { noise_seed: seed } },
      sampler: { class_type: 'KSamplerSelect', inputs: { sampler_name: 'euler' } },
      guider: { class_type: 'CFGGuider', inputs: { model: ['unet', 0], positive: pos, negative: neg, cfg: 1 } },
      sample: { class_type: 'SamplerCustomAdvanced', inputs: { noise: ['noise', 0], guider: ['guider', 0], sampler: ['sampler', 0], sigmas: ['sched', 0], latent_image: ['latent', 0] } },
    });
  }
  wf.decode = { class_type: 'VAEDecode', inputs: { samples: ['sample', 0], vae: ['vae', 0] } };
  wf.save = { class_type: 'SaveImage', inputs: { images: ['decode', 0], filename_prefix: prefix } };
  return wf;
}
async function bible() { // the style line and character descriptions from art/art-bible.yaml (enough YAML for those two)
  if (W.bible) return W.bible;
  const b = { style: '', characters: {}, dirs: {}, anims: {} };
  try {
    const t = await (await fetch('art/art-bible.yaml', { cache: 'no-cache' })).text(), lines = t.split('\n');
    let sec = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (/^style: >-/.test(l)) { const out = []; while (/^\s+\S/.test(lines[i + 1] || '')) out.push(lines[++i].trim()); b.style = out.join(' '); continue; }
      const top = l.match(/^(\w+):\s*$/); if (top) { sec = top[1]; continue; }
      if (/^\S/.test(l)) { sec = null; continue; }
      const kv = l.match(/^\s{2}(\w+):\s*(.+)$/);
      if (kv && sec && b[sec]) b[sec][kv[1]] = kv[2].replace(/^"|"$/g, '');
    }
  } catch (e) { /* no bible: defaults */ }
  return (W.bible = b);
}
async function loadRef() {
  const img = new Image(); img.src = `art/refs/${W.key}.png?${Date.now()}`;
  try { await img.decode(); W.ref = img; say('wcomfy', `Hero image: art/refs/${W.key}.png`); }
  catch (e) { say('wcomfy', `No art/refs/${W.key}.png here. Choose one with "Hero image…" (guide_sheets.py ref makes candidates).`); }
}
async function repaint() {
  if (W.comfy.busy) return;
  if (!W.ref) { await loadRef(); if (!W.ref) return; }
  const spec = guideSpec(W.key), mirrored = spec.mirrorRight && W.dir === 'right', dir = mirrored ? 'left' : W.dir;
  const fg = frameGuide(W.key, W.anim, dir, W.i, 1024);
  if (!fg.box) { say('wcomfy', 'This frame is empty in the vector art.'); return; }
  const b = await bible(), desc = b.characters[W.key] || 'the character in the sketch, in exactly its colours';
  // Image 1 is the guide (the picture being edited, so one figure in its place); image 2 the matching view of
  // the hero image. With the whole sheet as image 1 the model drew several copies (ADR-0024, first run).
  const text = `Edit image 1, a rough sketch of one animation frame: redraw it as a finished sprite of ${desc}. Image 2 shows exactly how this character looks: copy its design, face, clothes, colours, proportions and drawing style. Keep image 1's pose, direction, size and position exactly: ${b.dirs[dir] || dir}, ${b.anims[W.anim] || W.anim}. Draw the character only once: a single figure, alone, where image 1 has it. No copies, no extra views, no labels, plain flat magenta #FF00FF background. Style: ${b.style || '16-bit pixel art game sprite, dark 1-pixel outline'}`;
  const views = spec.dirs === 4 ? 4 : spec.anims.attack ? 3 : 2, vi = spec.dirs === 4 ? DIRS.indexOf(dir) : Math.max(0, ['idle', 'walk', 'attack'].indexOf(W.anim) % views);
  const rw = W.ref.naturalWidth || W.ref.width, rh = W.ref.naturalHeight || W.ref.height, view = document.createElement('canvas');
  view.width = Math.round(rw / views); view.height = rh; view.getContext('2d').drawImage(W.ref, -Math.round((vi * rw) / views), 0);
  W.comfy.busy = true; const t0 = performance.now();
  try {
    say('wcomfy', 'Uploading the hero image and the guide…');
    const names = [await upload(fg.hi, `sigil_${W.key}_${frameName(W.anim, dir, W.i)}.png`), await upload(view, `sigil_${W.key}_view${vi}.png`)];
    const seed = Math.floor(Math.random() * 1e6);
    const { prompt_id: id } = await (await comfy('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: graph(W.comfy.model, text, names, 1024, seed, `sigilward-workshop/${W.key}_${W.anim}`), client_id: 'sigilward-workshop' }) })).json();
    let out = null;
    while (!out) {
      await new Promise((r) => setTimeout(r, 1500));
      const h = (await (await comfy('/history/' + id)).json())[id];
      say('wcomfy', `Painting ${W.anim} ${dir} ${W.i + 1} with ${W.comfy.model}… ${Math.round((performance.now() - t0) / 1000)} s`);
      if (!h) continue;
      const im = Object.values(h.outputs || {}).flatMap((o) => o.images || []).find((x) => x.type === 'output');
      if (!im) throw new Error('ComfyUI finished without an image: ' + JSON.stringify(h.status?.messages || []).slice(0, 200));
      out = im;
    }
    const blob = await (await comfy(`/view?filename=${encodeURIComponent(out.filename)}&subfolder=${encodeURIComponent(out.subfolder || '')}&type=output`)).blob();
    const img = new Image(); img.src = URL.createObjectURL(blob); await img.decode();
    place(img, fg.box, mirrored);
    say('wcomfy', `Repainted in ${Math.round((performance.now() - t0) / 1000)} s (seed ${seed}). Undo if you don't like it; Repaint again for another take.`);
  } catch (e) {
    say('wcomfy', /Failed to fetch|NetworkError/.test(e.message) ? `Couldn't reach ${W.comfy.url}. Is ComfyUI running, started with --enable-cors-header? (${e.message})` : 'ComfyUI: ' + e.message);
  } finally { W.comfy.busy = false; }
}
// Cut out the magenta, fit the subject to the guide's box, shrink by majority colour, lock to the sheet's colours
function place(img, box, mirrored) {
  const S = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas'); c.width = S; c.height = H;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const im = x.getImageData(0, 0, S, H), d = im.data;
  const border = []; for (let i = 0; i < S; i += 8) border.push(i * 4, ((H - 1) * S + i) * 4);
  const med = [0, 1, 2].map((k) => border.map((p) => d[p + k]).sort((a, b) => a - b)[border.length >> 1]);
  let x0 = S, y0 = H, x1 = -1, y1 = -1;
  for (let p = 0, i = 0; p < d.length; p += 4, i++) {
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const bg = Math.abs(r - med[0]) + Math.abs(g - med[1]) + Math.abs(b - med[2]) < 80 || (r > 150 && b > 150 && g < 90 && Math.min(r, b) - g > 70);
    if (bg) d[p + 3] = 0; else { const X = i % S, Y = (i / S) | 0; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
  }
  if (x1 < 0) { say('wcomfy', 'The painting came back empty.'); return; }
  const sw = x1 - x0 + 1, sh = y1 - y0 + 1, k = box[3] / sh, tw = Math.max(1, Math.round(sw * k)), th = Math.max(1, Math.round(sh * k));
  const pal = sheetColours(48).length >= 8 ? sheetColours(48) : W.palette, near = (r, g, b) => { let best = pal[0], bd = 1e9; for (const q of pal) { const dd = 2 * (r - q[0]) ** 2 + 4 * (g - q[1]) ** 2 + 3 * (b - q[2]) ** 2; if (dd < bd) { bd = dd; best = q; } } return best; };
  const out = new ImageData(tw, th);
  for (let oy = 0; oy < th; oy++) for (let ox = 0; ox < tw; ox++) {
    const bx0 = x0 + Math.floor((ox * sw) / tw), bx1 = x0 + Math.max(Math.floor(((ox + 1) * sw) / tw), Math.floor((ox * sw) / tw) + 1);
    const by0 = y0 + Math.floor((oy * sh) / th), by1 = y0 + Math.max(Math.floor(((oy + 1) * sh) / th), Math.floor((oy * sh) / th) + 1);
    const n = new Map(); let tot = 0, op = 0;
    for (let yy = by0; yy < by1; yy++) for (let xx = bx0; xx < bx1; xx++) { const p = (yy * S + xx) * 4; tot++; if (d[p + 3]) { op++; const key = ((d[p] >> 3) << 10) | ((d[p + 1] >> 3) << 5) | (d[p + 2] >> 3); n.set(key, (n.get(key) || 0) + 1); } }
    if (!tot || op / tot < 0.5) continue;
    const top = [...n.entries()].sort((a, b) => b[1] - a[1])[0][0], col = pal.length ? near((top >> 10) << 3, ((top >> 5) & 31) << 3, (top & 31) << 3) : [(top >> 10) << 3, ((top >> 5) & 31) << 3, (top & 31) << 3];
    const q = (oy * tw + ox) * 4; out.data[q] = col[0]; out.data[q + 1] = col[1]; out.data[q + 2] = col[2]; out.data[q + 3] = 255;
  }
  const small = document.createElement('canvas'); small.width = tw; small.height = th; small.getContext('2d').putImageData(out, 0, 0);
  const [sx, sy, fw, fh] = cell(); snapshot();
  const ctx = W.sheet.getContext('2d'); ctx.clearRect(sx, sy, fw, fh);
  ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, fw, fh); ctx.clip();
  const px = Math.round(box[0] + box[2] / 2 - tw / 2), py = box[1] + box[3] - th;
  if (mirrored) { ctx.translate(sx + fw, sy); ctx.scale(-1, 1); ctx.drawImage(small, px, py); } else ctx.drawImage(small, sx + px, sy + py);
  ctx.restore();
  apply(); drawEditor(); drawPalette();
}

// ---------------------------------------------------------------- saving
const entry = () => ({ ...W.meta, src: `${W.key}.png` });
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const pngBlob = (c) => new Promise((res) => c.toBlob(res, 'image/png'));
async function guideFiles() {
  const g = buildGuides(W.key, { hi: 1024 }), files = [['guide.json', new TextEncoder().encode(JSON.stringify(guideJSON(g), null, 1) + '\n')]];
  for (const f of g.frames) if (f.hi) files.push([f.file, new Uint8Array(await (await pngBlob(f.hi)).arrayBuffer())]);
  files.push(['turnaround.png', new Uint8Array(await (await pngBlob(g.turnaround)).arrayBuffer())], ['vector-sheet.png', new Uint8Array(await (await pngBlob(g.sheet)).arrayBuffer())]);
  return files;
}
// A store-only zip (no compression: PNGs are compressed already)
function zip(files) {
  const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parts = [], dir = []; let off = 0;
  for (const [name, data] of files) {
    const nb = new TextEncoder().encode(name), c = crc(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const e = new DataView(new ArrayBuffer(46));
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint32(16, c, true); e.setUint32(20, data.length, true); e.setUint32(24, data.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
    dir.push(new Uint8Array(e.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const size = dir.reduce((s, b) => s + b.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
async function sub(dir, path, create = true) { for (const p of path) dir = await dir.getDirectoryHandle(p, { create }); return dir; }
async function writeFile(dir, name, data) { const f = await (await dir.getFileHandle(name, { create: true })).createWritable(); await f.write(data); await f.close(); }
async function connectRepo() {
  if (!window.showDirectoryPicker) { say('wsave', 'This browser can’t write to folders. Use the downloads instead.'); return; }
  try {
    const d = await showDirectoryPicker({ id: 'sigilward-repo', mode: 'readwrite' });
    await (await sub(d, ['assets', 'sprites'], false)).getFileHandle('manifest.json');
    W.repo = d; render(); say('wsave', `Connected to ${d.name}. Writing changes files in it; commit them as usual.`);
  } catch (e) { say('wsave', e.name === 'AbortError' ? 'No folder chosen.' : 'That folder has no assets/sprites/manifest.json: choose the Sigilward repo folder.'); }
}
async function writeSheet() {
  const sp = await sub(W.repo, ['assets', 'sprites']);
  await writeFile(sp, `${W.key}.png`, await pngBlob(W.sheet));
  const mf = await (await sp.getFileHandle('manifest.json')).getFile(), m = JSON.parse(await mf.text());
  m.sprites = m.sprites || {}; m.sprites[W.key] = { ...(m.sprites[W.key] || {}), ...entry() };
  await writeFile(sp, 'manifest.json', JSON.stringify(m, null, 2) + '\n');
  say('wsave', `Wrote assets/sprites/${W.key}.png and its manifest entry. Run node tools/lint-sprites.mjs before committing.`);
}
async function writeGuides() {
  say('wsave', 'Drawing guides…');
  const files = await guideFiles(), d = await sub(W.repo, ['art', 'guides', W.key]);
  for (const [name, data] of files) { const parts = name.split('/'); await writeFile(parts.length > 1 ? await sub(d, parts.slice(0, -1)) : d, parts.at(-1), data); }
  say('wsave', `Wrote ${files.length} files to art/guides/${W.key}/. Next, on the ComfyUI computer: guide_sheets.py ref ${W.key}.`);
}

// ---------------------------------------------------------------- events
function onChange(e) {
  const t = e.target, k = t.dataset.ws; if (!k) return;
  if (k === 'key') pick(t.value);
  else if (k === 'anim') { W.anim = t.value; W.i = 0; refresh(); }
  else if (k === 'dir') { W.dir = t.value; drawEditor(); }
  else if (k === 'zoom') W.zoom = +t.value;
  else if (k === 'compare') W.compare = t.checked;
  else if (k === 'onion') { W.onion = t.checked; drawEditor(); }
  else if (k === 'mirror') W.mirrorDraw = t.checked;
  else if (k === 'inworld') { W.inWorld = t.checked; if (!W.inWorld && prevMode) { ART.mode = prevMode; prevMode = null; } else apply(); }
  else if (k === 'meta') { W.meta[t.dataset.k] = +t.value; apply(); drawEditor(); }
  else if (k === 'fps') { W.meta.anims[W.anim].fps = +t.value; apply(); }
  else if (k === 'import' && t.files[0]) importPNG(t.files[0]);
  else if (k === 'reffile' && t.files[0]) { const img = new Image(); img.onload = () => { W.ref = img; say('wcomfy', `Hero image: ${t.files[0].name}`); }; img.src = URL.createObjectURL(t.files[0]); }
  else if (k === 'url' || k === 'model') { W.comfy[k] = t.value.trim(); try { localStorage.setItem('sigilward.workshop', JSON.stringify({ url: W.comfy.url, model: W.comfy.model })); } catch (er) { /* fine */ } }
}
function step(n) { W.i = (W.i + n + an().frames) % an().frames; drawEditor(); }

function onClick(e) {
  const b = e.target.closest('button[data-ws]'); if (!b) return;
  const k = b.dataset.ws, [sx, sy, fw, fh] = W.meta ? cell() : [];
  const ctx = W.sheet?.getContext('2d');
  switch (k) {
    case 'close': closeWorkshop(); return;
    case 'manifest': { const sp = getSprite(W.key); if (sp && !sp.workshop) useImage(sp.img, structuredClone(sp.meta), 'manifest sheet'); else { dropSprite(W.key); fetchManifestSheet(); } return; }
    case 'bake': bake(); return;
    case 'prev': step(-1); return;
    case 'next': step(1); return;
    case 'tool': W.tool = b.dataset.k; root.querySelectorAll('[data-ws="tool"]').forEach((x) => x.classList.toggle('on', x === b)); return;
    case 'col': W.colour = [...b.dataset.v.split(',').map(Number), 255]; if (W.tool === 'eraser' || W.tool === 'picker') W.tool = 'pencil'; drawPalette(); root.querySelectorAll('[data-ws="tool"]').forEach((x) => x.classList.toggle('on', x.dataset.k === W.tool)); return;
    case 'undo': restore(W.undo, W.redo); return;
    case 'redo': restore(W.redo, W.undo); return;
    case 'copy': W.clip = ctx.getImageData(sx, sy, fw, fh); return;
    case 'paste': if (W.clip) { snapshot(); ctx.putImageData(W.clip, sx, sy); apply(); drawEditor(); } return;
    case 'flip': { snapshot(); const d = ctx.getImageData(sx, sy, fw, fh), t = document.createElement('canvas'); t.width = fw; t.height = fh; t.getContext('2d').putImageData(d, 0, 0); ctx.clearRect(sx, sy, fw, fh); ctx.save(); ctx.translate(sx + fw, sy); ctx.scale(-1, 1); ctx.drawImage(t, 0, 0); ctx.restore(); apply(); drawEditor(); return; }
    case 'clearf': snapshot(); ctx.clearRect(sx, sy, fw, fh); apply(); drawEditor(); return;
    case 'loadref': loadRef(); return;
    case 'paint': repaint(); return;
    case 'png': pngBlob(W.sheet).then((bl) => download(bl, `${W.key}.png`)); return;
    case 'entry': navigator.clipboard?.writeText(`"${W.key}": ${JSON.stringify(entry())}`).then(() => say('wsave', 'Manifest entry copied: paste it inside "sprites" in assets/sprites/manifest.json.'), () => say('wsave', JSON.stringify(entry()))); return;
    case 'zip': say('wsave', 'Drawing guides…'); guideFiles().then((f) => { download(zip(f), `${W.key}-guides.zip`); say('wsave', `Unzip into art/guides/${W.key}/ in the repo.`); }); return;
    case 'repo': connectRepo(); return;
    case 'write': writeSheet().catch((er) => say('wsave', 'Could not write: ' + er.message)); return;
    case 'writeguides': writeGuides().catch((er) => say('wsave', 'Could not write: ' + er.message)); return;
  }
}
async function fetchManifestSheet() {
  try {
    const m = await (await fetch('assets/sprites/manifest.json', { cache: 'no-cache' })).json(), meta = m.sprites?.[W.key];
    if (!meta) { say('wsrc', `The manifest has no sheet for ${W.key} yet.`); return; }
    const img = new Image(); img.src = `assets/sprites/${meta.src}?${Date.now()}`; await img.decode();
    useImage(img, meta, 'manifest sheet');
  } catch (e) { say('wsrc', 'Could not load the manifest sheet.'); }
}
function shortcut(e) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const t = { KeyB: 'pencil', KeyE: 'eraser', KeyG: 'fill', KeyI: 'picker' }[e.code];
  if (t) { W.tool = t; root.querySelectorAll('[data-ws="tool"]').forEach((x) => x.classList.toggle('on', x.dataset.k === t)); }
  else if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); restore(e.shiftKey ? W.redo : W.undo, e.shiftKey ? W.undo : W.redo); }
  else if (e.code === 'ArrowLeft' || e.code === 'Comma') step(-1);
  else if (e.code === 'ArrowRight' || e.code === 'Period') step(1);
  else if (e.code === 'Escape' || e.code === 'F9') closeWorkshop();
}
