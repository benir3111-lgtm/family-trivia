'use strict';
// טריוויה משפחתית · דף המנחה: הכנה, קליפ, קבוצות, שליחה למשפחה והצגה על המסך

/* ---------- שמירה במכשיר ---------- */
const DB = {
  _p: null,
  open() {
    return this._p ||= new Promise((res, rej) => {
      const r = indexedDB.open('family-trivia', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async get(k) {
    const db = await this.open();
    return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  },
  async set(k, v) {
    const db = await this.open();
    return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  },
  async del(k) {
    const db = await this.open();
    return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  }
};

let S = null;
const UI = { tab: 'q', search: '' };
let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => DB.set('state', S).catch(() => toast('לא הצלחתי לשמור. ייתכן שהזיכרון בדפדפן מלא.')), 120);
}

const TEAM_DEFAULTS = [
  { name: 'הצהובים', color: '#F9B914' },
  { name: 'הטורקיז', color: '#19ABBA' },
  { name: 'הוורודים', color: '#FF6B8B' },
  { name: 'הירוקים', color: '#4ADE80' }
];

function randomSecret() {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return [...a].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function demoQuestions() {
  const d = (text, answers, correct, type = 'one') => ({ id: uid(), text, answers, correct, type, image: null, sender: 'דוגמה', demo: true });
  return [
    d('כמה נרות מדליקים בכל שמונת ימי חנוכה, כולל השמש?', ['44', '36', '52', '40'], 0),
    d('מה כתוב על הסביבון בישראל?', ['נס גדול היה פה', 'נס גדול היה שם', 'נר גדול היה פה', 'נס קטן היה פה'], 0),
    d('מה הכי חשוב בסופגנייה טובה?', ['הריבה', 'אבקת הסוכר', 'שהיא עוד חמה', 'שיש עוד אחת'], 0, 'poll'),
    d('מה עושים בערב חנוכה משפחתי?', ['מדליקים נרות', 'אוכלים סופגניות', 'מסובבים סביבון', 'משחקים בטריוויה'], 0, 'all')
  ];
}

function defaults() {
  return {
    v: 1,
    settings: { family: 'הרמן', points: 10, timer: 20, secret: randomSecret(), code: '' },
    teamCount: 4,
    teams: TEAM_DEFAULTS.map(t => ({ ...t })),
    questions: demoQuestions(),
    clip: [],
    imported: [],
    hasMusic: false,
    musicName: '',
    game: null
  };
}

const teamsOn = () => S.teams.slice(0, S.teamCount);

/* ---------- ציור הדף ---------- */
const TABS = { q: ['list', 'שאלות'], clip: ['image', 'קליפ'], teams: ['users', 'קבוצות'], invite: ['send', 'למשפחה'], settings: ['sliders', 'הגדרות'] };

function render() {
  $('#famTitle').textContent = familyTitle(S.settings.family);
  document.title = `הטריוויה של ${familyTitle(S.settings.family)}`;
  const startBtn = $('[data-act="start"]');
  const inGame = S.game && S.game.scene !== 'title';
  startBtn.innerHTML = `${ic('play')} ${inGame ? 'להמשיך את הערב' : 'להתחיל את הערב'}`;
  $$('.tabs button').forEach(b => {
    const [icon, label] = TABS[b.dataset.tab];
    b.innerHTML = `${ic(icon)}<span>${label}</span>`;
    b.classList.toggle('on', b.dataset.tab === UI.tab);
    b.setAttribute('aria-current', b.dataset.tab === UI.tab ? 'page' : 'false');
  });
  const v = $('#view');
  v.innerHTML = ({ q: viewQuestions, clip: viewClip, teams: viewTeams, invite: viewInvite, settings: viewSettings })[UI.tab]();
  if (UI.tab === 'q') renderQList();
  if (UI.tab === 'clip') paintClipImages();
}

/* ----- שאלות ----- */
function viewQuestions() {
  const n = S.questions.length;
  const fam = S.questions.filter(q => q.remoteId).length;
  const demo = S.questions.filter(q => q.demo).length;
  return `
  <section class="head-row">
    <div><h2>השאלות</h2><p class="muted">${n} שאלות${fam ? ` · ${fam} מהמשפחה` : ''}</p></div>
    <button class="btn blue" type="button" data-act="pull">${ic('cloud')} קבלת השאלות מהמשפחה</button>
  </section>
  ${demo ? `<div class="note">${ic('info')}<div><b>יש כאן ${demo} שאלות לדוגמה</b>, כדי שתוכל לנסות את המשחק כבר עכשיו. כשהשאלות של המשפחה מגיעות, אפשר למחוק אותן.<br><button class="btn line" type="button" data-act="delDemo">מחיקת שאלות הדוגמה</button></div></div>` : ''}
  <div class="search">${ic('search')}<input id="search" type="search" placeholder="חיפוש שאלה, תשובה או שם" value="${esc(UI.search)}" aria-label="חיפוש"></div>
  <div class="list" id="qlist"></div>
  <button class="fab" type="button" data-act="addQ" aria-label="שאלה חדשה">${ic('plus')}</button>`;
}

function renderQList() {
  const box = $('#qlist');
  if (!box) return;
  const term = UI.search.trim();
  const items = S.questions.map((q, i) => ({ q, i })).filter(({ q }) => !term || `${q.text} ${q.answers.join(' ')} ${q.sender || ''}`.includes(term));
  if (!S.questions.length) {
    box.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>עוד אין שאלות</h3><p>כותבים שאלה ראשונה, או שולחים למשפחה קישור כדי שכולם ישלחו.</p><div class="btn-row" style="justify-content:center"><button class="btn gold" type="button" data-act="addQ">${ic('plus')} שאלה ראשונה</button><button class="btn line" type="button" data-tab-go="invite">${ic('send')} שליחה למשפחה</button></div></div>`;
    return;
  }
  if (!items.length) { box.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>לא מצאתי</h3><p>אין שאלה עם "${esc(term)}".</p></div>`; return; }
  box.innerHTML = items.map(({ q, i }) => {
    const ansLine = q.type === 'one' ? `תשובה נכונה: <b>${esc(q.answers[q.correct])}</b>` : q.type === 'all' ? '<b>כל התשובות נכונות</b>' : 'שאלת סקר, אין תשובה נכונה';
    return `<article class="qcard" data-id="${q.id}">
      <div class="qnum">${i + 1}</div>
      <div>
        <div class="qmeta">${q.sender ? `<span class="chip ${q.demo ? 'gray' : q.remoteId ? 'turq' : ''}">${q.demo ? 'דוגמה' : 'מאת ' + esc(q.sender)}</span>` : ''}${q.type !== 'one' ? `<span class="chip gold">${TYPES[q.type]}</span>` : ''}</div>
        <h3>${esc(q.text)}</h3>
        <p class="qans">${ansLine}</p>
      </div>
      ${q.image ? `<img class="qthumb" alt="" data-img="${q.id}">` : '<span></span>'}
      <div class="qtools">
        <button class="icon-btn" type="button" data-act="moveQ" data-dir="-1" aria-label="להזיז למעלה" ${i === 0 ? 'disabled' : ''}>${ic('up')}</button>
        <button class="icon-btn" type="button" data-act="moveQ" data-dir="1" aria-label="להזיז למטה" ${i === S.questions.length - 1 ? 'disabled' : ''}>${ic('down')}</button>
        <button class="icon-btn" type="button" data-act="editQ" aria-label="עריכה">${ic('edit')}</button>
        <button class="icon-btn red" type="button" data-act="delQ" aria-label="מחיקה">${ic('trash')}</button>
      </div>
    </article>`;
  }).join('');
  $$('[data-img]', box).forEach(img => { const q = S.questions.find(x => x.id === img.dataset.img); if (q) img.src = q.image; });
}

function openQuestion(id) {
  const q = S.questions.find(x => x.id === id) || { type: 'one', correct: 0, answers: [], text: '', sender: '', image: null };
  let image = q.image || null;
  const sh = openSheet(`
    <form class="form" id="qform" novalidate>
      <h2>${id ? 'עריכת שאלה' : 'שאלה חדשה'}</h2>
      ${questionFields(q)}
      <div class="field"><span class="lbl">תמונה לשאלה <span class="hint">(לא חובה)</span></span>
        <div class="imgpick" id="imgpick"></div>
      </div>
      <label>מי שאל <span class="hint">השם שיופיע על המסך</span><input name="sender" maxlength="40" value="${esc(q.demo ? '' : q.sender || '')}" placeholder="למשל: סבתא רותי"></label>
      <p class="err" id="qerr" style="color:var(--red);font-weight:700"></p>
      <div class="sheet-foot"><button class="btn gold big" type="submit">${ic('check')} שמירה</button></div>
    </form>`);
  const form = $('#qform', sh);
  const fields = wireQuestionFields(form, q);
  const paintImg = () => {
    $('#imgpick', sh).innerHTML = image
      ? `<img alt="" id="qimg"><button class="btn line" type="button" id="rmImg">${ic('trash')} הסרה</button>`
      : `<span class="btn line filebtn">${ic('image')} הוספת תמונה<input type="file" accept="image/*" id="qfile"></span>`;
    if (image) { $('#qimg', sh).src = image; $('#rmImg', sh).onclick = () => { image = null; paintImg(); }; }
    else $('#qfile', sh).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { image = await readImage(f); paintImg(); } catch { toast('לא הצלחתי לפתוח את התמונה'); }
    };
  };
  paintImg();
  form.onsubmit = e => {
    e.preventDefault();
    const r = fields.read();
    if (r.error) { $('#qerr', sh).textContent = r.error; return; }
    const sender = form.sender.value.trim();
    if (id) {
      Object.assign(q, r, { image, sender, demo: false });
    } else {
      S.questions.push({ id: uid(), ...r, image, sender });
    }
    save(); closeSheet(); render();
    toast(id ? 'השאלה עודכנה' : 'השאלה נוספה');
  };
}

async function pullFromFamily(btn) {
  if (!cloudReady()) return toast('החיבור לענן עוד לא הוגדר');
  if (btn) { btn.disabled = true; btn.dataset.label = btn.innerHTML; btn.innerHTML = 'בודק...'; }
  try {
    const rows = await cloud('rpc/trivia_get', { secret: S.settings.secret }) || [];
    let nq = 0, nc = 0;
    for (const r of rows) {
      if (S.imported.includes(r.id)) continue;
      S.imported.push(r.id);
      const sender = String(r.sender || '').slice(0, 60);
      if (r.qtype === 'clip') {
        if (!r.image) continue;
        S.clip.push({ id: uid(), image: r.image, caption: String(r.question || '').slice(0, 140), effect: ['zoom', 'slide', 'bubble', 'type'][S.clip.length % 4], part: 'open', sender });
        nc++;
      } else {
        const answers = Array.isArray(r.answers) ? r.answers.map(a => String(a).slice(0, 80)).filter(Boolean).slice(0, 4) : [];
        if (answers.length < 2 || !r.question) continue;
        const type = TYPES[r.qtype] ? r.qtype : 'one';
        S.questions.push({ id: uid(), text: String(r.question).slice(0, 300), answers, correct: Math.min(Math.max(+r.correct || 0, 0), answers.length - 1), type, image: r.image || null, sender, remoteId: r.id });
        nq++;
      }
    }
    S.lastPull = Date.now();
    S.remoteTotal = rows.length;
    save(); render();
    if (nq || nc) toast(`נכנסו ${nq} שאלות${nc ? ` ו-${nc} תמונות לקליפ` : ''} חדשות`);
    else toast(rows.length ? 'אין משהו חדש מאז הבדיקה הקודמת' : 'עוד לא הגיע כלום מהמשפחה');
  } catch (e) {
    console.error(e);
    toast('לא הצלחתי להתחבר. כדאי לבדוק את האינטרנט ולנסות שוב.');
    if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
  }
}

/* ----- קליפ ----- */
const EFFECTS = { zoom: 'התקרבות', slide: 'החלקה', bubble: 'בועת קומיקס', type: 'מכונת כתיבה' };
function viewClip() {
  const open = S.clip.filter(c => c.part === 'open').length, close = S.clip.length - open;
  return `
  <section class="head-row">
    <div><h2>הקליפ</h2><p class="muted">תמונות עם משפט על כל אחת, ומוזיקה. הקליפ פותח את הערב, ותמונות שמסומנות "סיום" סוגרות אותו.</p></div>
    <div class="btn-row">
      <span class="btn gold filebtn">${ic('plus')} הוספת תמונות<input type="file" accept="image/*" multiple id="clipFiles"></span>
      ${open ? `<button class="btn blue" type="button" data-act="playClip" data-part="open">${ic('play')} קליפ פתיחה</button>` : ''}
      ${close ? `<button class="btn blue" type="button" data-act="playClip" data-part="close">${ic('play')} קליפ סיום</button>` : ''}
    </div>
  </section>
  <div class="card" style="margin-bottom:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between">
    <div style="display:flex;gap:12px;align-items:center">${ic('music')}<div><b>מוזיקה</b><div class="muted">${S.hasMusic ? 'השיר שבחרת: ' + esc(S.musicName) : 'מנגינה חגיגית שמובנית במשחק'}</div></div></div>
    <div class="btn-row">
      <span class="btn line filebtn">${ic('upload')} שיר מהמכשיר<input type="file" accept="audio/*" id="musicFile"></span>
      ${S.hasMusic ? `<button class="btn line" type="button" data-act="rmMusic">חזרה למנגינה המובנית</button>` : ''}
    </div>
  </div>
  ${S.clip.length ? `<div class="clip-grid">${S.clip.map((c, i) => `
    <article class="citem" data-cid="${c.id}">
      <div class="pic"><img alt="" data-cimg="${c.id}"><span class="num">${i + 1}</span>${c.sender ? `<span class="by">מאת ${esc(c.sender)}</span>` : ''}</div>
      <div class="body">
        <textarea data-cap="${c.id}" maxlength="140" placeholder="משפט על התמונה, למשל: סבא בטיול לאילת, 1998">${esc(c.caption || '')}</textarea>
        <div class="seg" data-fx="${c.id}">${Object.entries(EFFECTS).map(([k, v]) => `<button type="button" data-v="${k}" class="${c.effect === k ? 'on' : ''}">${v}</button>`).join('')}</div>
        <div class="row">
          <div class="seg" data-part="${c.id}"><button type="button" data-v="open" class="${c.part === 'open' ? 'on' : ''}">פתיחה</button><button type="button" data-v="close" class="${c.part === 'close' ? 'on' : ''}">סיום</button></div>
          <div style="display:flex;gap:6px">
            <button class="icon-btn" type="button" data-act="moveC" data-dir="-1" aria-label="להזיז קודם" ${i === 0 ? 'disabled' : ''}>${ic('back')}</button>
            <button class="icon-btn" type="button" data-act="moveC" data-dir="1" aria-label="להזיז אחר כך" ${i === S.clip.length - 1 ? 'disabled' : ''}>${ic('next')}</button>
            <button class="icon-btn red" type="button" data-act="delC" aria-label="מחיקה">${ic('trash')}</button>
          </div>
        </div>
      </div>
    </article>`).join('')}</div>`
    : `<div class="empty"><h3>עוד אין תמונות בקליפ</h3><p>מוסיפים תמונות משפחתיות, כותבים משפט על כל אחת, והקליפ מוכן. גם המשפחה יכולה לשלוח תמונות בקישור.</p><span class="btn gold filebtn">${ic('plus')} הוספת תמונות<input type="file" accept="image/*" multiple data-clipfiles></span></div>`}`;
}
function paintClipImages() {
  $$('[data-cimg]').forEach(img => { const c = S.clip.find(x => x.id === img.dataset.cimg); if (c) img.src = c.image; });
}
async function addClipFiles(files) {
  if (!files.length) return;
  toast('מכין את התמונות...');
  let n = 0;
  for (const f of files) {
    try {
      const image = await readImage(f, 1600, 0.82);
      S.clip.push({ id: uid(), image, caption: '', effect: ['zoom', 'slide', 'bubble', 'type'][S.clip.length % 4], part: 'open', sender: '' });
      n++;
    } catch { /* קובץ שאינו תמונה */ }
  }
  save(); render();
  toast(n ? `נוספו ${n} תמונות. עכשיו כותבים משפט על כל אחת.` : 'לא הצלחתי לפתוח את הקבצים');
}

/* ----- קבוצות ----- */
function viewTeams() {
  const seg = (key, opts, suffix) => `<div class="seg" data-set="${key}">${opts.map(o => `<button type="button" data-v="${o}" class="${S.settings[key] === o ? 'on' : ''}">${o} ${suffix}</button>`).join('')}</div>`;
  return `
  <section class="head-row"><div><h2>הקבוצות</h2><p class="muted">מחלקים את כולם לקבוצות. כל קבוצה מקבלת צבע, ועונה יחד.</p></div></section>
  <div class="card">
    <h3>כמה קבוצות?</h3>
    <div class="seg" data-act-seg="teamCount">${[2, 3, 4].map(n => `<button type="button" data-v="${n}" class="${S.teamCount === n ? 'on' : ''}">${n} קבוצות</button>`).join('')}</div>
  </div>
  <div class="teams" style="margin-top:14px">${teamsOn().map((t, i) => `
    <div class="team"><span class="dot" style="background:${t.color}"></span><label style="flex:1;font-weight:400"><span class="hint">שם הקבוצה</span><input data-team="${i}" maxlength="24" value="${esc(t.name)}"></label></div>`).join('')}
  </div>
  <div class="card" style="margin-top:14px">
    <h3>חוקי המשחק</h3>
    <div class="field" style="margin-top:10px"><span class="lbl">נקודות לכל תשובה נכונה</span>${seg('points', [5, 10, 20], 'נקודות')}</div>
    <div class="field" style="margin-top:16px"><span class="lbl">שעון לשאלות קשות</span>${seg('timer', [10, 20, 30], 'שניות')}<span class="hint">השעון מופעל רק כשלוחצים עליו בזמן המשחק, או במקש T.</span></div>
  </div>`;
}

/* ----- שליחה למשפחה ----- */
function inviteLink() {
  let base = CFG.siteUrl || '';
  if (!base && /^https?:/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname)) base = location.href.replace(/[^/]*([?#].*)?$/, '');
  if (!base || !S.settings.code) return '';
  if (!base.endsWith('/')) base += '/';
  return `${base}send.html#g=${S.settings.code}&f=${encodeURIComponent(S.settings.family.trim())}`;
}
function inviteMessage(link) {
  return `היי משפחה! בערב חנוכה אנחנו משחקים טריוויה על המשפחה שלנו.\nשלחו לי שאלות מצחיקות עלינו, ותמונות לקליפ, בקישור הזה. אף אחד לא רואה מה האחרים כתבו, אז אל תגלו:\n${link}`;
}
function viewInvite() {
  const link = inviteLink();
  const got = S.questions.filter(q => q.remoteId).length + S.clip.filter(c => c.sender).length;
  return `
  <section class="head-row"><div><h2>שולחים למשפחה</h2><p class="muted">כל אחד שולח שאלות ותמונות מהטלפון, ואף אחד לא רואה מה האחרים כתבו.</p></div></section>
  <div class="card">
    <h3>הקישור למשפחה</h3>
    ${link ? `<div class="linkbox">${esc(link)}</div>
      <div class="btn-row">
        <a class="btn wa" href="https://wa.me/?text=${encodeURIComponent(inviteMessage(link))}" target="_blank" rel="noopener">${ic('chat')} שליחה בוואטסאפ</a>
        <button class="btn line" type="button" data-act="copyLink">${ic('copy')} העתקת הקישור</button>
        <a class="btn line" href="${esc(link)}" target="_blank" rel="noopener">${ic('eye')} איך זה נראה אצלם</a>
      </div>`
    : `<p class="muted" style="margin-top:8px">הקישור יופיע כאן אחרי שהמשחק עולה לאינטרנט.</p>`}
  </div>
  <div class="card" style="display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap">
    <div><div class="big-num">${got}</div><div class="muted">שאלות ותמונות כבר נכנסו מהמשפחה</div></div>
    <button class="btn blue" type="button" data-act="pull">${ic('cloud')} בדיקה מה הגיע</button>
  </div>
  <div class="card">
    <h3>איך זה עובד</h3>
    <div class="steps">
      <div class="step"><b class="n">1</b><div><b>שולחים את הקישור לקבוצה של המשפחה.</b><div class="muted">כל אחד כותב שאלות על רגעים מצחיקים, עם 4 תשובות, ויכול לצרף תמונה.</div></div></div>
      <div class="step"><b class="n">2</b><div><b>לפני הערב לוחצים "קבלת השאלות".</b><div class="muted">כל מה שנשלח נכנס לבד. אפשר לערוך, למחוק ולהוסיף.</div></div></div>
      <div class="step"><b class="n">3</b><div><b>מחברים לטלוויזיה ומתחילים.</b><div class="muted">הקליפ פותח את הערב, וכולם משחקים מול מסך אחד.</div></div></div>
    </div>
  </div>`;
}

/* ----- הגדרות ----- */
function viewSettings() {
  return `
  <section class="head-row"><div><h2>הגדרות</h2></div></section>
  <div class="card">
    <label>השם בכותרת<input data-bind="family" maxlength="30" value="${esc(S.settings.family)}" placeholder="למשל: הרמן"></label>
    <p class="hint" style="margin-top:6px">יופיע אחרי "הטריוויה של", במסך הפתיחה, בקליפ ובקישור למשפחה.</p>
  </div>
  <div class="card">
    <h3>העברה למחשב אחר</h3>
    <p class="muted" style="margin-bottom:12px">הכנת את הכל בטלפון ורוצה לשחק מהמחשב שמחובר לטלוויזיה? מורידים קובץ גיבוי, וטוענים אותו במחשב השני. גם השאלות שהמשפחה שולחת ימשיכו להגיע לשם.</p>
    <div class="btn-row">
      <button class="btn line" type="button" data-act="backup">${ic('download')} הורדת קובץ גיבוי</button>
      <span class="btn line filebtn">${ic('upload')} טעינת קובץ גיבוי<input type="file" accept=".json,application/json" id="restoreFile"></span>
    </div>
  </div>
  <div class="card">
    <h3>הניקוד</h3>
    <p class="muted" style="margin-bottom:12px">${S.game ? 'יש משחק שהתחיל. אפשר לאפס את הניקוד ולהתחיל מהשאלה הראשונה.' : 'עוד לא התחיל משחק.'}</p>
    <button class="btn danger" type="button" data-act="resetGame" ${S.game ? '' : 'disabled'}>איפוס הניקוד</button>
  </div>`;
}

/* ---------- חלון תחתון ---------- */
function openSheet(html, pad) {
  const s = $('#sheet');
  s.innerHTML = `<div class="sheet-back" data-act="closeSheet"></div><div class="sheet-card${pad ? ' pad' : ''}" role="dialog" aria-modal="true"><button class="icon-btn sheet-x" type="button" data-act="closeSheet" aria-label="סגירה">${ic('x')}</button>${html}</div>`;
  s.hidden = false;
  document.body.classList.add('noscroll');
  return s;
}
function closeSheet() {
  const s = $('#sheet');
  s.hidden = true; s.innerHTML = '';
  if ($('#show').hidden) document.body.classList.remove('noscroll');
}

/* ---------- פעולות ---------- */
const ACT = {
  closeSheet,
  addQ: () => openQuestion(null),
  editQ: el => openQuestion(el.closest('[data-id]').dataset.id),
  delQ(el) {
    const id = el.closest('[data-id]').dataset.id;
    const i = S.questions.findIndex(q => q.id === id);
    const [q] = S.questions.splice(i, 1);
    save(); render();
    toast('השאלה נמחקה', () => { S.questions.splice(i, 0, q); save(); render(); });
  },
  moveQ(el) {
    const id = el.closest('[data-id]').dataset.id, d = +el.dataset.dir;
    const i = S.questions.findIndex(q => q.id === id), j = i + d;
    if (j < 0 || j >= S.questions.length) return;
    [S.questions[i], S.questions[j]] = [S.questions[j], S.questions[i]];
    save(); renderQList();
  },
  delDemo() {
    const before = S.questions.slice();
    S.questions = S.questions.filter(q => !q.demo);
    save(); render();
    toast('שאלות הדוגמה נמחקו', () => { S.questions = before; save(); render(); });
  },
  pull: el => pullFromFamily(el),
  playClip: el => playClip(el.dataset.part),
  async rmMusic() { await DB.del('music'); S.hasMusic = false; S.musicName = ''; save(); render(); },
  delC(el) {
    const id = el.closest('[data-cid]').dataset.cid;
    const i = S.clip.findIndex(c => c.id === id);
    const [c] = S.clip.splice(i, 1);
    save(); render();
    toast('התמונה הוסרה מהקליפ', () => { S.clip.splice(i, 0, c); save(); render(); });
  },
  moveC(el) {
    const id = el.closest('[data-cid]').dataset.cid, d = +el.dataset.dir;
    const i = S.clip.findIndex(c => c.id === id), j = i + d;
    if (j < 0 || j >= S.clip.length) return;
    [S.clip[i], S.clip[j]] = [S.clip[j], S.clip[i]];
    save(); render();
  },
  async copyLink() {
    try { await navigator.clipboard.writeText(inviteLink()); toast('הקישור הועתק'); }
    catch { toast('לא הצלחתי להעתיק. אפשר לסמן את הקישור ולהעתיק ידנית.'); }
  },
  backup() {
    const data = { ...S, game: null, app: 'family-trivia' };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `טריוויה-${(S.settings.family || 'משפחה').trim()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('קובץ הגיבוי ירד' + (S.hasMusic ? '. את השיר צריך לבחור שוב במחשב השני.' : ''));
  },
  resetGame() {
    const g = S.game; S.game = null; save(); render();
    toast('הניקוד אופס', () => { S.game = g; save(); render(); });
  },
  start() {
    if (!S.questions.length) { toast('צריך לפחות שאלה אחת כדי להתחיל'); return; }
    if (S.game && S.game.scene !== 'title') {
      const g = S.game;
      const where = g.scene === 'podium' ? 'במסך המנצחים' : `בשאלה ${g.i + 1}`;
      openSheet(`<h2 style="font-size:26px">להמשיך מאיפה שעצרתם?</h2><p class="muted" style="margin-top:6px">עצרתם ${where}.</p>
        <div class="choice"><button class="btn gold big" type="button" id="goOn">${ic('play')} להמשיך ${where}</button><button class="btn line big" type="button" id="goNew">להתחיל משחק חדש, מאפס</button></div>`, true);
      $('#goOn').onclick = () => { closeSheet(); openShow(); };
      $('#goNew').onclick = () => { closeSheet(); S.game = newGame(); save(); openShow(); };
      return;
    }
    S.game = newGame(); save(); openShow();
  },
  // מצב הצגה
  exitShow: () => closeShow(),
  fullscreen: () => toggleFull(),
  toTitle() { S.game.scene = 'title'; save(); renderShow(); },
  begin() { const g = S.game; g.scene = 'q'; g.phase = 'q'; save(); renderShow(); },
  reveal: () => doReveal(),
  timer: () => startTimer(),
  nextQ: () => goNext(),
  prevQ: () => goBack(),
  award: el => toggleAward(+el.dataset.t),
  showClip: el => playClip(el.dataset.part),
  backToQs() { const g = S.game; g.scene = 'q'; g.i = S.questions.length - 1; g.phase = 'reveal'; save(); renderShow(); }
};

document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab && tab.closest('.tabs')) { UI.tab = tab.dataset.tab; render(); scrollTo(0, 0); return; }
  const go = e.target.closest('[data-tab-go]');
  if (go) { UI.tab = go.dataset.tabGo; render(); scrollTo(0, 0); return; }
  const el = e.target.closest('[data-act]');
  if (el && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el, e); return; }
  // כפתורי בחירה בתוך כרטיסים
  const b = e.target.closest('.seg button');
  if (!b) return;
  const seg = b.parentElement;
  if (seg.dataset.set) { S.settings[seg.dataset.set] = +b.dataset.v; save(); render(); }
  else if (seg.dataset.actSeg === 'teamCount') { S.teamCount = +b.dataset.v; save(); render(); }
  else if (seg.dataset.fx) { const c = S.clip.find(x => x.id === seg.dataset.fx); c.effect = b.dataset.v; save(); $$('button', seg).forEach(x => x.classList.toggle('on', x === b)); }
  else if (seg.dataset.part) { const c = S.clip.find(x => x.id === seg.dataset.part); c.part = b.dataset.v; save(); render(); }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'search') { UI.search = t.value; renderQList(); }
  else if (t.dataset.cap) { const c = S.clip.find(x => x.id === t.dataset.cap); if (c) { c.caption = t.value; save(); } }
  else if (t.dataset.team) { S.teams[+t.dataset.team].name = t.value; save(); }
  else if (t.dataset.bind === 'family') { S.settings.family = t.value; save(); $('#famTitle').textContent = familyTitle(t.value); }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'clipFiles' || t.hasAttribute('data-clipfiles')) { await addClipFiles([...t.files]); }
  else if (t.id === 'musicFile') {
    const f = t.files[0]; if (!f) return;
    if (f.size > 25 * 1024 * 1024) { toast('השיר גדול מדי. עדיף קובץ קטן מ-25MB.'); return; }
    await DB.set('music', f);
    S.hasMusic = true; S.musicName = f.name.replace(/\.[^.]+$/, '').slice(0, 50);
    save(); render(); toast('השיר נשמר לקליפ');
  } else if (t.id === 'restoreFile') {
    const f = t.files[0]; if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch { toast('הקובץ הזה לא נראה כמו גיבוי של המשחק'); return; }
    if (data.app !== 'family-trivia' || !Array.isArray(data.questions)) { toast('הקובץ הזה לא נראה כמו גיבוי של המשחק'); return; }
    openSheet(`<h2 style="font-size:26px">לטעון את הגיבוי?</h2><p class="muted" style="margin-top:6px">בגיבוי יש ${data.questions.length} שאלות ו-${(data.clip || []).length} תמונות. הוא יחליף את מה שיש עכשיו במכשיר הזה.</p>
      <div class="choice"><button class="btn gold big" type="button" id="doRestore">כן, לטעון</button><button class="btn line big" type="button" data-act="closeSheet">ביטול</button></div>`, true);
    $('#doRestore').onclick = () => {
      const keepMusic = S.hasMusic, keepName = S.musicName;
      S = { ...defaults(), ...data, hasMusic: keepMusic, musicName: keepName, game: null };
      delete S.app;
      save(); closeSheet(); render(); toast('הגיבוי נטען');
    };
  }
});

/* ================= מצב הצגה ================= */
function newGame() { return { scene: 'title', i: 0, phase: 'q', awarded: {}, shuffles: {} }; }
function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function orderFor(q) {
  const g = S.game;
  let o = g.shuffles[q.id];
  if (!o || o.length !== q.answers.length) { o = g.shuffles[q.id] = shuffled(q.answers.length); save(); }
  return o;
}
function scores() {
  const s = teamsOn().map(() => 0);
  for (const [qid, ts] of Object.entries(S.game.awarded)) {
    if (!S.questions.some(q => q.id === qid)) continue;
    ts.forEach(t => { if (t < s.length) s[t] += S.settings.points; });
  }
  return s;
}

function openShow() {
  const el = $('#show');
  el.hidden = false;
  document.body.classList.add('noscroll');
  if (S.game.i >= S.questions.length) S.game.i = Math.max(0, S.questions.length - 1);
  toggleFull(true);
  renderShow();
}
function closeShow() {
  stopTimer();
  $('#show').hidden = true; $('#show').innerHTML = '';
  document.body.classList.remove('noscroll');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  save(); render();
}
function toggleFull(onlyOn) {
  const d = document.documentElement;
  if (!document.fullscreenElement) d.requestFullscreen?.().catch(() => {});
  else if (!onlyOn) document.exitFullscreen().catch(() => {});
}

function renderShow(bumpTeams) {
  stopTimer();
  const g = S.game, el = $('#show');
  let stage = '', bar = false, full = false;
  if (g.scene === 'title') { stage = sceneTitle(); full = true; }
  else if (g.scene === 'podium') { stage = scenePodium(); full = true; }
  else { stage = sceneQuestion(); bar = true; }
  el.innerHTML = `<div class="glow g1"></div><div class="glow g2"></div><div class="dots"></div>
    <div class="show-tools"><button type="button" data-act="exitShow" aria-label="יציאה מההצגה">${ic('x')}</button><button type="button" data-act="fullscreen" aria-label="מסך מלא">${ic('max')}</button></div>
    <div class="stage ${full ? 'full' : ''} ${g.scene !== 'q' ? 'center' : ''}">${stage}</div>
    ${bar ? scoreBar(bumpTeams) : ''}`;
  $$('[data-qimg]', el).forEach(img => { const q = S.questions[g.i]; if (q) img.src = q.image; });
}

function sceneTitle() {
  const hasOpen = S.clip.some(c => c.part === 'open');
  return `<div class="title-scene" style="display:flex;flex-direction:column;align-items:center;gap:3.4vh">
    <div class="menorah-big">${MENORAH}</div>
    <span class="tag" style="font-size:clamp(16px,1.5vw,24px)">חנוכה תשפ״ז · ${S.questions.length} שאלות</span>
    <h1>הטריוויה של<span>${esc(familyTitle(S.settings.family))}</span></h1>
    <div class="underline"></div>
    <div class="team-row">${teamsOn().map(t => `<div class="team-pill"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}</div>`).join('')}</div>
    <div class="show-ctrl">
      ${hasOpen ? `<button class="btn ghost" type="button" data-act="showClip" data-part="open">${ic('play')} קליפ הפתיחה</button>` : ''}
      <button class="btn gold" type="button" data-act="begin">מתחילים לשחק ${ic('next')}</button>
    </div>
  </div>`;
}

function sceneQuestion() {
  const g = S.game, q = S.questions[g.i];
  if (!q) return '';
  const order = orderFor(q), rev = g.phase === 'reveal';
  const tiles = order.map((ai, k) => {
    const cls = !rev || q.type === 'poll' ? '' : (q.type === 'all' || ai === q.correct) ? 'right' : 'dim';
    return `<div class="tile ${cls}"><b>${LETTERS[k]}</b><span>${esc(q.answers[ai])}</span></div>`;
  }).join('');
  const awarded = g.awarded[q.id] || [];
  const note = q.type === 'all' ? 'כל התשובות נכונות! כולם מקבלים נקודות.' : q.type === 'poll' ? 'שאלת סקר: אין תשובה נכונה. מי צדק לדעתכם?' : '';
  const isLast = g.i === S.questions.length - 1;
  return `
    <div class="q-top">
      <span class="pill gold">שאלה ${g.i + 1} מתוך ${S.questions.length}</span>
      ${q.sender && !q.demo ? `<span class="pill">שאל/ה: ${esc(q.sender)}</span>` : ''}
      ${q.type !== 'one' ? `<span class="pill turq">${TYPES[q.type]}</span>` : ''}
    </div>
    <div class="q-main ${q.image ? 'has-img' : ''}">
      <div style="display:grid;gap:3vh">
        <h2 class="q-text">${esc(q.text)}</h2>
        <div class="q-answers">${tiles}</div>
      </div>
      ${q.image ? `<div class="q-img"><img alt="" data-qimg></div>` : ''}
    </div>
    ${rev ? `
      ${note ? `<div class="reveal-note">${note}</div>` : ''}
      <div class="show-ctrl">
        <span style="font-weight:800;font-size:clamp(17px,1.5vw,24px)">מי צדק?</span>
        ${teamsOn().map((t, i) => `<button type="button" class="award ${awarded.includes(i) ? 'on' : ''}" style="--c:${t.color}" data-act="award" data-t="${i}"><i>${awarded.includes(i) ? ic('check') : '+'}</i>${esc(t.name)}</button>`).join('')}
        <button class="btn gold" type="button" data-act="nextQ">${isLast ? 'למסך המנצחים' : 'לשאלה הבאה'} ${ic('next')}</button>
      </div>`
    : `<div class="show-ctrl">
        <button class="btn ghost" type="button" data-act="prevQ">${ic('back')} חזרה</button>
        <button class="btn ghost" type="button" data-act="timer">${ic('clock')} שעון ${S.settings.timer} שניות</button>
        <button class="btn gold" type="button" data-act="reveal">${ic('eye')} ${q.type === 'poll' ? 'לסיים את הסקר' : 'חשיפת התשובה'}</button>
      </div>`}`;
}

function scoreBar(bump) {
  const s = scores();
  return `<div class="scorebar">${teamsOn().map((t, i) => `<div class="team-pill ${bump === i ? 'bump' : ''}"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}<b>${s[i]}</b></div>`).join('')}</div>`;
}

function scenePodium() {
  const s = scores();
  const ranked = teamsOn().map((t, i) => ({ ...t, score: s[i] })).sort((a, b) => b.score - a.score);
  const top = ranked[0].score;
  const winners = ranked.filter(r => r.score === top);
  // סידור על הבמה: שני, ראשון, שלישי, רביעי (מימין לשמאל)
  const place = [1, 0, 2, 3].filter(k => k < ranked.length).map(k => ({ ...ranked[k], rank: k }));
  const heights = [34, 25, 18, 12];
  const hasClose = S.clip.some(c => c.part === 'close');
  return `<div style="display:flex;flex-direction:column;gap:3vh;align-items:center;width:100%">
    <h1 class="win-title">${winners.length > 1 ? `תיקו בצמרת!<span>${winners.map(w => esc(w.name)).join(' ו')}</span>` : `המנצחים:<span>${esc(winners[0].name)}</span>`}</h1>
    <div class="podium">${place.map((p, n) => {
      const rank = ranked.findIndex(r => r.score === p.score) + 1;
      return `<div class="pcol">
        ${rank === 1 ? `<div class="crown">${CROWN}</div>` : ''}
        <div class="pname">${esc(p.name)}</div><div class="pscore">${p.score} נקודות</div>
        <div class="pblock" style="height:${heights[rank - 1]}vh;background:${p.color};animation-delay:${0.25 * (4 - rank)}s">${rank}</div>
      </div>`;
    }).join('')}</div>
    <div class="show-ctrl">
      <button class="btn ghost" type="button" data-act="backToQs">${ic('back')} חזרה לשאלות</button>
      ${hasClose ? `<button class="btn ghost" type="button" data-act="showClip" data-part="close">${ic('play')} קליפ הסיום</button>` : ''}
      <button class="btn gold" type="button" data-act="exitShow">סיום הערב</button>
    </div>
  </div>`;
}

function doReveal() {
  const g = S.game;
  if (g.scene !== 'q' || g.phase === 'reveal') return;
  const q = S.questions[g.i];
  g.phase = 'reveal'; save();
  renderShow();
  sfx('ding');
  if (q.type !== 'poll') confetti(60);
}
function goNext() {
  const g = S.game;
  if (g.scene === 'title') return ACT.begin();
  if (g.scene !== 'q') return;
  if (g.phase === 'q') return doReveal();
  if (g.i < S.questions.length - 1) { g.i++; g.phase = 'q'; save(); renderShow(); sfx('pop'); }
  else { g.scene = 'podium'; save(); renderShow(); sfx('fanfare'); setTimeout(() => confetti(180), 900); }
}
function goBack() {
  const g = S.game;
  if (g.scene === 'podium') return ACT.backToQs();
  if (g.scene !== 'q') return;
  if (g.phase === 'reveal') g.phase = 'q';
  else if (g.i > 0) { g.i--; g.phase = 'reveal'; }
  else g.scene = 'title';
  save(); renderShow();
}
function toggleAward(t) {
  const g = S.game, q = S.questions[g.i];
  if (!q || g.phase !== 'reveal' || t >= S.teamCount) return;
  const a = g.awarded[q.id] ||= [];
  const k = a.indexOf(t);
  if (k >= 0) a.splice(k, 1); else { a.push(t); sfx('coin'); }
  save(); renderShow(k >= 0 ? undefined : t);
}

/* שעון */
let TIMER = null;
function startTimer() {
  if (S.game.phase !== 'q') return;
  stopTimer();
  const total = S.settings.timer;
  let left = total;
  const box = document.createElement('div');
  box.className = 'timer'; box.id = 'timer';
  box.innerHTML = `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="tr-bg"/><circle cx="60" cy="60" r="52" class="tr-fg" pathLength="100"/></svg><b>${left}</b>`;
  $('#show').appendChild(box);
  const fg = box.querySelector('.tr-fg');
  requestAnimationFrame(() => requestAnimationFrame(() => { fg.style.transition = `stroke-dashoffset ${total}s linear`; fg.style.strokeDashoffset = 100; }));
  sfx('pop');
  TIMER = setInterval(() => {
    left--;
    box.querySelector('b').textContent = Math.max(left, 0);
    if (left <= 5 && left > 0) sfx('tick');
    if (left <= 0) { clearInterval(TIMER); TIMER = null; box.classList.add('end'); sfx('buzz'); }
  }, 1000);
}
function stopTimer() { if (TIMER) clearInterval(TIMER); TIMER = null; $('#timer')?.remove(); }

function confetti(n) {
  const colors = ['#F9B914', '#FFD24D', '#19ABBA', '#FF6B8B', '#4ADE80', '#FFFFFF', '#8EA2FF'];
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: n }, () => {
    const l = Math.random() * 100, d = 2.4 + Math.random() * 2.2, delay = Math.random() * 0.6;
    return `<i style="left:${l}vw;background:${colors[Math.random() * colors.length | 0]};--dx:${(Math.random() - 0.5) * 30}vw;--rot:${(Math.random() * 1080 - 540) | 0}deg;animation-duration:${d}s;animation-delay:${delay}s"></i>`;
  }).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 5500);
}

document.addEventListener('keydown', e => {
  if ($('#show').hidden || $('#clip')) return;
  if (!$('#sheet').hidden) return;
  const k = e.key;
  if (k === ' ' || k === 'Enter' || k === 'ArrowLeft' || k === 'PageDown') { e.preventDefault(); goNext(); }
  else if (k === 'ArrowRight' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); goBack(); }
  else if (k === 't' || k === 'T' || k === 'א') startTimer();
  else if (k === 'f' || k === 'F' || k === 'כ') toggleFull();
  else if (/^[1-4]$/.test(k)) toggleAward(+k - 1);
  else if (k === 'Escape' && !document.fullscreenElement) closeShow();
});

/* ================= צלילים ================= */
let AC_ = null;
function ac() {
  if (!AC_) AC_ = new (window.AudioContext || window.webkitAudioContext)();
  if (AC_.state === 'suspended') AC_.resume();
  return AC_;
}
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(f, t, d, type = 'sine', v = 0.2, dest) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(g); g.connect(dest || c.destination);
  o.start(t); o.stop(t + d + 0.05);
}
function sfx(kind) {
  try {
    const c = ac(), t = c.currentTime;
    if (kind === 'ding') [76, 79, 84, 88].forEach((m, i) => tone(mf(m), t + i * 0.08, 1, 'triangle', 0.2));
    else if (kind === 'tick') tone(1100, t, 0.07, 'square', 0.05);
    else if (kind === 'buzz') { tone(140, t, 0.8, 'sawtooth', 0.1); tone(147, t, 0.8, 'sawtooth', 0.1); }
    else if (kind === 'pop') tone(660, t, 0.18, 'sine', 0.14);
    else if (kind === 'coin') { tone(mf(83), t, 0.12, 'square', 0.06); tone(mf(88), t + 0.08, 0.4, 'square', 0.06); }
    else if (kind === 'fanfare') {
      [[60, 0], [64, 0.13], [67, 0.26], [72, 0.4], [67, 0.66], [72, 0.8]].forEach(([m, d]) => tone(mf(m), t + d, 0.55, 'triangle', 0.22));
      [48, 55, 64].forEach(m => tone(mf(m), t + 0.8, 1.6, 'triangle', 0.12));
    }
  } catch { /* אין צליל בדפדפן הזה */ }
}

// מנגינה חגיגית מובנית לקליפ
function startSynth() {
  const c = ac(), out = c.createGain();
  out.gain.setValueAtTime(0.0001, c.currentTime);
  out.gain.linearRampToValueAtTime(0.9, c.currentTime + 1.5);
  out.connect(c.destination);
  const beat = 60 / 112, eighth = beat / 2;
  const prog = [[60, 4], [67, 4], [69, 3], [65, 4]];
  const melody = [79, null, 76, 77, 79, null, 84, null, 83, null, 79, null, 76, null, 74, null, 76, null, 72, 74, 76, null, 79, null, 77, null, 76, null, 74, null, null, null];
  let next = c.currentTime + 0.1, step = 0;
  const iv = setInterval(() => {
    while (next < c.currentTime + 0.4) {
      const bar = Math.floor(step / 8) % 4, k = step % 8;
      const [r, third] = prog[bar];
      const notes = [r, r + third, r + 7, r + 12];
      tone(mf(notes[[0, 1, 2, 3, 2, 1, 2, 3][k]] + 12), next, eighth * 1.5, 'triangle', 0.05, out);
      if (k === 0 || k === 4) tone(mf(r - 12), next, beat * 1.8, 'sine', 0.16, out);
      if (k === 0) notes.slice(0, 3).forEach(m => tone(mf(m), next, eighth * 7.5, 'sine', 0.03, out));
      const mel = melody[step % melody.length];
      if (mel && step >= 32) tone(mf(mel), next, eighth * 1.8, 'sine', 0.07, out);
      next += eighth; step++;
    }
  }, 100);
  return () => {
    clearInterval(iv);
    const t = c.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0.0001, t + 1.2);
    setTimeout(() => out.disconnect(), 1500);
  };
}
async function startMusic() {
  if (S.hasMusic) {
    try {
      const blob = await DB.get('music');
      if (blob) {
        const a = new Audio(URL.createObjectURL(blob));
        a.loop = true; a.volume = 0;
        await a.play();
        let v = 0; const up = setInterval(() => { v = Math.min(0.85, v + 0.05); a.volume = v; if (v >= 0.85) clearInterval(up); }, 80);
        return () => {
          clearInterval(up);
          const down = setInterval(() => { a.volume = Math.max(0, a.volume - 0.06); if (a.volume <= 0) { clearInterval(down); a.pause(); URL.revokeObjectURL(a.src); } }, 80);
        };
      }
    } catch { /* חוזרים למנגינה המובנית */ }
  }
  return startSynth();
}

/* ================= קליפ ================= */
async function playClip(part) {
  const items = S.clip.filter(c => c.part === part);
  if (!items.length) { toast('אין עדיין תמונות לקליפ הזה'); return; }
  const fam = familyTitle(S.settings.family);
  const titles = part === 'open'
    ? [['ערב טריוויה של חנוכה', esc(fam)], ['מוכנים?', 'מתחילים לשחק']]
    : [['איזה ערב היה לנו', esc(fam)], ['חנוכה שמח', 'ושנה של אור']];
  const slides = [{ t: titles[0] }, ...items, { t: titles[1] }];
  const root = document.createElement('div');
  root.id = 'clip';
  root.innerHTML = slides.map(s => s.t
    ? `<div class="slide"><div class="clip-title"><div class="dots"></div><div class="menorah-big">${MENORAH}</div><h1>${s.t[0]}<span>${s.t[1]}</span></h1></div></div>`
    : `<div class="slide fx-${s.effect}"><div class="bg"></div><img alt="">${s.caption ? (s.effect === 'bubble'
        ? `<div class="bubble">${esc(s.caption)}</div>`
        : `<div class="shade"></div><div class="cap">${s.effect === 'type' ? '' : s.caption.split(/\s+/).filter(Boolean).map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(' ')}</div>`) : ''}</div>`
  ).join('') + `<div class="clip-bar">${slides.map(() => '<i></i>').join('')}</div><button class="clip-x" type="button" aria-label="סגירת הקליפ">${ic('x')}</button><div class="clip-hint">לחיצה על המסך מדלגת לתמונה הבאה</div>`;
  document.body.appendChild(root);
  const els = $$('.slide', root);
  slides.forEach((s, i) => { if (!s.t) { els[i].querySelector('img').src = s.image; els[i].querySelector('.bg').style.backgroundImage = `url("${s.image}")`; } });
  const stopMusic = await startMusic();
  let i = -1, timer = null, typer = null, ended = false;
  const bars = $$('.clip-bar i', root);
  const finish = () => {
    if (ended) return; ended = true;
    clearTimeout(timer); clearInterval(typer);
    stopMusic();
    root.style.transition = 'opacity .6s'; root.style.opacity = '0';
    setTimeout(() => root.remove(), 650);
  };
  const next = () => {
    clearTimeout(timer); clearInterval(typer);
    if (i >= 0) { els[i].classList.remove('on'); bars[i].classList.add('done'); }
    i++;
    if (i >= slides.length) return finish();
    const s = slides[i], el = els[i];
    el.classList.add('on');
    if (s.effect === 'type' && s.caption) {
      const cap = el.querySelector('.cap'); cap.textContent = '';
      let k = 0; const txt = [...s.caption];
      setTimeout(() => { typer = setInterval(() => { cap.textContent = txt.slice(0, ++k).join(''); if (k >= txt.length) clearInterval(typer); }, 70); }, 600);
    }
    timer = setTimeout(next, s.t ? 3400 : Math.max(5200, 2600 + (s.caption || '').length * 70));
  };
  root.addEventListener('click', e => { if (e.target.closest('.clip-x')) finish(); else next(); });
  const onKey = e => {
    if (!document.body.contains(root)) return document.removeEventListener('keydown', onKey, true);
    e.stopPropagation();
    if (e.key === 'Escape') finish(); else if ([' ', 'Enter', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); next(); }
  };
  document.addEventListener('keydown', onKey, true);
  next();
}

/* ================= התחלה ================= */
(async function init() {
  $('#logo').innerHTML = MENORAH;
  try { S = await DB.get('state'); } catch { S = null; }
  if (!S || !S.v) S = defaults();
  const d = defaults();
  S.settings = { ...d.settings, ...S.settings };
  if (!Array.isArray(S.teams) || S.teams.length < 4) S.teams = d.teams;
  S.clip ||= []; S.imported ||= []; S.questions ||= [];
  // קישור מנחה: מחבר את המכשיר הזה לאותו משחק, כדי שהשאלות מהמשפחה יגיעו אליו
  const host = new URLSearchParams(location.hash.slice(1)).get('host');
  if (host && /^[0-9a-f]{24,64}$/.test(host)) {
    if (host !== S.settings.secret) { S.settings.secret = host; S.settings.code = ''; S.imported = []; }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!S.settings.code && window.crypto?.subtle) {
    try { S.settings.code = (await sha(S.settings.secret)).slice(0, 24); } catch { /* נחשב שוב באתר המאובטח */ }
  }
  save();
  render();
})();
