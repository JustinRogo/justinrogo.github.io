(() => {
'use strict';
const lights = document.getElementById('lights');
const weather = document.getElementById('weather');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduced.matches;
let visible = true;

// Drape one continuous cord. Each little socket follows the tangent of its
// scallop, keeping the lights attached at every page width.
const glass = [
  ['#ffb690','#ff3b31','#ae0c18'],
  ['#fff9c4','#ffbd37','#ee7a13'],
  ['#daffdb','#51e496','#069254'],
  ['#ddfaff','#71c5ff','#3871ed']
];
function hangLights() {
  const {width:w,height:h} = lights.getBoundingClientRect();
  if (!w) return;
  const spans = w < 650 ? 2 : w < 1060 ? 3 : w < 1900 ? 4 : 5;
  const width = w/spans;
  const perSpan = Math.max(4, Math.round(width/(w < 650 ? 39 : 55)));
  const scale = Math.min(1.15,h/80);
  let line = 'M0 -6';
  let bulbs = '';
  for (let j=0; j<spans; j++) {
    const sag = (j === 0 || j === spans-1 ? .68 : .49)*h;
    line += ` Q${width*(j+.5)},${2*sag-6} ${width*(j+1)},-6`;
    for (let i=0; i<perSpan; i++) {
      const n = j*perSpan+i;
      const t = (i+.5)/perSpan;
      const x = width*(j+t), y = -6 + sag*4*t*(1-t);
      const angle = Math.atan(4*sag*(1-2*t)/width)*42 + 7*Math.sin(n*7);
      const hue = [1,0,2,1,3,0,1,2,0,3,1,0,2][n%13];
      bulbs += `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
        <rect x="-4.8" y="-2.6" width="9.6" height="11" rx="2" fill="#0c201f" stroke="#090f13"/>
        <path d="M-4 1h8M-4 4h8" stroke="#68765e" stroke-width="1.35"/>
        <g class="bulb" style="--start:-${(n*3.72)%7}s">
          <circle cy="17" r="44" fill="url(#glow${hue})"/>
          <path d="M-4.2 8 Q0 6.8 4.2 8 C9.5 15 6.6 26 0 30 C-6.6 26 -9.5 15 -4.2 8" fill="url(#glass${hue})" stroke="${glass[hue][0]}" stroke-width=".7"/>
          <path d="M-2 11 Q-5 15 -3 21" stroke="#fffce1" opacity=".85" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        </g>
      </g>`;
    }
  }
  lights.innerHTML = '<defs>'+glass.map(([light,mid,shade],i)=>`
    <radialGradient id="glow${i}">
      <stop stop-color="${mid}" stop-opacity=".88"/><stop offset=".31" stop-color="${mid}" stop-opacity=".33"/>
      <stop offset=".73" stop-color="${mid}" stop-opacity=".08"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glass${i}" cx=".45" cy=".42" r=".64">
      <stop stop-color="#ffffdb"/><stop offset=".31" stop-color="${light}"/>
      <stop offset=".77" stop-color="${mid}"/><stop offset="1" stop-color="${shade}"/>
    </radialGradient>`).join('')+`</defs>
    <path d="${line}" fill="none" stroke="#030d12" stroke-width="4"/>
    <path d="${line}" fill="none" stroke="#486351" stroke-width="1.4" transform="translate(0,-1)"/>`+bulbs;
}
new ResizeObserver(hangLights).observe(lights);
new IntersectionObserver(([entry]) => {
  lights.classList.toggle('out-of-view', !entry.isIntersecting);
}).observe(lights);

// Transparent layers travel at different speeds. Compute scroll depth only
// when scrolling and size the particle pool to the visible area.
const canvas = document.getElementById('snow');
const sky = canvas.getContext('2d');
const dialog = document.getElementById('ov');
const turn = 2*Math.PI;
let width, height, flakes, depth, frameId, last = 0;
function size(element,ctx) {
  const ratio = Math.min(devicePixelRatio || 1, 1.75);
  element.width = Math.round(width*ratio);
  element.height = Math.round(height*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
}
function updateDepth() {
  depth = Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-height)));
}
function resize() {
  width = innerWidth;
  height = innerHeight;
  size(canvas,sky);
  updateDepth();
  const count = Math.min(410,Math.max(130,Math.round(width*height/3500)));
  flakes = Array.from({length:count}, () => {
    const layer = Math.random();
    return {x:Math.random()*width, y:Math.random()*height, phase:Math.random()*turn,
      r:.74 + 2.4*layer**3, opacity:.45 + layer*.46, speed:12+layer*40};
  });
  renderSnow(0);
}
function renderSnow(seconds) {
  sky.clearRect(0,0,width,height);
  sky.fillStyle = '#fff';
  const count = Math.round(flakes.length*(.45 + .55*depth));
  for (let i=0; i<count; i++) {
    const f = flakes[i];
    f.phase += seconds*.72;
    f.y += seconds*f.speed*(1+.38*depth);
    f.x += seconds*(3+Math.sin(f.phase)*11);
    if (f.y>height+4) { f.y = -4; f.x = Math.random()*width; }
    if (f.x>width+3) f.x = -3;
    if (f.x< -3) f.x = width+3;
    sky.globalAlpha = f.opacity;
    sky.beginPath();
    sky.arc(f.x, f.y, f.r, 0, turn);
    sky.fill();
  }
}
function snow(now) {
  if (now-last >= 30) {
    renderSnow(Math.min(.06,(now-last)/1000));
    last = now;
  }
  frameId = requestAnimationFrame(snow);
}
function updateWeather() {
  const freeze = paused || document.hidden || !visible || dialog.open;
  document.body.classList.toggle('paused',freeze);
  cancelAnimationFrame(frameId);
  if (!freeze) frameId = requestAnimationFrame(snow);
  weather.querySelector('span').textContent = paused ? 'Start snowfall' : 'Pause snowfall';
}
weather.addEventListener('click', () => { paused = !paused; updateWeather(); });
reduced.addEventListener('change', () => { paused = reduced.matches; updateWeather(); });
addEventListener('resize',resize);
addEventListener('scroll',updateDepth,{passive:true});
document.addEventListener('visibilitychange',updateWeather);
addEventListener('pagehide', () => { visible=false; updateWeather(); });
addEventListener('pageshow', () => { visible=true; updateWeather(); });
new MutationObserver(updateWeather).observe(dialog,{attributes:true,attributeFilter:['open']});
resize();
updateWeather();

