'use strict';
// כלים משותפים לדף המנחה ולדף השליחה

const CFG = window.TRIVIA_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const LETTERS = ['א', 'ב', 'ג', 'ד'];
const TYPES = { one: 'תשובה אחת נכונה', all: 'כל התשובות נכונות', poll: 'שאלת סקר' };

const ICONS = {
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  play: '<path d="M7 4v16l13-8Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  cloud: '<path d="M12 13v8M8 17l4 4 4-4"/><path d="M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
  max: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  next: '<path d="m15 18-6-6 6-6"/>',
  back: '<path d="m9 18 6-6-6-6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const MENORAH = `<svg viewBox="0 0 64 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M32 18v34M24 56h16"/><path d="M10 28c0 12 9 17 22 17s22-5 22-17"/><path d="M16 28c0 8 7 12 16 12s16-4 16-12"/><path d="M22 28c0 5 4 7 10 7s10-2 10-7"/><path d="M27 28c0 2 2 3 5 3s5-1 5-3"/></g><g fill="#FFD24D">${[10, 16, 22, 27, 37, 42, 48, 54].map(x => `<ellipse class="flame" cx="${x}" cy="22.5" rx="2" ry="3.4"/>`).join('')}<ellipse class="flame" cx="32" cy="12" rx="2.3" ry="3.8"/></g></svg>`;
const CROWN = `<svg viewBox="0 0 64 48" aria-hidden="true"><path fill="currentColor" d="M4 12l12 12 16-20 16 20 12-12-6 30H10z"/><rect x="10" y="42" width="44" height="6" rx="3" fill="currentColor"/><circle cx="4" cy="10" r="4" fill="#FFD24D"/><circle cx="32" cy="4" r="4" fill="#FFD24D"/><circle cx="60" cy="10" r="4" fill="#FFD24D"/></svg>`;

// מקטין תמונה כדי שתישמר מהר ותישלח בקלות
function readImage(file, max = 1200, q = 0.8) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      const s = Math.min(1, max / Math.max(w, h));
      w = Math.round(w * s); h = Math.round(h * s);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let out = c.toDataURL('image/jpeg', q);
      if (out.length > 560000) out = c.toDataURL('image/jpeg', 0.6);
      res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}

const cloudReady = () => !!(CFG.supabaseUrl && CFG.supabaseKey);
async function cloud(path, body) {
  const r = await fetch(`${CFG.supabaseUrl}/rest/v1/${path}`, {
    method: 'POST',
    headers: { apikey: CFG.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(await r.text());
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

function familyTitle(name) {
  const f = String(name || '').trim();
  return f || 'המשפחה שלנו';
}

function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">ביטול</button>' : ''}`;
  t.classList.add('on');
  clearTimeout(t._h);
  if (undo) t.querySelector('button').onclick = () => { undo(); t.classList.remove('on'); };
  t._h = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 3400);
}

// טופס שאלה, משותף למנחה ולמשפחה
function questionFields(q) {
  const type = q.type || 'one';
  return `
  <label>השאלה<textarea name="text" rows="3" maxlength="300" placeholder="למשל: מי במשפחה נרדם ראשון בכל טיול?">${esc(q.text || '')}</textarea></label>
  <div class="field"><span class="lbl">סוג השאלה</span>
    <div class="seg" data-seg="type">${Object.entries(TYPES).map(([k, v]) => `<button type="button" data-v="${k}" class="${k === type ? 'on' : ''}">${v}</button>`).join('')}</div>
  </div>
  <div class="field"><span class="lbl">התשובות</span>
    <div class="answers">${[0, 1, 2, 3].map(i => `
      <div class="ans"><button type="button" class="ans-mark${i === (q.correct || 0) ? ' on' : ''}" data-mark="${i}" aria-label="תשובה ${LETTERS[i]} נכונה">${LETTERS[i]}</button>
      <input name="a${i}" maxlength="80" placeholder="תשובה ${LETTERS[i]}${i > 1 ? ' (לא חובה)' : ''}" value="${esc((q.answers || [])[i] || '')}"></div>`).join('')}
    </div>
    <span class="hint" data-hint></span>
  </div>`;
}

function wireQuestionFields(root, q) {
  const st = { type: q.type || 'one', correct: q.correct || 0 };
  const box = $('.answers', root), hint = $('[data-hint]', root);
  const paint = () => {
    $$('[data-seg="type"] button', root).forEach(b => b.classList.toggle('on', b.dataset.v === st.type));
    box.classList.toggle('nomark', st.type !== 'one');
    box.classList.toggle('allok', st.type === 'all');
    $$('.ans-mark', root).forEach(b => b.classList.toggle('on', st.type === 'one' && +b.dataset.mark === st.correct));
    hint.textContent = st.type === 'one' ? 'לוחצים על האות של התשובה הנכונה. המשחק מערבב את הסדר לבד.'
      : st.type === 'all' ? 'כל התשובות נכונות, וכל מי שענה מקבל נקודות.'
      : 'אין תשובה נכונה. מצחיק לראות מה כל אחד בחר.';
  };
  $$('[data-seg="type"] button', root).forEach(b => b.onclick = () => { st.type = b.dataset.v; paint(); });
  $$('.ans-mark', root).forEach(b => b.onclick = () => { st.correct = +b.dataset.mark; paint(); });
  paint();
  return {
    read() {
      const f = n => (root.querySelector(`[name="${n}"]`).value || '').trim();
      const text = f('text');
      const raw = [0, 1, 2, 3].map(i => f('a' + i));
      if (text.length < 3) return { error: 'צריך לכתוב את השאלה' };
      if (st.type === 'one' && !raw[st.correct]) return { error: `התשובה הנכונה (${LETTERS[st.correct]}) ריקה` };
      const answers = [], map = [];
      raw.forEach((a, i) => { if (a) { map[i] = answers.length; answers.push(a); } });
      if (answers.length < 2) return { error: 'צריך לפחות שתי תשובות' };
      return { text, type: st.type, answers, correct: st.type === 'one' ? map[st.correct] : 0 };
    }
  };
}
