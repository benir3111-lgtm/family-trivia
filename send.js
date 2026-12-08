'use strict';
// דף השליחה: כל אחד במשפחה שולח שאלות ותמונות מהטלפון

const params = new URLSearchParams(location.hash.slice(1));
const GAME = params.get('g') || '';
const FAMILY = (params.get('f') || '').slice(0, 30);
let kind = 'q';
let sentCount = +(localStorage.getItem('trivia-sent-' + GAME) || 0);

const IDEAS = [
  'מי נרדם ראשון בכל טיול משפחתי?',
  'מי במשפחה הכי מכור לסופגניות?',
  'לאן נסענו בטיול המשפחתי הראשון?',
  'מי שבר משהו בבית ואף אחד לא גילה עד היום?',
  'מי תמיד מאחר לארוחות שישי?',
  'מה סבתא אומרת כשמשהו לא מוצא חן בעיניה?',
  'מי נתקע פעם במעלית?',
  'מה היה הכינוי של אבא בילדות?'
];

function page() {
  const app = $('#app');
  if (!/^[0-9a-f]{24}$/.test(GAME)) {
    app.innerHTML = `<div class="empty" style="margin-top:10px"><h3>הקישור לא שלם</h3><p>כדאי לבקש מהמנחה לשלוח אותו שוב, ולפתוח אותו בדיוק כמו שהוא.</p></div>`;
    return;
  }
  const name = localStorage.getItem('trivia-name') || '';
  app.innerHTML = `
  <p class="lead">כותבים שאלה על משהו שקרה במשפחה, עם תשובות לבחירה. אף אחד לא רואה מה כתבת עד ערב המשחק, אז אפשר להיות מצחיקים.</p>
  <form class="form card" id="f" novalidate>
    <label>השם שלך<input name="sender" maxlength="40" value="${esc(name)}" placeholder="יופיע על המסך ליד השאלה" autocomplete="given-name"></label>
    <div class="seg" id="kind">
      <button type="button" data-k="q" class="${kind === 'q' ? 'on' : ''}">${ic('list')} שאלה</button>
      <button type="button" data-k="clip" class="${kind === 'clip' ? 'on' : ''}">${ic('image')} תמונה לקליפ</button>
    </div>
    <div id="kq" ${kind === 'q' ? '' : 'hidden'}>
      <div class="field" style="margin-bottom:16px"><span class="lbl">רעיונות, לוחצים ומשנים</span><div class="ideas">${IDEAS.map(t => `<button type="button" data-idea>${esc(t)}</button>`).join('')}</div></div>
      <div class="form">${questionFields({ type: 'one', correct: 0 })}
        <div class="field"><span class="lbl">תמונה לשאלה <span class="hint">(לא חובה)</span></span><div class="imgpick" id="qimg"></div></div>
      </div>
    </div>
    <div id="kc" class="form" ${kind === 'clip' ? '' : 'hidden'}>
      <p class="muted">שולחים תמונה משפחתית, עם משפט קצר. היא תופיע בקליפ שפותח את הערב.</p>
      <div class="field"><span class="lbl">התמונה</span><div class="imgpick" id="cimg"></div></div>
      <label>משפט על התמונה<input name="caption" maxlength="140" placeholder="למשל: סבא בטיול לאילת, 1998"></label>
    </div>
    <p class="err" id="err"></p>
    <button class="btn gold big block" type="submit" id="go">${ic('send')} שליחה</button>
    ${sentCount ? `<p class="hint" style="text-align:center">שלחת עד עכשיו ${sentCount}. תודה!</p>` : ''}
  </form>`;

  const form = $('#f');
  const fields = wireQuestionFields($('#kq'), { type: 'one', correct: 0 });
  const pics = { qimg: null, cimg: null };
  const picker = id => {
    const box = $('#' + id);
    box.innerHTML = pics[id]
      ? `<img alt=""><button class="btn line" type="button">${ic('trash')} הסרה</button>`
      : `<span class="btn line filebtn">${ic('image')} ${id === 'cimg' ? 'בחירת תמונה' : 'הוספת תמונה'}<input type="file" accept="image/*"></span>`;
    if (pics[id]) { box.querySelector('img').src = pics[id]; box.querySelector('button').onclick = () => { pics[id] = null; picker(id); }; }
    else box.querySelector('input').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { pics[id] = await readImage(f, 1400, 0.8); picker(id); } catch { toast('לא הצלחתי לפתוח את התמונה'); }
    };
  };
  picker('qimg'); picker('cimg');

  $$('#kind button').forEach(b => b.onclick = () => {
    kind = b.dataset.k;
    $$('#kind button').forEach(x => x.classList.toggle('on', x === b));
    $('#kq').hidden = kind !== 'q'; $('#kc').hidden = kind !== 'clip';
    $('#err').textContent = '';
  });
  $$('[data-idea]').forEach(b => b.onclick = () => { const t = form.querySelector('[name="text"]'); t.value = b.textContent; t.focus(); });

  form.onsubmit = async e => {
    e.preventDefault();
    const err = $('#err'); err.textContent = '';
    const sender = form.sender.value.trim();
    if (!sender) { err.textContent = 'כתבו את השם שלכם, כדי שידעו מי שאל'; form.sender.focus(); return; }
    let payload;
    if (kind === 'q') {
      const r = fields.read();
      if (r.error) { err.textContent = r.error; return; }
      payload = { game_code: GAME, sender, question: r.text, answers: r.answers, correct: r.correct, qtype: r.type, image: pics.qimg };
    } else {
      if (!pics.cimg) { err.textContent = 'צריך לבחור תמונה'; return; }
      payload = { game_code: GAME, sender, question: form.caption.value.trim(), answers: [], correct: 0, qtype: 'clip', image: pics.cimg };
    }
    localStorage.setItem('trivia-name', sender);
    const btn = $('#go'); btn.disabled = true; btn.textContent = 'שולח...';
    try {
      await cloud('trivia_submissions', payload);
      sentCount++;
      localStorage.setItem('trivia-sent-' + GAME, sentCount);
      done(payload.qtype === 'clip');
    } catch (x) {
      console.error(x);
      err.textContent = 'השליחה לא עברה. כדאי לבדוק את האינטרנט ולנסות שוב.';
      btn.disabled = false; btn.innerHTML = `${ic('send')} שליחה`;
    }
  };
}

function done(wasClip) {
  scrollTo(0, 0);
  $('#app').innerHTML = `<div class="card done-box">
    <div class="okc">${ic('check')}</div>
    <h2>${wasClip ? 'התמונה נשלחה!' : 'השאלה נשלחה!'}</h2>
    <p class="muted">שלחת עד עכשיו ${sentCount}. נתראה בערב המשחק, ובינתיים לא מגלים לאף אחד.</p>
    <div class="btn-row">
      <button class="btn gold" type="button" data-k="q">${ic('plus')} עוד שאלה</button>
      <button class="btn line" type="button" data-k="clip">${ic('image')} תמונה לקליפ</button>
    </div>
  </div>`;
  $$('#app [data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; page(); });
}

$('#logo').innerHTML = MENORAH;
if (FAMILY) {
  $('#fam').textContent = 'לטריוויה של ' + familyTitle(FAMILY);
  document.title = `שולחים שאלה לטריוויה של ${familyTitle(FAMILY)}`;
}
page();
