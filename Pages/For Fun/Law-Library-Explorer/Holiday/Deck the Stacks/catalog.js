(() => {
'use strict';

const verses = [
  {title: "The Centennial",
    lyrics: "A hundred years! We threw a bash,\nWe moved the stacks to make a splash.\nWe filled the third floor up with cheer,\nThen put the stacks back, never fear.",
    fact: "<b>Candles on the cake:</b> 100. <b>Fire alarms set off:</b> 0. We counted twice."},
  {title: "The LibCabinet",
    lyrics: "We moved reserves behind the glass,\nRight in time for the start of class.\nA tap, a click, the door swings wide,\nYour Bluebook's waiting there inside.",
    fact: "<b>Times someone tapped the wrong door:</b> 312. The cabinet stayed polite every time."},
  {title: "The mailroom",
    lyrics: "The mailroom changed; we took the call,\nThe bell got passed around all fall.\nEach Friday, when its shift was done,\nBack to its cubby it would run.",
    fact: "<b>Times the mailroom bell was passed:</b> 47. <b>Times it found its own way home:</b> all of them."},
  {title: "Goodbye, Webex",
    lyrics: "We waved to Webex, said goodbye,\nOur Teams calls seemed to multiply.\nFrom class to panel, screen to screen,\n“You're still on mute” stayed evergreen.",
    fact: "<b>Times “you're still on mute” was said:</b> 1,212. <b>First sentences of a call anyone heard:</b> 3."},
  {title: "Check the cite",
    lyrics: "We welcomed Harvey late this fall,\nIt had an answer for us all.\nIt found a case; we checked the cite.\nBlue links alone don't make it right.",
    fact: "<b>Answers given with total confidence:</b> all of them. <b>Cites we checked anyway:</b> also all of them."},
  {title: "The heatmap",
    lyrics: "We counted seats on every floor,\nAnd mapped where people sat, and more.\nThe heatmap showed in glowing red,\n“The outlets matter most,” it said.",
    fact: "<b>Most popular seat in the building:</b> whichever one is next to an outlet. <b>Runner-up:</b> the one next to the other outlet."},
  {title: "The UConn budget",
    lyrics: "The UConn budget took a bite,\nWe still kept watch on finals night.\nWe stretched each dollar, made it last,\nThen watched the snack tray empty fast.",
    fact: "<b>Half-life of a finals snack tray:</b> 11 minutes. <b>Granola bars left at the end:</b> 1, the raisin one."},
  {title: "Closing time",
    lyrics: "We've swept five floors and checked each chair,\nAnd yes, the puzzle's still right there.\nFrom those who opened to those here,\nI'm glad I worked with you this year.",
    fact: "<b>Floors swept:</b> 5. <b>Chairs checked:</b> all of them. <b>Puzzle pieces still missing:</b> 1. Suspects: everyone."}
];
const labels = ['Centennial', 'LibCabinet', 'Mailroom', 'Goodbye Webex',
  'Check the Cite', 'Heatmap', 'UConn Budget', 'Closing Time'];
const $ = id => document.getElementById(id);
const grid = $('grid');
const dialog = $('ov');
const clip = $('clip');
const full = $('fullv');
const bell = $('bell');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const number = n => String(n).padStart(2,'0');

// Source rectangles in cabinet.webp. On phones the two outer columns are
// joined at x=495, and the second pair of rows starts 563 pixels lower.
const columns = [[98,389], [504,376], [899,378], [1296,381]];
const rows = [[220,261], [500,272]];
function coords(i, mobile) {
  const col = mobile ? (i % 2) * 3 : i % 4;
  const row = Math.floor(i / (mobile ? 2 : 4)) % 2;
  const [x,w] = columns[col], [y,h] = rows[row];
  const p = mobile ? '--m' : '--d';
  return p+'x:'+x+';'+p+'w:'+w+';'+p+'y:'+y+';'+p+'h:'+h+';';
}
const star = '<svg class="star" aria-hidden="true"><use href="#star"/></svg>';
$('stars').innerHTML = $('mini-stars').innerHTML = star.repeat(verses.length);
const drawers = verses.map((v, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'drawer';
  btn.style.cssText = coords(i,false) + coords(i,true)
    + '--cut:' + (i % 2 ? 791 : 0) + ';--shift:' + (i > 3 ? 563 : 0);
  btn.setAttribute('aria-haspopup','dialog');
  btn.setAttribute('aria-controls','ov');
  btn.innerHTML = `<span class="face">
    <span class="label"><span class="number">${number(i+1)}</span><span class="subject">${labels[i]}</span></span>
    <span class="bookmark"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg></span>
  </span>`;
  btn.addEventListener('click', () => openDrawer(i));
  grid.append(btn);
  return btn;
});

// Retain opened drawers from the original edition, even in a different order.
const key = 'dts-opened';
function readOpened() {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(list)) return list.filter(i => Number.isInteger(i) && i >= 0 && i < verses.length);
  } catch { /* Storage can be disabled. The in-memory set still works. */ }
  return [];
}
const opened = new Set(readOpened());
function updateCatalog() {
  const done = opened.size === verses.length;
  drawers.forEach((btn,i) => {
    const seen = opened.has(i);
    btn.classList.toggle('opened',seen);
    btn.setAttribute('aria-label', 'Drawer ' + (i+1) + ', ' + labels[i] + (seen ? ', opened' : ''));
    $('stars').children[i].classList.toggle('lit',seen);
    $('mini-stars').children[i].classList.toggle('lit',seen);
  });
  $('status').innerHTML = '<b>' + opened.size + '</b> of <b>' + verses.length + '</b> drawers opened';
  if (opened.size) $('aside').textContent = done
    ? 'You are now the most festive person in the building.'
    : 'Keep going, the card catalog believes in you.';
  $('waived').hidden = !done;
}
updateCatalog();
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  for (const i of readOpened()) opened.add(i);
  updateCatalog();
});

