// Adapted from Claude Wrapped 2026 by tipsai under the MIT license.
// License: LICENSE-claude-wrapped.txt.
import { VERT, FRAG } from './story-flow-shader.mjs';

export const backdropBase = '#1b1b1b';
const palette = (a,b,c,d) => [backdropBase,a,b,c,d].flatMap((hex) => {
  const num = Number.parseInt(hex.slice(1),16);
  return [num >> 16,(num >> 8) & 255,num & 255].map((channel) => channel/255);
});
const scene = (kind,colors,params = [0,0,0,0],amount = 1) => ({ kind, colors, params, amount });
const arcs = palette('#3c2ee4','#7fb8f0','#7aa326','#e2f4ac');
const blobs = palette('#2f9f4c','#ea4b3f','#7d6bff','#a4f5f1');
const violet = palette('#271d58','#4636a8','#7563e3','#b4a8ff');
const ember = palette('#5a1e14','#d9502f','#f0a04b','#ffe6b8');
const mint = palette('#14514a','#2fb4a0','#8fe8c8','#e8fff4');
const party = palette('#2e9e48','#e8483f','#6a6cff','#c4f4ff');
const portal = palette('#2c8a3c','#e2453c','#8a5cff','#d4c7ff');
const midnight = palette('#22283a','#353d63','#4d5a8a','#6b7ca6');
const globe = palette('#2e8f3e','#e24b3f','#8f7dff','#94f2e8');
const rose = palette('#491731','#96295b','#e46aa0','#ffd6f1');
const citrus = palette('#44360e','#a98117','#cdd744','#f7fdc9');
const ocean = palette('#172c52','#2558af','#5caee3','#baffff');

const storyScenes = Object.assign([
  scene(1,arcs,[1.15,0,0,0]),
  scene(2,blobs),
  scene(5,palette('#411b61','#8a39aa','#d069bf','#ffd0ee')),
  scene(1,violet,[1.2,0,0,0]),
  scene(3,palette('#d8433c','#2db45a','#3ec8e8','#4a63ff')),
  scene(2,mint,[0,0,0,0],.87),
  scene(4,portal,[0,0,0,0],.86),
  scene(3,ember),
  scene(5,palette('#411830','#7e3769','#be526b','#ffd18a')),
  scene(5,violet),
  scene(1,mint,[1.13,0,0,0]),
  scene(1,party,[1.05,0,0,0]),
],{
  'format-voice': scene(1,ember,[1.25,0,0,.12]),
  'format-round': scene(4,globe,[0,0,-.26,.15],.9),
  'format-photo': scene(2,rose,[0,0,.35,.17]),
  'format-gif': scene(3,citrus,[0,0,-.38,.05],.84),
  'format-video': scene(3,ember,[0,0,.6,.14]),
  'format-audio': scene(1,globe,[.85,0,.45,.07]),
  'format-document': scene(5,midnight,[0,0,0,.16]),
  'format-poll': scene(2,citrus,[0,0,-.18,.05],.86),
  'format-link': scene(4,ocean,[0,0,.31,.16]),
  'format-forward': scene(3,violet,[0,0,-.58,.13]),
  'moment-1': scene(2,party,[0,0,.16,.07]),
  'moment-2': scene(3,mint,[0,0,.30,.15]),
  'moment-3': scene(4,rose,[0,0,.18,.11]),
  'moment-4': scene(1,ember,[.95,0,-.3,.09]),
  'moment-5': scene(2,ocean,[0,0,-.3,.17]),
  'award-editor': scene(3,violet,[0,0,.37,.11],.8),
  'award-photo': scene(4,citrus,[0,0,-.17,.23],.84),
  'award-director': scene(3,blobs,[0,0,-.43,.04]),
  'award-total': scene(1,rose,[1,0,.27,.11]),
  'award-replyShare': scene(4,globe,[0,0,.2,.12],.89),
});
export const availableBackdrops = Object.keys(storyScenes);

function makeProgram(gl) {
  function compile(type,source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,VERT));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

