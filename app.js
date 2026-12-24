{
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

let CH = [], BY = {}, LK = {}; // chars, by char, lookalike index
let learned = new Set(store.get('hz-learned', []));
const saveLearned = () => store.set('hz-learned', [...learned]);
const strokeCache = {};

// look-alike index
const LKITEM = {};
LOOKALIKES.forEach((g, gi) => g.items.forEach(it => { (LK[it[0]] ||= []).push(gi); LKITEM[it[0]] ||= it; }));

// ---------- stroke data ----------
function chunkOf(c) { const r = BY[c]?.r; return r ? String(Math.floor((r - 1) / 100)) : 'x'; }
function loadChunk(k) {
  return strokeCache[k] ||= fetch(`strokes/${k}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
}
const loader = (c, onLoad, onErr) => { loadChunk(chunkOf(c)).then(d => d[c] ? onLoad(d[c]) : onErr(new Error('no data'))).catch(onErr); };
function writer(el, c, size, opt = {}) {
  el.innerHTML = '';
  const col = v => { const t = document.createElement('i'); t.style.color = `var(${v})`; document.body.appendChild(t); const c = getComputedStyle(t).color; t.remove(); return c; };
  return HanziWriter.create(el, c, Object.assign({
    width: size, height: size, padding: size * .06, charDataLoader: loader,
    strokeColor: col('--ink'),
    
    outlineColor: 'rgba(128,128,128,.18)', strokeAnimationSpeed: 1.2, delayBetweenStrokes: 180,
    showCharacter: false
  }, opt));
}

// ---------- speech ----------
let zhVoice = null;
function pickVoice() { try { const v = speechSynthesis.getVoices(); zhVoice = v.find(x => /zh[-_]CN/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; } catch {} }
try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch {}
function say(t) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; if (zhVoice) u.voice = zhVoice; u.rate = .8; speechSynthesis.speak(u); } catch {}
}
const SPK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';

// ---------- routing ----------
const VIEWS = ['welcome', 'characters', 'lookalikes', 'grammar', 'review'];
function route() {
  if (typeof closeDrawer === 'function') closeDrawer();
  const h = location.hash.slice(1);
  let v = VIEWS.includes(h) ? h : 'welcome';
  if (h && !VIEWS.includes(h) && document.getElementById(h)?.closest('#v-grammar')) v = 'grammar';
  VIEWS.forEach(x => $('#v-' + x).classList.toggle('on', x === v));
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + v));
  if (VIEWS.includes(h)) window.scrollTo(0, 0);
  else if (h) document.getElementById(h)?.scrollIntoView();
  if (v === 'review' && CH.length) nextCard();
}
addEventListener('hashchange', route);

// ---------- welcome ----------
const PRINCIPLES = [
  ['象形', 'Pictographs', 'xiàngxíng · tượng hình', 'Simplified drawings of real things.', [['日', 'a circle with a dot: the sun'], ['月', 'a crescent moon'], ['山', 'three mountain peaks'], ['木', 'trunk, branches and roots']]],
  ['指事', 'Indicatives', 'zhǐshì · chỉ sự', 'Abstract ideas shown with marks and lines.', [['一', 'one line'], ['二', 'two lines'], ['上', 'a mark above a base line'], ['下', 'a mark below it'], ['本', 'a stroke marking the root of 木']]],
  ['会意', 'Compound ideographs', 'huìyì · hội ý', 'Two or more characters combine into a new idea.', [['明', 'sun 日 + moon 月 = bright'], ['休', 'person 亻 leaning on a tree 木 = rest'], ['林', 'two trees = woods'], ['森', 'three trees = forest']]],
  ['形声', 'Phono‑semantic', 'xíngshēng · hình thanh', 'A meaning part (radical) + a sound part. The engine behind 80–90% of characters.', [['妈', '女 woman + 马 mǎ'], ['河', '氵water + 可 kě (≈hé)'], ['问', '门 mén + 口 mouth'], ['请', '讠speech + 青 qīng']]],
  ['假借', 'Phonetic loans', 'jiǎjiè · giả tá', 'Borrow an existing character for a word that sounds the same.', [['来', 'originally a drawing of wheat; borrowed for lái "to come"'], ['我', 'originally a weapon; borrowed for wǒ "I"']]],
  ['转注', 'Derived cognates', 'zhuǎnzhù · chuyển chú', 'Related characters that share meaning and origin and explain each other.', [['老', 'old'], ['考', 'once also meant "old, aged"; shares the top of 老']]]
];
function renderWelcome() {
  $('#principles').innerHTML = PRINCIPLES.map(([zh, en, rd, d, ex]) => `<div class="pr"><div class="k"><span class="zh">${zh}</span><b>${en}</b></div>
    <p><i>${rd}</i> — ${d}</p><div class="chips">${ex.map(([c, t]) => `<button class="chip" data-c="${c}"><span class="zh">${c}</span>${esc(t)}</button>`).join('')}</div></div>`).join('');
  const fam = [['妈', 'mā', 'mother', '女', 'woman'], ['吗', 'ma', 'question particle', '口', 'mouth'], ['码', 'mǎ', 'code, number', '石', 'stone'], ['骂', 'mà', 'to scold', '吅', 'two mouths'], ['蚂', 'mǎ', 'ant (蚂蚁)', '虫', 'insect']];
  $('#family').innerHTML = fam.map(([c, p, e, r, rn]) => `<button class="eq" data-c="${c}"><span class="zh big">${c}</span><span><b>${p}</b> · ${e}</span><span class="f"><span class="zh" style="color:var(--red);font-size:26px">${r}</span><span class="p">+</span><span class="zh" style="font-size:26px">马</span></span><small>${r} = ${rn} (meaning) · 马 mǎ (sound)</small></button>`).join('');
  const sq = $('#heroSq'); const sz = () => sq.clientWidth || 360;
  const w = writer(sq, '马', sz(), { showOutline: true, strokeAnimationSpeed: .8, delayBetweenLoops: 1600 });
  w.loopCharacterAnimation();
}

// ---------- characters ----------
let level = store.get('hz-level', 0), query = '';
const STAGE_TAGS = [' · Roots', ' · Core'];
function lvlName(i) { return `${i * 100 + 1}–${i * 100 + 100}${STAGE_TAGS[i] || ''}`; }
function renderLevels() {
  const L = [...Array(10)].map((_, i) => `<button data-l="${i}" class="${i === level ? 'on' : ''}">${lvlName(i)}</button>`);
  $('#levels').innerHTML = L.join('');
  $('#rlev').innerHTML = `<option value="all">All learned so far + next</option>` + [...Array(10)].map((_, i) => `<option value="${i}">Characters ${lvlName(i)}</option>`).join('');
  $('#rlev').value = store.get('hz-rlev', '0');
}
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();
function filtered() {
  const q = query.trim();
  if (!q) return CH.slice(level * 100, level * 100 + 100);
  const f = fold(q);
  return CH.filter(c => c.c === q || q.includes(c.c) || fold(c.py) === f || fold(c.hv || '').split(/\s*\/\s*/).includes(f) || (f.length > 2 && fold(c.en).includes(f))).slice(0, 200);
}
function renderGrid() {
  const hide = $('#hideL').checked;
  const list = filtered().filter(c => !(hide && learned.has(c.c)));
  $('#grid').innerHTML = list.length ? list.map(c => `<button class="tile${learned.has(c.c) ? ' learned' : ''}" data-c="${c.c}" aria-label="${c.c} ${esc(c.py)}">
    <span class="rk">${c.r}</span><div class="tzg"><span class="zh">${c.c}</span></div><div class="py">${esc(c.py)}</div><div class="hv">${esc(c.hv || '')}</div></button>`).join('')
    : `<div class="empty">No characters match “${esc(query)}”.</div>`;
  $('#prog').innerHTML = `<b>${learned.size}</b> / ${CH.length} learned`;
  document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', !query && +b.dataset.l === level));
}

// ---------- detail drawer ----------
let curList = [], curIdx = 0, curWriter = null;
const ETY = { pictographic: ['Pictograph', '象形'], ideographic: ['Compound / indicative', '会意 · 指事'], pictophonetic: ['Phono‑semantic', '形声'] };
const IDC = /[⿰-⿿？]/g;
function linkChar(ch) { return (BY[ch] || LKITEM[ch]) ? `<button class="chip" data-c="${ch}"><span class="zh">${ch}</span>${esc(BY[ch]?.py || LKITEM[ch]?.[1] || '')}</button>` : `<span class="chip"><span class="zh">${ch}</span></span>`; }
function openChar(c, list) {
  const d = BY[c]; const li = LKITEM[c];
  if (!d && !li) return;
  curList = list || (d ? CH.map(x => x.c) : [c]); curIdx = Math.max(0, curList.indexOf(c));
  const info = d || { c, py: li[1], hv: li[2], en: li[3], readings: [{ py: li[1], en: li[3] }], ex: [], ety: {}, dec: null };
  const ety = info.ety || {};
  const et = ETY[ety.type];
  let form = '';
  if (et) {
    form = `<div class="form"><b>${et[0]}</b> <span class="zh" style="font-size:16px;color:var(--mute)">${et[1]}</span>`;
    if (ety.type === 'pictophonetic') form += `<div style="margin-top:6px">Meaning part <span class="zh" style="color:var(--red)">${esc(ety.semantic || '?')}</span> + sound part <span class="zh">${esc(ety.phonetic || '?')}</span>${BY[ety.phonetic] ? ` (${esc(BY[ety.phonetic].py)}${BY[ety.phonetic].hv ? ' · ' + esc(BY[ety.phonetic].hv) : ''})` : ''}</div>`;
    if (ety.hint) form += `<div style="margin-top:6px;color:var(--mute)">${esc(ety.hint)}</div>`;
    form += '</div>';
  }
  const parts = [...new Set((info.dec || '').replace(IDC, '').split(''))].filter(x => x && x !== c);
  const lk = (LK[c] || []).map(gi => { const g = LOOKALIKES[gi]; const me = g.items.find(i => i[0] === c);
    return `<div style="margin-bottom:10px"><div class="lk">${g.items.map(i => `<button data-c="${i[0]}" class="${i[0] === c ? 'me' : ''}"><span class="zh">${i[0]}</span><small>${esc(i[1])}</small></button>`).join('')}</div>
    <p style="font-size:14px;margin:8px 0 0">${esc(me[4])} <a href="#lookalikes">All look‑alikes →</a></p></div>`; }).join('');
  $('#dbody').innerHTML = `<div class="dtop">
      <div><div class="tzg" id="dsq"></div><p class="qmsg" id="qmsg"></p></div>
      <div><div class="zh" style="font-size:20px;color:var(--mute)">${d ? '#' + d.r + ' most frequent' : 'Look‑alike'}</div>
        <div class="dpy">${esc(info.py)}</div>
        ${info.hv ? `<div class="dhv">${esc(info.hv)}<small>Hán Việt</small></div>` : ''}
        <p style="margin:10px 0 0">${esc(info.en)}</p>
        <div class="meta">${d ? `<span class="tag"><b>${d.strokes}</b> strokes</span>` : ''}${d?.rad ? `<span class="tag">radical <b class="zh">${esc(d.rad)}</b></span>` : ''}${d?.t ? `<span class="tag">traditional <b class="zh">${esc(d.t)}</b></span>` : ''}</div>
        <div class="dbtns"><button class="btn sm" id="bplay">▶ Strokes</button><button class="btn sm" id="bquiz">✎ Write it</button><button class="btn sm" id="bsay">${SPK} Listen</button>
        ${d ? `<button class="btn sm ${learned.has(c) ? 'pri' : ''}" id="blearn">${learned.has(c) ? '✓ Learned' : 'Mark learned'}</button>` : ''}</div>
      </div></div>
    ${info.readings?.length ? `<div class="sec"><h4>Readings &amp; meanings</h4><div class="read">${info.readings.map(r => `<b>${esc(r.py)}</b><span>${esc(r.en)}</span>`).join('')}</div></div>` : ''}
    ${form || parts.length ? `<div class="sec"><h4>How it's built</h4>${form}${parts.length ? `<div class="parts">${parts.map(linkChar).join('')}</div>` : ''}</div>` : ''}
    ${lk ? `<div class="sec"><h4>Don't confuse — one stroke away</h4>${lk}</div>` : ''}
    ${info.ex?.length ? `<div class="sec"><h4>Common words</h4><div class="words">${info.ex.map(w => `<div class="word"><span class="zh">${[...w.w].map(x => x === c ? `<span style="color:var(--red)">${x}</span>` : x).join('')}</span><span><b>${esc(w.py)}</b><small>${esc(w.en)}</small></span><button class="spk" data-say="${esc(w.w)}" aria-label="Listen">${SPK}</button></div>`).join('')}</div></div>` : ''}`;
  $('#dnav').textContent = curList.length > 1 ? `${curIdx + 1} / ${curList.length}` : '';
  $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false');
  $('#drawer').scrollTop = 0;
  const sq = $('#dsq');
  curWriter = writer(sq, c, sq.clientWidth || 200, Object.assign({ showCharacter: true, showOutline: true }, d?.rad && d.rad !== c && !(LK[c]) ? { radicalColor: getComputedStyle($('.seal')).backgroundColor } : {}));
  $('#bplay').onclick = () => { $('#qmsg').textContent = ''; curWriter.hideCharacter(); curWriter.animateCharacter(); };
  $('#bquiz').onclick = () => {
    $('#qmsg').textContent = 'Draw the strokes in order inside the square.';
    curWriter.quiz({ showHintAfterMisses: 2, onMistake: s => { $('#qmsg').textContent = `Stroke ${s.strokeNum + 1}: not quite — try again.`; },
      onCorrectStroke: s => { $('#qmsg').textContent = `${s.strokeNum + 1} / ${s.strokeNum + 1 + s.strokesRemaining} strokes`; },
      onComplete: s => { $('#qmsg').textContent = s.totalMistakes ? `Done with ${s.totalMistakes} mistake(s).` : 'Perfect! 太好了！'; } });
  };
  $('#bsay').onclick = () => say(c);
  const bl = $('#blearn');
  if (bl) bl.onclick = () => { learned.has(c) ? learned.delete(c) : learned.add(c); saveLearned(); openChar(c, curList); renderGrid(); };
}
function closeDrawer() { $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); }
$('#dclose').onclick = closeDrawer; $('#scrim').onclick = closeDrawer;
$('#dprev').onclick = () => curIdx > 0 && openChar(curList[curIdx - 1], curList);
$('#dnext').onclick = () => curIdx < curList.length - 1 && openChar(curList[curIdx + 1], curList);
addEventListener('keydown', e => {
  if (!$('#drawer').classList.contains('on')) return;
  if (e.key === 'Escape') closeDrawer();
  if (e.key === 'ArrowRight') $('#dnext').click();
  if (e.key === 'ArrowLeft') $('#dprev').click();
});

// global click delegation for any [data-c] and [data-say]
document.addEventListener('click', e => {
  const s = e.target.closest('[data-say]'); if (s) { say(s.dataset.say); return; }
  const t = e.target.closest('[data-c]'); if (!t) return;
  const c = t.dataset.c;
  if (t.classList.contains('tile')) { openChar(c, [...document.querySelectorAll('#grid .tile')].map(x => x.dataset.c)); return; }
  const grp = t.closest('.row,.lk'); if (grp) { openChar(c, [...grp.querySelectorAll('[data-c]')].map(x => x.dataset.c)); return; }
  if (BY[c] || LKITEM[c]) openChar(c);
});
// ---------- look-alikes ----------
function renderGroups() {
  $('#groups').innerHTML = LOOKALIKES.map(g => `<div class="grp"><h3>${esc(g.title)}</h3><p>${esc(g.idea)}</p><div class="row">${g.items.map(([c, p, h, e, df]) =>
    `<button class="lcard" data-c="${c}"><div class="tzg"><span class="zh">${c}</span></div><div><span class="py">${esc(p)}</span><span class="hv">${esc(h)}</span></div><div class="en">${esc(e)}</div><div class="df">${esc(df)}</div></button>`).join('')}</div></div>`).join('');
}

// ---------- grammar ----------
function zhClickable(s) {
  // {..} marks the key part
  let out = '', on = false;
  for (const ch of s) {
    if (ch === '{') { out += '<mark>'; on = true; continue; }
    if (ch === '}') { out += '</mark>'; on = false; continue; }
    out += (BY[ch] || LKITEM[ch]) ? `<span class="c" data-c="${ch}">${ch}</span>` : esc(ch);
  }
  return out;
}
function renderGrammar() {
  $('#toc').innerHTML = GRAMMAR.map((l, i) => `<a href="#${l.id}"><span class="lv">L${l.level}</span>${i + 1}. ${esc(l.title)}</a>`).join('');
  $('#lessons').innerHTML = GRAMMAR.map((l, i) => `<article class="lesson" id="${l.id}"><h3>${i + 1}. ${esc(l.title)}</h3><p>${esc(l.intro)}</p>
    <div class="pat">${esc(l.pattern)}</div>
    <div class="exs">${l.ex.map(([zh, py, en, nt]) => `<div class="ex"><div class="zh">${zhClickable(zh)}</div><button class="spk" data-say="${esc(zh.replace(/[{}]/g, ''))}" aria-label="Listen">${SPK}</button><div><div class="py">${esc(py)}</div><div class="en">${esc(en)}</div></div>${nt ? `<div class="nt">${esc(nt)}</div>` : ''}</div>`).join('')}</div>
    ${l.special?.length ? `<div class="special"><b>Special cases &amp; traps</b><ul>${l.special.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}</article>`).join('');
}

// ---------- review ----------
let rcur = null;
function pool() {
  const v = $('#rlev').value; const only = $('#ronly').checked;
  let P;
  if (v === 'all') { const firstNew = CH.findIndex(c => !learned.has(c.c)); P = CH.slice(0, Math.max(10, firstNew + 10)); }
  else P = CH.slice(+v * 100, +v * 100 + 100);
  return only ? P.filter(c => !learned.has(c.c)) : P;
}
function nextCard() {
  const P = pool();
  $('#card').classList.remove('flip'); $('#rflip').textContent = 'Show answer';
  if (!P.length) { rcur = null; $('#rc').textContent = '✓'; $('#rstat').textContent = 'Everything in this set is learned. Pick another level or untick "Only unlearned".'; return; }
  let n; do { n = P[Math.floor(Math.random() * P.length)]; } while (P.length > 1 && n === rcur);
  rcur = n;
  $('#rc').textContent = n.c; $('#rp').textContent = n.py; $('#rh').textContent = n.hv || ''; $('#re').textContent = n.en;
  $('#rstat').textContent = `${P.length} card(s) left in this set · ${learned.size} learned overall`;
}
$('#rflip').onclick = () => { if (!rcur) return; const f = $('#card').classList.toggle('flip'); $('#rflip').textContent = f ? 'Hide answer' : 'Show answer'; if (f) say(rcur.c); };
$('#card').onclick = () => $('#rflip').click();
$('#ragain').onclick = nextCard;
$('#rgot').onclick = () => { if (rcur) { learned.add(rcur.c); saveLearned(); renderGrid(); } nextCard(); };
$('#rmore').onclick = () => rcur && openChar(rcur.c);
$('#rlev').onchange = () => { store.set('hz-rlev', $('#rlev').value); nextCard(); };
$('#ronly').onchange = nextCard;
addEventListener('keydown', e => {
  if (!$('#v-review').classList.contains('on') || $('#drawer').classList.contains('on') || e.target.matches('input,select')) return;
  if (e.key === ' ') { e.preventDefault(); $('#rflip').click(); }
  if (e.key === 'ArrowRight' || e.key === 'Enter') $('#rgot').click();
  if (e.key === 'ArrowLeft') $('#ragain').click();
});

// ---------- events ----------
$('#levels').onclick = e => { const b = e.target.closest('button'); if (!b) return; level = +b.dataset.l; store.set('hz-level', level); query = ''; $('#q').value = ''; renderGrid(); };
$('#q').oninput = e => { query = e.target.value; renderGrid(); };
const hvPref = store.get('hz-hv', true); $('#hvOn').checked = hvPref; document.body.classList.toggle('hide-hv', !hvPref);
$('#hvOn').onchange = e => { store.set('hz-hv', e.target.checked); document.body.classList.toggle('hide-hv', !e.target.checked); };
$('#hideL').onchange = renderGrid;

// ---------- boot ----------
renderGroups(); route();
fetch('data/chars.json').then(r => r.json()).then(d => {
  CH = d; d.forEach(c => BY[c.c] = c);
  renderLevels(); renderGrid(); renderGrammar(); renderWelcome(); route();
}).catch(err => { $('#grid').innerHTML = `<div class="empty">Could not load character data (${esc(err.message)}).</div>`; renderGrammar(); renderWelcome(); });
}