function animate(element, frames, duration) {
  if (motion.matches || !element.animate) return;
  element.getAnimations().forEach(animation => animation.cancel());
  element.animate(frames, {duration, easing:'cubic-bezier(.18,.8,.28,1)'});
}
function imprint(element) {
  animate(element, [
    {scale:1.55, opacity:0, offset:0},
    {scale:.95, opacity:1, offset:.65},
    {scale:1, opacity:1}
  ], 320);
}
function celebrate() {
  document.dispatchEvent(new Event('fines-waived'));
}
function setReplay() {
  $('waived').disabled = motion.matches;
  $('waived').title = motion.matches ? '' : 'Celebrate again';
}
motion.addEventListener('change', setReplay);
setReplay();
$('waived').addEventListener('click', () => {
  imprint($('waived'));
  celebrate();
});

function play(video) {
  // Keep play inside the original gesture for mobile browsers. Native
  // controls remain available if a browser refuses to start automatically.
  video.play().catch(() => {
    if (video === full && video.paused && !video.error) restorePoster();
  });
}
for (const vid of [clip,full]) {
  const message = vid.parentElement.querySelector('.media-error');
  vid.addEventListener('error', () => {
    message.hidden = false;
    if (vid === full) $('playall').hidden = true;
  });
  vid.addEventListener('loadeddata', () => { message.hidden = true; });
}

let cur = 0;
let opener;
const panel = dialog.querySelector('.panel');

// In seconds, measured from the gold sing-along text in the supplied clips.
// The gaps are the fa-la-las. Verse 1 includes the opening titles.
const cues = [
  [9.23,11.57, 13.87,16.13, 18.43,20.70, 23.00,25.23],
  [ .27, 2.50,  4.87, 7.13,  9.47,11.70, 14.00,16.23],
  [ .23, 2.60,  5.03, 7.10,  9.47,11.70, 14.03,16.20],
  [ .37, 2.67,  4.93, 7.00,  9.43,11.77, 14.03,16.23],
  [ .33, 2.53,  5.00, 7.00,  9.53,11.67, 14.03,16.33],
  [ .27, 2.47,  4.90, 7.03,  9.50,11.67, 14.00,16.27],
  [ .27, 2.37,  4.90, 7.13,  9.53,11.67, 14.17,16.37],
  [ .27, 2.67,  5.00, 7.30,  9.60,11.83, 14.23,16.50]
];
const lyrics = $('plyr');
function writeLyrics(index) {
  lyrics.replaceChildren();
  lyrics.classList.toggle('closing', index === 7);
  verses[index].lyrics.split('\n').forEach((line,i) => {
    const span = document.createElement('span');
    span.textContent = line;
    if (i) lyrics.append('\n');
    lyrics.append(span);
  });
}
// The media clock handles pauses, seeking and playback speed without a timer.
const timing = window.VTTCue && clip.addTextTrack?.('metadata', 'Sing-along');
if (timing) {
  timing.mode = 'hidden';
  timing.addEventListener('cuechange', () => {
    const active = timing.activeCues?.[0]?.text;
    Array.from(lyrics.children).forEach((line,i) => line.classList.toggle('singing', String(i) === active));
  });
  clip.addEventListener('loadedmetadata', () => {
    for (const cue of Array.from(timing.cues || [])) timing.removeCue(cue);
    const times = cues[cur];
    for (let n=0; n<times.length; n+=2) {
      timing.addCue(new VTTCue(times[n], times[n+1], String(n/2)));
    }
  });
}