export function createStoryBackdrop(canvas,{ maxPixels = 360000 } = {}) {
  const gl = canvas.getContext('webgl2',{ antialias:false, alpha:false, powerPreference:'low-power' });
  if (!gl) return null;
  let program;
  try { program = makeProgram(gl); }
  catch { return null; }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program,'aPos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);

  const names = ['uRes','uClock','uBg','uBeat','uMix','uPointer','uPointerAmt','uRipple'];
  for (const suffix of ['A','B']) {
    for (const field of ['uScene','uPal','uTime','uAmount','uParams','uShift','uFx']) names.push(field+suffix);
  }
  const uniform = Object.fromEntries(names.map((name) => [name,gl.getUniformLocation(program,name)]));
  gl.uniform3f(uniform.uBg,27/255,27/255,27/255);

  let current = null;
  let leaving = null;
  let fade = null;
  const duration = 850;
  let ptrTarget = [0, 0, 0];
  let ptrSmooth = [0, 0, 0];
  let ripple = [0, 0, -10000];

  function toScene(nx, ny) {
    const aspect = canvas.width / Math.max(1, canvas.height);
    return [(nx - 0.5) * aspect, (0.5 - ny)];
  }
  function setPointer(nx, ny, active) {
    const [sx, sy] = toScene(nx, ny);
    ptrTarget = [sx, sy, active ? 1 : 0];
  }
  function triggerRipple(nx, ny, now) {
    const [sx, sy] = toScene(nx, ny);
    ripple = [sx, sy, now];
  }

  function resize(width,height) {
    const scale = Math.min(1,Math.sqrt(maxPixels / Math.max(1,width*height)));
    const w = Math.max(1,Math.round(width*scale));
    const h = Math.max(1,Math.round(height*scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function show(index,now,{ direction = 0,instant = false } = {}) {
    const look = storyScenes[index] || storyScenes[0];
    if (current?.look === look) {
      if (instant) { fade = null; leaving = null; }
      return;
    }
    leaving = instant ? null : current;
    current = { look,start:now };
    fade = leaving ? { t0:now,direction } : null;
  }

  function setLayer(slot,layer,now,shift) {
    gl.uniform1i(uniform['uScene'+slot],layer?.look.kind || 0);
    gl.uniform1f(uniform['uFx'+slot],1);
    if (!layer) return;
    const { look,start } = layer;
    gl.uniform3fv(uniform['uPal'+slot],look.colors);
    gl.uniform1f(uniform['uTime'+slot],Math.max(0,now-start)/1000);
    gl.uniform1f(uniform['uAmount'+slot],look.amount);
    gl.uniform4fv(uniform['uParams'+slot],look.params);
    gl.uniform1f(uniform['uShift'+slot],shift);
  }

  function draw(now,beat = 0) {
    if (gl.isContextLost()) return false;
    const elapsed = fade ? Math.max(0,Math.min(1,(now-fade.t0)/duration)) : 1;
    const mix = elapsed*elapsed*(3-2*elapsed);
    const drift = (fade?.direction || 0)*.10;
    if (elapsed === 1) { leaving = null; fade = null; }
    ptrSmooth[0] += (ptrTarget[0] - ptrSmooth[0]) * 0.14;
    ptrSmooth[1] += (ptrTarget[1] - ptrSmooth[1]) * 0.14;
    ptrSmooth[2] += (ptrTarget[2] - ptrSmooth[2]) * 0.1;
    const rippleAge = (now - ripple[2]) / 1000;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uniform.uRes,canvas.width,canvas.height);
    gl.uniform1f(uniform.uClock,now/1000);
    gl.uniform1f(uniform.uBeat,beat);
    gl.uniform1f(uniform.uMix,mix);
    gl.uniform2f(uniform.uPointer,ptrSmooth[0],ptrSmooth[1]);
    gl.uniform1f(uniform.uPointerAmt,ptrSmooth[2]);
    gl.uniform3f(uniform.uRipple,ripple[0],ripple[1],rippleAge >= 0 && rippleAge < 1.35 ? rippleAge : -1);
    setLayer('A',leaving,now,-drift*mix);
    setLayer('B',current,now,drift*(1-mix));
    gl.drawArrays(gl.TRIANGLES,0,3);
    return true;
  }
  return { resize,show,draw,setPointer,triggerRipple };
}

export function backdropImage(index,tall) {
  return new URL(`./backdrops/${index}-${tall ? 'tall' : 'wide'}.webp`,import.meta.url).href;
}

export function attachStoryBackdrop(host,canvas,motionPreference,pulse) {
  let index = null;
  let frame = 0;
  let last = 0;
  let paused = false;
  let renderer = createStoryBackdrop(canvas);

  function size() {
    renderer?.resize(host.clientWidth,host.clientHeight);
    if (motionPreference.matches && renderer) host.toggleAttribute('data-live',renderer.draw(last));
  }

  function tick(now) {
    if (now-last >= 30 && renderer) {
      last = now;
      host.toggleAttribute('data-live',renderer.draw(now,pulse?.()));
    }
    frame = requestAnimationFrame(tick);
  }

  function restart() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (renderer && !paused && !document.hidden && !motionPreference.matches) frame = requestAnimationFrame(tick);
  }

  function show(next,direction = 0,force = false) {
    if (index === next && !force) return;
    index = next;
    host.dataset.look = index;
    host.style.setProperty('--still-wide',`url("${backdropImage(index,false)}")`);
    host.style.setProperty('--still-tall',`url("${backdropImage(index,true)}")`);
    if (renderer) {
      const now = performance.now();
      last = now;
      renderer.show(next,motionPreference.matches ? now-2400 : now,{ direction,instant:motionPreference.matches });
      size();
      host.toggleAttribute('data-live',renderer.draw(now));
    }
    restart();
  }

  new ResizeObserver(size).observe(host);
  motionPreference.addEventListener('change',() => show(index ?? 0,0,true));
  document.addEventListener('visibilitychange',restart);
  canvas.addEventListener('webglcontextlost',(event) => {
    event.preventDefault();
    renderer = null;
    host.removeAttribute('data-live');
    restart();
  });
  canvas.addEventListener('webglcontextrestored',() => {
    renderer = createStoryBackdrop(canvas);
    show(index ?? 0,0,true);
  });
  function pause(value) {
    paused = value;
    restart();
  }
  function pointer(nx, ny, active) {
    if (!motionPreference.matches) renderer?.setPointer(nx, ny, active);
  }
  function ripple(nx, ny) {
    if (!motionPreference.matches) renderer?.triggerRipple(nx, ny, performance.now());
  }
  return { show,pause,pointer,ripple };
}