// An open modal is in the browser's top layer, so the confetti must be
// inside it. It can finish falling over the catalog if the drawer closes.
const party = document.getElementById('confetti');
const ink = party.getContext('2d');
const colors = ['#f34649','#ffd466','#ffe9b4','#51d2a4','#a0d8ff'];
let partyId;
dialog.addEventListener('close', () => document.body.append(party));
document.addEventListener('fines-waived', () => {
  if (reduced.matches) return;
  cancelAnimationFrame(partyId);
  (dialog.open ? dialog : document.body).append(party);
  size(party,ink);
  party.hidden = false;
  const pieces = Array.from({length: Math.min(180,width/5+40)}, (_,i) => {
    const side = i%2 ? 1 : -1;
    return {x:width*(side>0 ? .04 : .96), y:height*.72, angle:Math.random()*turn,
      vx:side*(.03+Math.random()*.43)*width, vy:-(.83+Math.random()*.87)*height,
      color:colors[i%colors.length]};
  });
  const start = performance.now();
  function fall(now) {
    const t = (now-start)/1000;
    ink.clearRect(0,0,width,height);
    if (t>2.65 || reduced.matches) { party.hidden = true; return; }
    ink.globalAlpha = Math.min(1, (2.65-t)*2);
    for (const p of pieces) {
      const x = p.x + p.vx*t + Math.sin(t*6+p.angle)*11;
      const y = p.y + p.vy*t + height*.81*t*t;
      if (y>height+10 || y< -10) continue;
      ink.save();
      ink.translate(x,y);
      ink.rotate(p.angle+t*6);
      ink.fillStyle = p.color;
      ink.fillRect(-5,-2,10,5*Math.sin(t*9+p.angle));
      ink.restore();
    }
    partyId = requestAnimationFrame(fall);
  }
  partyId = requestAnimationFrame(fall);
});
})();