function showVerse(index) {
  cur = (index + verses.length) % verses.length;
  const verse = verses[cur];
  $('position').innerHTML = 'Drawer <span>' + number(cur+1) + ' of ' + number(verses.length) + '</span>';
  $('ptitle').textContent = verse.title;
  writeLyrics(cur);
  $('pfact').innerHTML = verse.fact;
  $('pdue').textContent = cur === 7 ? 'DUE BACK: NEVER' : 'DUE DEC 25';
  bell.hidden = cur !== 2;
  bell.querySelector('span').textContent = 'Ring the mailroom bell';
  $('prev').title = labels[(cur + verses.length - 1) % verses.length];
  $('next').title = labels[(cur+1) % verses.length];

  const first = !opened.has(cur);
  opened.add(cur);
  if (first) {
    try { localStorage.setItem(key, JSON.stringify([...opened])); } catch { /* Private browsing */ }
    updateCatalog();
  }

  panel.querySelector('.media-error').hidden = true;
  clip.setAttribute('aria-label','Verse ' + (cur + 1) + ', ' + verse.title);
  clip.poster = 'clips/poster' + (cur+1) + '.jpg';
  clip.src = $('clip-link').href = 'clips/verse' + (cur+1) + '.mp4';
  if (!dialog.open) dialog.showModal();
  panel.querySelector('.panel-main').scrollTop = 0;
  play(clip);

  if (first && opened.size === verses.length) {
    $('reward').hidden = false;
    imprint($('reward'));
    celebrate();
  }
}

function openDrawer(i) {
  opener = drawers[i];
  full.pause();
  opener.classList.add('pulling');
  const box = opener.getBoundingClientRect();
  showVerse(i);
  // The player unfolds from the chosen drawer, not a fixed screen position.
  const bounds = panel.getBoundingClientRect();
  panel.style.transformOrigin = (box.left+box.width/2-bounds.left) + 'px ' + (box.top+box.height/2-bounds.top) + 'px';
  animate(panel, [{transform:'scale(.72)',opacity:0}, {transform:'scale(1)',opacity:1}], 340);
  animate(panel.querySelector('.index-card'), [
    {translate:'0 14%', rotate:'-3deg'}, {translate:'0 0', rotate:'0deg'}
  ], 410);
}
function step(direction) {
  showVerse(cur+direction);
  animate(panel.querySelector('.index-card'), [
    {translate:(direction*5)+'% 0', opacity:.65}, {translate:'0 0',opacity:1}
  ], 230);
}
function closeDrawer() {
  clip.pause();
  dialog.close();
}
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  clip.pause();
  $('reward').hidden = true;
  opener?.classList.remove('pulling');
  opener?.focus({preventScroll:true});
  if (opened.size === verses.length) imprint($('waived'));
});
$('close').addEventListener('click', closeDrawer);
$('prev').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
dialog.addEventListener('click', event => { if (event.target === dialog) closeDrawer(); });
dialog.addEventListener('keydown', event => {
  if (event.target === clip || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    if (event.target === bell) $('close').focus();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

// Show a single play control on the poster, then hand off to the native player.
function restorePoster() {
  full.controls = false;
  $('playall').hidden = false;
}
function playFull() {
  full.controls = true;
  $('playall').hidden = true;
  if (full.ended) full.currentTime = 0;
  play(full);
  full.focus({preventScroll:true});
}
restorePoster();
$('playall').addEventListener('click', playFull);
$('whole').addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  playFull();
  full.scrollIntoView({behavior:motion.matches ? 'instant' : 'smooth', block:'center'});
});
full.addEventListener('ended', restorePoster);
full.addEventListener('play', () => {
  full.controls = true;
  $('playall').hidden = true;
  clip.pause();
});
full.addEventListener('click', () => { if (!full.controls) playFull(); });

function shepardize() {
  $('shep').hidden = true;
  const stamp = $('stampL');
  stamp.hidden = false;
  stamp.focus({preventScroll:true});
  imprint(stamp);
}
$('shep').addEventListener('click', shepardize);
$('stampL').addEventListener('click', shepardize);

// An actual short bell tone, synthesized only in response to the bell button.
let audio;
bell.addEventListener('click', () => {
  bell.querySelector('span').textContent = 'Ding! It ran back to its cubby.';
  animate(bell.querySelector('.icon'),[
    {rotate:'-22deg'}, {rotate:'20deg'}, {rotate:'-12deg'}, {rotate:'8deg'}, {rotate:'0deg'}
  ], 520);
  if (clip.muted || clip.volume === 0) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const now = audio.currentTime;
    [1318, 1976, 2637].forEach((frequency,i) => {
      const tone = audio.createOscillator(), level = audio.createGain();
      tone.frequency.value = frequency;
      level.gain.setValueAtTime(.0001, now);
      level.gain.exponentialRampToValueAtTime(Math.max(.0001, .2 * clip.volume / (i+1)), now+.008);
      level.gain.exponentialRampToValueAtTime(.0001, now+1.6);
      tone.connect(level).connect(audio.destination);
      tone.start(now);
      tone.stop(now+1.7);
    });
  } catch { /* The written ding is available without Web Audio. */ }
});

let taps = 0, resetTaps, hushTimer;
$('title').addEventListener('click', () => {
  clearTimeout(resetTaps);
  resetTaps = setTimeout(() => taps = 0, 1200);
  if (++taps < 3) return;
  taps = 0;
  const hush = $('shh');
  hush.textContent = 'Shhh!';
  animate(hush, [{scale:.6,opacity:0},{scale:1,opacity:1,offset:.24},
    {scale:1,opacity:1,offset:.81},{scale:1,opacity:0}], 1400);
  clearTimeout(hushTimer);
  hushTimer = setTimeout(() => hush.textContent = '', 1400);
});
})();

