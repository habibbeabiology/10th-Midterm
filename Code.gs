/**
 * ONLINE EXAM SERVER — Google Apps Script
 * ---------------------------------------
 * Paste this whole file into Extensions > Apps Script of a new Google Sheet,
 * then Deploy > New deployment > Web app  (Execute as: Me, Who has access: Anyone).
 * Your exams and every student's answers are stored in that Google Sheet.
 * You do not need to edit anything in this file.
 */

const TAB = { EXAMS: 'Exams', RESULTS: 'Results', DATA: 'Data (do not edit)', ROSTER: 'Classes' };
const ROSTER_COLS = ['Student ID', 'Class', 'Name', 'PIN', 'Extra minutes'];
const EXAM_COLS = ['Code', 'Title', 'Open', 'Questions', 'Points', 'Updated', 'Scores released', 'Curve'];
const RES_COLS = ['Attempt ID', 'Exam code', 'Student', 'Class', 'Status', 'Score', 'Max', 'Result', 'Times left window',
  'Started', 'Ended', 'Deadline ms', 'Updated ms', 'Answers', 'Violations', 'Short answer points', 'Forgiven',
  'Warnings used', 'Name key', 'Start ms', 'End ms', 'Current question', 'Last seen ms', 'Reconnects', 'Layout', 'Save number', 'Rejoin code', 'Grading notes', 'Score held back', 'Ended by teacher'];
const R = { id: 0, exam: 1, name: 2, cls: 3, status: 4, score: 5, max: 6, result: 7, left: 8, started: 9, ended: 10,
  deadline: 11, updated: 12, answers: 13, viol: 14, sa: 15, forgiven: 16, warn: 17, key: 18, startMs: 19, endMs: 20,
  cur: 21, lastSeen: 22, reconn: 23, layout: 24, ver: 25, rejoin: 26, notes: 27, held: 28, byTeacher: 29 };
const RELEASE = ['score', 'points', 'answers'];   // what students may see once the teacher releases the scores
const AWAY_MS = 60000;   // a silence longer than this counts as a power/internet cut (the timer is paused for it)
const ONLINE_MS = 90000; // an attempt heard from within this time is still open on its computer
const GRACE_MS = 120000; // answers are still accepted 2 minutes after the deadline (slow networks)

/* ------------------------------------------------------------------ entry points */
const BUILD = '2026-12-22 curve';   // shown when you open the server link in a browser: tells you which Code.gs is deployed
function doGet() { return json({ ok: true, service: 'exam-server', version: 2, build: BUILD, now: Date.now() }); }

function doPost(e) {
  let req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json({ ok: false, error: 'Bad request', now: Date.now() }); }
  const fn = API[req.action];
  if (!fn) return json({ ok: false, error: 'Unknown action', now: Date.now() });
  const needsLock = WRITES.indexOf(req.action) >= 0;
  const lock = LockService.getScriptLock();
  if (needsLock) {
    try { lock.waitLock(25000); } catch (x) { return json({ ok: false, busy: true, error: 'Server busy, trying again…', now: Date.now() }); }
    HOLDING = true;
  }
  try {
    const out = fn(req) || {};
    out.ok = true; out.now = Date.now();
    return json(out);
  } catch (err) {
    return json({ ok: false, error: String((err && err.message) || err), now: Date.now() });
  } finally {
    if (needsLock) { HOLDING = false; lock.releaseLock(); }
  }
}
let HOLDING = false;
/* Run fn while holding the script lock (only if this execution does not hold it already). */
function withLock(fn) {
  if (HOLDING) return fn();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000); HOLDING = true;
  try { return fn(); } finally { HOLDING = false; lock.releaseLock(); }
}

/* Only these take the shared lock. A student's saves write only that student's own row, and rows are never
   moved or deleted while exams run, so 70 students can save at the same time without waiting for each other. */
const WRITES = ['setRelease', 'setCurve', 'teacherBulk', 'rosterSetExtra', 'rosterSave', 'rosterDeleteClass', 'rosterNewPin', 'setPassword', 'changePassword', 'saveExam', 'setOpen', 'deleteExam', 'teacherUpdate',
  'start'];

/* ------------------------------------------------------------------ API */
const API = {
  /* ---------- teacher ---------- */
  teacherLogin(r) {
    if (!props().getProperty('PW')) return { needSetup: true };
    auth(r); return {};
  },
  setPassword(r) {
    if (props().getProperty('PW')) throw new Error('A password is already set.');
    if (!r.pw || String(r.pw).length < 6) throw new Error('Use at least 6 characters.');
    props().setProperty('PW', hash(r.pw)); return {};
  },
  changePassword(r) {
    auth(r);
    if (!r.newPw || String(r.newPw).length < 6) throw new Error('Use at least 6 characters.');
    props().setProperty('PW', hash(r.newPw)); return {};
  },
  listExams(r) {
    auth(r);
    const counts = {}, rs = tab(TAB.RESULTS, RES_COLS), n = rs.getLastRow();
    if (n > 1) rs.getRange(2, R.exam + 1, n - 1, 1).getValues().forEach(v => { if (v[0]) counts[v[0]] = (counts[v[0]] || 0) + 1; });
    return { exams: rows(TAB.EXAMS, EXAM_COLS).map(v => ({
      code: String(v[0]), title: String(v[1]), open: v[2] === 'yes', questions: +v[3] || 0, points: +v[4] || 0,
      updated: +v[5] || 0, attempts: counts[v[0]] || 0, released: RELEASE.indexOf(String(v[6])) >= 0 ? String(v[6]) : '' })) };
  },
  getExamFull(r) { auth(r); const ex = loadExam(r.code); if (!ex) throw new Error('Exam not found'); return { exam: ex }; },
  saveExam(r) {
    auth(r);
    const e = r.exam;
    if (!e || !e.title || !Array.isArray(e.questions) || !e.questions.length) throw new Error('The exam needs a title and questions.');
    const sh = tab(TAB.EXAMS, EXAM_COLS);
    let code = e.code ? String(e.code).toUpperCase() : '';
    let row = code ? findRow(sh, 0, code) : 0;
    if (code && !row) throw new Error('Exam not found');
    if (!code) code = newCode();
    e.code = code;
    const points = e.questions.reduce((s, q) => s + (q.bonus ? 0 : (+q.points || 0)), 0);
    putBlob('exam:' + code, JSON.stringify(e));
    const open = row ? sh.getRange(row, 3).getValue() : 'no', released = row ? String(sh.getRange(row, 7).getValue() || '') : '';
    const curve = row ? String(sh.getRange(row, 8).getValue() || '') : '';
    const vals = [[code, cell(e.title), open || 'no', e.questions.length, points, String(Date.now()), released, curve]];
    if (row) sh.getRange(row, 1, 1, EXAM_COLS.length).setValues(vals);
    else sh.getRange(sh.getLastRow() + 1, 1, 1, EXAM_COLS.length).setValues(vals);
    forgetExam(code);
    rescoreExam(code);
    return { code: code };
  },
  setOpen(r) {
    auth(r);
    const sh = tab(TAB.EXAMS, EXAM_COLS);
    const row = findRow(sh, 0, String(r.code));
    if (!row) throw new Error('Exam not found');
    sh.getRange(row, 3).setValue(r.open ? 'yes' : 'no');
    return {};
  },
  /* level: '' = hidden, 'score' = total only, 'points' = + points per question, 'answers' = + their answers and the correct ones */
  setRelease(r) {
    auth(r);
    const sh = tab(TAB.EXAMS, EXAM_COLS), row = findRow(sh, 0, String(r.code));
    if (!row) throw new Error('Exam not found');
    const level = RELEASE.indexOf(String(r.level)) >= 0 ? String(r.level) : '';
    sh.getRange(row, 7).setValue(level);
    return { released: level };
  },
  /* The curve students see on their score page: null = no curve, or {type:'sqrt', k, target} (percent becomes k × √percent) */
  setCurve(r) {
    auth(r);
    const sh = tab(TAB.EXAMS, EXAM_COLS), row = findRow(sh, 0, String(r.code));
    if (!row) throw new Error('Exam not found');
    const c = r.curve, k = c ? +c.k : 0;
    const curve = c && c.type === 'sqrt' && k > 0 && k <= 20 ? { type: 'sqrt', k: k, target: Math.max(0, Math.min(100, +c.target || 0)) } : null;
    sh.getRange(row, 8).setValue(curve ? JSON.stringify(curve) : '');
    return { curve: curve };
  },
  deleteExam(r) {
    auth(r);
    const code = String(r.code);
    const sh = tab(TAB.EXAMS, EXAM_COLS);
    const row = findRow(sh, 0, code);
    if (row) sh.deleteRow(row);
    deleteBlob('exam:' + code);
    const rs = tab(TAB.RESULTS, RES_COLS);
    const all = rows(TAB.RESULTS, RES_COLS);
    for (let i = all.length - 1; i >= 0; i--) if (String(all[i][R.exam]) === code) { if (all[i][R.answers] === '#blob') deleteBlob('ans:' + all[i][R.id]); rs.getRange(i + 2, 1, 1, RES_COLS.length).clearContent(); }
    CacheService.getScriptCache().remove('sx:' + code);
    forgetExam(code);
    return {};
  },
  results(r) {
    auth(r);
    const code = String(r.code);
    const ex = r.lite ? null : loadExam(code);
    if (!r.lite && !ex) throw new Error('Exam not found');
    const er = findRow(tab(TAB.EXAMS, EXAM_COLS), 0, code);
    const open = er ? tab(TAB.EXAMS, EXAM_COLS).getRange(er, 3).getValue() === 'yes' : false;
    const rel = er ? String(tab(TAB.EXAMS, EXAM_COLS).getRange(er, 7).getValue()) : '', released = RELEASE.indexOf(rel) >= 0 ? rel : '';
    const curve = er ? readCurve(tab(TAB.EXAMS, EXAM_COLS), er) : null;
    const list = examRows(code).map(fromRow);
    if (!r.lite) return { exam: ex, open: open, released: released, curve: curve, attempts: list };
    /* the automatic refresh: a small summary per student, no answers (the teacher page asks for one student's answers when needed) */
    const m = meta(code);
    return { open: open, released: released, curve: curve, attempts: list.map(o => {
      const sc = score(o, m); let pending = 0;
      m.questions.forEach(q => { if (q.type === 'sa' && o.sa[q.id] == null) pending++; (q.parts || []).forEach(p => { if (handGraded(q, p) && o.sa[q.id + '.' + p.id] == null) pending++; }); });
      return { id: o.id, name: o.name, cls: o.cls, status: o.status, deadline: o.deadline, lastSeen: o.lastSeen, updated: o.updated, cur: o.cur,
        reconnects: o.reconnects, rejoin: o.rejoin, key: o.key, startMs: o.startMs, endMs: o.endMs, forgiven: o.forgiven, violations: o.violations, held: o.held, endedByTeacher: o.endedByTeacher,
        answered: Object.keys(o.answers || {}).length, sum: { total: sc.total, max: sc.max, pending: pending } };
    }) };
  },
  attempt(r) { auth(r); const a = getAttempt(r.id); if (!a) throw new Error('Attempt not found'); return { attempt: a.o };
  },
  teacherUpdate(r) {
    auth(r);
    const a = getAttempt(r.id);
    if (!a) throw new Error('Attempt not found');
    const c = r.changes || {};
    if (c.remove) { if (a.o.bigAnswers) deleteBlob('ans:' + a.o.id); a.sh.getRange(a.row, 1, 1, RES_COLS.length).clearContent(); return { removed: true }; }
    const o = a.o, m = meta(o.exam);
    if (c.sa) {
      setPoints(o, m, c.sa);
    }
    if (c.held != null) o.held = !!c.held;
    if ('forgiven' in c) o.forgiven = !!c.forgiven;
    if (c.addMinutes) {
      if (['in_progress', 'unlocked'].indexOf(o.status) < 0) throw new Error('Extra time can only be added while the student is taking the exam.');
      o.deadline = Math.max(o.deadline, Date.now()) + Math.max(1, Math.min(240, +c.addMinutes || 0)) * 60000;
    }
    if (c.notes) setNotes(o, m, c.notes);
    if (c.finish) {   // the teacher ends the exam of a student who never finished it (e.g. 'Allowed to continue' but never came back)
      if (['in_progress', 'unlocked'].indexOf(o.status) < 0) throw new Error('This exam has already ended.');
      o.status = 'timeup'; o.endMs = o.lastSeen || Date.now(); o.endedByTeacher = true; o.rejoin = '';
    }
    if (c.unlock) {
      if (['kicked', 'timeup', 'submitted'].indexOf(o.status) < 0 && o.status !== 'unlocked') throw new Error('This student is still taking the exam.');
      const extra = Math.max(0, +c.extraMinutes || 0) * 60000;
      const base = Math.max(o.deadline, Date.now());
      o.deadline = extra ? base + extra : o.deadline;
      if (o.deadline <= Date.now() + 15000) throw new Error('Time is over. Add extra minutes to let the student continue.');
      o.status = 'unlocked'; o.endMs = ''; o.lastSeen = Date.now(); o.rejoin = '';
    }
    putAttempt(a, m);
    return { attempt: o };
  },

    /* Apply many students' FRQ points and grading notes at once (from an imported points file). */
  teacherBulk(r) {
    auth(r);
    let done = 0; const missing = [];
    (r.updates || []).slice(0, 40).forEach(u => {
      const a = getAttempt(u.id); if (!a) { missing.push(u.id); return; }
      const m = meta(a.o.exam);
      if (u.sa) setPoints(a.o, m, u.sa);
      if (u.notes) setNotes(a.o, m, u.notes);
      putAttempt(a, m); done++;
    });
    return { done: done, missing: missing };
  },

  /* ---------- classes (roster) ---------- */
  rosterList(r) { auth(r); return { students: rosterRows() }; },
  rosterSave(r) {
    auth(r);
    const cls = clean(r.cls, 40); if (!cls) throw new Error('Give the class a name.');
    const seen = {}, names = (r.names || []).map(n => clean(n, 60)).filter(n => n && !seen[norm(n)] && (seen[norm(n)] = 1)).slice(0, 80);
    const all = rosterRows(), from = r.oldCls ? clean(r.oldCls, 40) : cls;
    const old = {}; all.filter(x => x.cls === from).forEach(x => { old[norm(x.name)] = x; });
    const mine = names.map(n => { const o = old[norm(n)]; return o ? { id: o.id, cls: cls, name: n, pin: o.pin, extra: o.extra } : { id: 's' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), cls: cls, name: n, pin: pin4(), extra: 0 }; });
    writeRoster(all.filter(x => x.cls !== from && x.cls !== cls).concat(mine));
    return { students: rosterRows() };
  },
  rosterSetExtra(r) {
    auth(r);
    const all = rosterRows(), st = all.filter(x => x.id === String(r.id))[0]; if (!st) throw new Error('Student not found');
    st.extra = Math.max(0, Math.min(240, Math.round(+r.minutes || 0))); writeRoster(all);
    return { students: rosterRows() };
  },
  rosterDeleteClass(r) { auth(r); writeRoster(rosterRows().filter(x => x.cls !== String(r.cls))); return { students: rosterRows() }; },
  rosterNewPin(r) {
    auth(r);
    const all = rosterRows(), st = all.filter(x => x.id === String(r.id))[0]; if (!st) throw new Error('Student not found');
    st.pin = pin4(); writeRoster(all); CacheService.getScriptCache().remove('pinfail:' + st.id);
    return { students: rosterRows() };
  },

  /* ---------- students ---------- */
  /* ---------- students: their score, after the teacher releases it ---------- */
  scoreInfo(r) {
    const code = String(r.code || '').toUpperCase().trim();
    const row = findRow(tab(TAB.EXAMS, EXAM_COLS), 0, code);
    if (!row) throw new Error('Exam code not found. Check the code and try again.');
    const ex = loadExam(code); if (!ex) throw new Error('Exam code not found. Check the code and try again.');
    if (ex.access !== 'roster') return { title: ex.title, open: true, noPin: true };
    return { title: ex.title, classes: rosterFor(ex.classes || []) };
  },
  myScore(r) {
    const code = String(r.code || '').toUpperCase().trim();
    const sh = tab(TAB.EXAMS, EXAM_COLS), row = findRow(sh, 0, code);
    if (!row) throw new Error('Exam code not found. Check the code and try again.');
    const m = meta(code);
    if (m.access !== 'roster') throw new Error('This exam does not use PINs. Ask your teacher for your score.');
    const st = rosterRows().filter(x => x.id === String(r.sid || ''))[0];
    if (!st || m.classes.indexOf(st.cls) < 0) throw new Error('Choose your class and your name from the list.');
    const cache = CacheService.getScriptCache(), ck = 'pinfail:' + st.id, fails = +(cache.get(ck) || 0);
    if (fails >= 5) throw new Error('Too many wrong PINs. Wait 5 minutes or ask your teacher.');
    if (String(r.pin || '').replace(/\D/g, '') !== st.pin) { cache.put(ck, String(fails + 1), 300); throw new Error('Wrong PIN. Check your PIN card and try again.'); }
    const ex = loadExam(code), rs = tab(TAB.RESULTS, RES_COLS), ar = findRow(rs, R.key, code + '|sid:' + st.id);
    const base = { title: ex.title, name: st.name };
    if (!ar) return Object.assign(base, { none: true });
    const o = getAttempt(String(rs.getRange(ar, 1).getValue())).o;
    if (o.status === 'in_progress' || o.status === 'unlocked') return Object.assign(base, { notFinished: true });
    const level = String(sh.getRange(row, 7).getValue());
    if (RELEASE.indexOf(level) < 0 || o.held) return Object.assign(base, { released: false });
    const sc = score(o, m), fail = o.status === 'kicked' && !o.forgiven;
    let pending = 0;
    const order = (o.layout && o.layout.order && o.layout.order.length ? o.layout.order : ex.questions.map(q => q.id));
    const byId = {}; ex.questions.forEach(q => { byId[q.id] = q; });
    const out = Object.assign(base, { released: true, level: level, total: fail ? 0 : sc.total, max: sc.max, fail: fail });
    const curve = readCurve(sh, row);
    if (curve && !fail && sc.max) { const cp = curvePct(sc.total, sc.max, curve.k); out.curved = { pct: cp, total: Math.round(cp * sc.max / 10) / 10 }; }
    const qs = [];
    /* a written part, for the fullest release level: the student's own answer and what was expected (the teacher's rubric) */
    const written = (x, a, rubric, cladoOnly, p) => {
      if (a.t && String(a.t).trim()) x.yourText = String(a.t).slice(0, 4000);
      if (!cladoOnly && a.g && a.g.items && a.g.items.length) { x.yourGraph = a.g; if (p) x.gcfg = { axes: p.axes !== false, xLabel: p.xLabel || '', yLabel: p.yLabel || '', xStart: p.xStart, xStep: p.xStep, yStart: p.yStart, yStep: p.yStep, ev: p.ev }; }
      if (a.c && (a.c.top || a.c.edges || a.c.labels)) x.yourClado = a.c;
      x.answered = !!(x.yourText || x.yourGraph || x.yourClado);
      if (rubric && String(rubric).trim()) x.expected = String(rubric).slice(0, 4000);
    };
    order.forEach((id, i) => {
      const q = byId[id]; if (!q) return;
      const ans = o.answers[id], opt = (o.layout && o.layout.optOrder) || {};
      const choice = (options, correct, v, key) => {
        const ord = opt[key] || options.map((_, j) => j), L = j => 'ABCDEFGH'.charAt(ord.indexOf(j));
        return { got: v != null && v === correct ? 1 : 0, yours: v == null ? null : L(v) + '. ' + String(options[v] || '(picture)'), right: L(correct) + '. ' + String(options[correct] || '(picture)') };
      };
      const item = { n: i + 1, text: String(q.text || '').slice(0, 300), max: +q.points || 0, type: q.type, bonus: !!q.bonus };
      if (q.type === 'mc' || q.type === 'tf') { const c = choice(q.options || [], q.correct, ans, id); item.points = c.got * item.max; if (level === 'answers') { item.yours = c.yours; item.right = c.right; } }
      else if (q.type === 'mcset') { item.parts = (q.parts || []).map(p => {
          if (p.kind === 'clado') { const v = o.sa[id + '.' + p.id]; if (v == null) pending++;
            const x = { label: p.label, text: String(p.text || '').slice(0, 200), max: +p.points || 0, points: v == null ? null : +v };
            if (level === 'answers') written(x, { c: ((ans || {})[p.id] || {}).c }, p.rubric, true);
            return x; }
          const c = choice(p.options || [], p.correct, (ans || {})[p.id], id + '.' + p.id);
          const x = { label: p.label, text: String(p.text || '').slice(0, 200), max: +p.points || 0, points: c.got * (+p.points || 0) }; if (level === 'answers') { x.yours = c.yours; x.right = c.right; } return x; });
        item.points = item.parts.some(x => x.points == null) ? null : item.parts.reduce((t, x) => t + x.points, 0); }
      else if (q.type === 'sa') { const v = o.sa[id]; if (v == null) { pending++; item.pending = true; } item.points = v == null ? null : +v;
        if (level === 'answers') written(item, { t: typeof ans === 'string' ? ans : '' }, q.rubric); }
      else if (q.type === 'frq') { item.parts = (q.parts || []).map(p => { const v = o.sa[id + '.' + p.id]; if (v == null) pending++;
          const x = { label: p.label, text: String(p.text || '').slice(0, 200), max: +p.points || 0, points: v == null ? null : +v };
          if (level === 'answers') written(x, (ans || {})[p.id] || {}, p.rubric, false, p);
          return x; });
        item.points = item.parts.some(x => x.points == null) ? null : item.parts.reduce((t, x) => t + x.points, 0); }
      qs.push(item);
    });
    out.pending = pending;
    if (level !== 'score') out.questions = qs;
    return out;
  },
  getExam(r) {
    const code = String(r.code || '').toUpperCase().trim();
    const sh = tab(TAB.EXAMS, EXAM_COLS);
    const row = findRow(sh, 0, code);
    if (!row) throw new Error('Exam code not found. Check the code and try again.');
    let allowed = sh.getRange(row, 3).getValue() === 'yes';
    if (!allowed && r.id) { const a = getAttempt(r.id); allowed = !!(a && a.o.exam === code); }
    if (!allowed) throw new Error('This exam is not open yet. Wait for your teacher.');
    const body = studentExam(code);
    const ex = body._ex;
    delete body._ex;
    body.classes = body.access === 'roster' ? rosterFor(ex.classes || []) : undefined;
    return { exam: body };
  },
  start(r) {
    const code = String(r.code || '').toUpperCase().trim();
    const sh = tab(TAB.EXAMS, EXAM_COLS);
    const row = findRow(sh, 0, code);
    if (!row) throw new Error('Exam code not found.');
    if (sh.getRange(row, 3).getValue() !== 'yes') throw new Error('This exam is not open yet. Wait for your teacher.');
    const m = meta(code);
    let name, cls, key, extraMs = 0;
    if (m.access === 'roster') {
      const st = rosterRows().filter(x => x.id === String(r.sid || ''))[0];
      if (!st || m.classes.indexOf(st.cls) < 0) throw new Error('Choose your class and your name from the list.');
      const cache = CacheService.getScriptCache(), ck = 'pinfail:' + st.id, fails = +(cache.get(ck) || 0);
      if (fails >= 5) throw new Error('Too many wrong PINs. Wait 5 minutes or ask your teacher.');
      if (String(r.pin || '').replace(/\D/g, '') !== st.pin) { cache.put(ck, String(fails + 1), 300); throw new Error('Wrong PIN. Check your PIN card and try again.'); }
      name = st.name; cls = st.cls; key = code + '|sid:' + st.id; extraMs = (st.extra || 0) * 60000;
    } else {
      name = clean(r.name, 60); cls = clean(r.cls, 30);
      if (!name) throw new Error('Type your name.');
      key = code + '|' + norm(name);
    }
    const rs = tab(TAB.RESULTS, RES_COLS);
    const existingRow = findRow(rs, R.key, key);
    if (existingRow) {
      const a = getAttempt(String(rs.getRange(existingRow, 1).getValue()));
      const o = a.o;
      // the same Start click arriving twice (the first reply was lost): give back the same attempt
      if (o.status === 'in_progress' && o.layout && o.layout.tok && r.layout && r.layout.tok === o.layout.tok) return { attempt: pub(o, m) };
      if (o.status === 'unlocked') { o.status = 'in_progress'; o.lastSeen = Date.now(); putAttempt(a, m); return { attempt: pub(o, m), resumed: true }; }
      if (o.status === 'in_progress') {
        // Coming back after a power cut, possibly on another computer.
        if (Date.now() - (o.lastSeen || o.updated) < ONLINE_MS)
          throw new Error('This exam is still open on another computer. If that computer stopped working, wait 2 minutes and try again, or ask your teacher.');
        rejoinGate(a, m, r);
        comeBack(o); putAttempt(a, m);
        return { attempt: pub(o, m), resumed: true };
      }
      if (o.status === 'kicked') throw new Error('Your exam was ended because you left the exam window. Ask your teacher.');
      throw new Error('You already finished this exam.');
    }
    const now = Date.now();
    const o = { id: Utilities.getUuid(), exam: code, name: name, cls: cls, status: 'in_progress', answers: {}, violations: [],
      sa: {}, forgiven: false, warn: 0, startMs: now, endMs: '', deadline: now + m.minutes * 60000 + extraMs, updated: now, key: key,
      cur: 0, lastSeen: now, reconn: 0, ver: 0, layout: cleanLayout(r.layout, m) };
    rs.getRange(rs.getLastRow() + 1, 1, 1, RES_COLS.length).setValues([toRow(o, m)]);
    return { attempt: pub(o, m) };
  },
  save(r) {
    const a = getAttempt(r.id); if (!a) throw new Error('NOT_FOUND');
    const o = a.o, m = meta(o.exam);
    if (o.status === 'in_progress') {
      takeAnswers(o, r, m);
      o.lastSeen = Date.now();
      putAttempt(a, m);
    }
    return { attempt: pub(o, m, true) };
  },
  violation(r) {
    const a = getAttempt(r.id); if (!a) throw new Error('NOT_FOUND');
    const o = a.o, m = meta(o.exam);
    if (o.status !== 'in_progress') return { attempt: pub(o, m, true) };
    takeAnswers(o, r, m);
    o.lastSeen = Date.now();
    o.violations.push({ t: Date.now(), reason: clean(r.reason, 120) || 'Left the exam window' });
    if (o.warn < m.warnings) o.warn++;
    else { o.status = 'kicked'; o.endMs = Date.now(); }
    putAttempt(a, m);
    return { attempt: pub(o, m, true) };
  },
  submit(r) {
    const a = getAttempt(r.id); if (!a) throw new Error('NOT_FOUND');
    const o = a.o, m = meta(o.exam);
    if (o.status === 'in_progress') {
      const now = Date.now(), at = sentAt(r);
      takeAnswers(o, r, m);
      o.status = (r.reason === 'timeup' || at > o.deadline + 60000) ? 'timeup' : 'submitted';
      o.endMs = Math.min(now, Math.max(at, o.startMs));
      o.lastSeen = now;
      putAttempt(a, m);
    }
    return { attempt: pub(o, m, true) };
  },
  status(r) {
    const a = getAttempt(r.id); if (!a) throw new Error('NOT_FOUND');
    return { attempt: pub(a.o, meta(a.o.exam)) };
  },
  continueExam(r) {
    const a = getAttempt(r.id); if (!a) throw new Error('NOT_FOUND');
    const m = meta(a.o.exam);
    if (a.o.status === 'unlocked') { a.o.status = 'in_progress'; a.o.lastSeen = Date.now(); putAttempt(a, m); }
    return { attempt: pub(a.o, m) };
  },
  /* The same computer opens the exam again (after a power cut, a crash or a restart). */
  resume(r) {
    const a = getAttempt(r.id); if (!a) throw new Error('NOT_FOUND');
    const o = a.o, m = meta(o.exam);
    if (o.status === 'in_progress') { rejoinGate(a, m, r); comeBack(o); putAttempt(a, m); }
    else if (o.status === 'unlocked') { o.status = 'in_progress'; o.lastSeen = Date.now(); putAttempt(a, m); }
    return { attempt: pub(o, m) };
  }
};

/* A student coming back after a cut needs a one-time code from the teacher (shown on the Results page).
   The clock stays paused until the right code is typed. */
function rejoinGate(a, m, r) {
  const o = a.o, parts = String(o.rejoin || '').split(':');
  let code = parts[0], tries = +parts[1] || 0;
  const given = String(r.rejoinCode || '').replace(/\D/g, '');
  if (!code) { code = pin4(); tries = 0; o.rejoin = code + ':0'; a.sh.getRange(a.row, R.rejoin + 1).setValue(o.rejoin); }
  if (!given) throw new Error('REJOIN_CODE: Ask your teacher for your rejoin code.');
  if (given !== code) {
    tries++;
    if (tries >= 5) { code = pin4(); tries = 0; }   // too many wrong guesses: a new code appears for the teacher
    o.rejoin = code + ':' + tries; a.sh.getRange(a.row, R.rejoin + 1).setValue(o.rejoin);
    throw new Error('WRONG_CODE: That code is not right. Ask your teacher again.');
  }
  o.rejoin = '';
}
/* Points the teacher gives for short answers and FRQ parts (keys: question id, or question id + '.' + part id). */
function setPoints(o, m, sa) {
  const one = (k, max) => { if (!(k in sa)) return; const v = sa[k];
    if (v === null || v === '') delete o.sa[k]; else o.sa[k] = Math.min(max, Math.max(0, +v || 0)); };
  m.questions.forEach(q => {
    if (q.type === 'sa') one(q.id, q.points);
    (q.parts || []).forEach(p => { if (handGraded(q, p)) one(q.id + '.' + p.id, p.points); });
  });
}
/* parts the teacher grades: every FRQ part, and cladogram parts of a multiple-choice set */
function handGraded(q, p) { return q.type === 'frq' || (q.type === 'mcset' && p.kind === 'clado'); }
/* Grading notes: the suggested points and the reason, shown to the teacher under each answer. */
function setNotes(o, m, notes) {
  const ok = {}; m.questions.forEach(q => { if (q.type === 'sa') ok[q.id] = 1; (q.parts || []).forEach(p => { if (handGraded(q, p)) ok[q.id + '.' + p.id] = 1; }); });
  o.notes = o.notes || {};
  Object.keys(notes).forEach(k => {
    if (!ok[k]) return;
    const n = notes[k];
    if (n === null) { delete o.notes[k]; return; }
    o.notes[k] = { p: n.p == null ? null : +n.p, why: String(n.why || '').slice(0, 600), flag: !!n.flag, by: String(n.by || '').slice(0, 30) };
  });
}
function rosterRows() {
  return rows(TAB.ROSTER, ROSTER_COLS).filter(v => v[0]).map(v => ({ id: String(v[0]), cls: uncell(v[1]), name: uncell(v[2]), pin: String(v[3]), extra: +v[4] || 0 }));
}
function writeRoster(list) {
  const sh = tab(TAB.ROSTER, ROSTER_COLS), n = sh.getLastRow();
  if (n > 1) sh.getRange(2, 1, n - 1, ROSTER_COLS.length).clearContent();
  list.sort((a, b) => a.cls === b.cls ? a.name.localeCompare(b.name) : a.cls.localeCompare(b.cls));
  if (list.length) sh.getRange(2, 1, list.length, ROSTER_COLS.length).setValues(list.map(x => [x.id, cell(x.cls), cell(x.name), x.pin, String(x.extra || 0)]));
}
/* what students see: names only (never the PINs) */
function rosterFor(classes) {
  const all = rosterRows();
  return classes.map(c => ({ name: c, students: all.filter(x => x.cls === c).map(x => ({ id: x.id, name: x.name })) }));
}
function pin4() { return String(1000 + Math.floor(Math.random() * 9000)); }

/* Pause the clock for the time the student's computer was off or offline. */
function comeBack(o) {
  const now = Date.now(), seen = o.lastSeen || o.updated || now;
  if (now - seen > AWAY_MS) {
    const left = o.deadline - seen;
    o.reconn = (o.reconn || 0) + 1;
    if (left <= 0) { o.status = 'timeup'; o.endMs = seen; }
    else o.deadline = now + left;
  }
  o.lastSeen = now;
}
/* When the student's computer says it saved this (an answer saved offline is sent later). */
function takeAnswers(o, r, m) {
  const ver = r.ver == null ? null : (+r.ver || 0);
  if (ver != null && ver < (o.ver || 0)) return false;           // an older copy: ignore it
  if (r.answers && inTime(o, r)) o.answers = cleanAnswers(r.answers, m);
  if (r.cur != null) o.cur = Math.max(0, parseInt(r.cur, 10) || 0);
  if (ver != null) o.ver = ver;
  return true;
}
function sentAt(r) { const now = Date.now(), at = +r.at || now; return Math.min(now, at); }
function inTime(o, r) { return sentAt(r) <= o.deadline + GRACE_MS; }
function cleanLayout(l, m) {
  if (!l || !Array.isArray(l.order)) return null;
  const ids = {}; m.questions.forEach(q => { ids[q.id] = q; });
  const order = l.order.filter(id => ids[id]);
  if (order.length !== m.questions.length) return null;
  const opt = {};
  Object.keys(l.optOrder || {}).forEach(id => { const q = ids[id], v = l.optOrder[id];
    if (q && Array.isArray(v) && v.length === q.n) opt[id] = v.map(x => parseInt(x, 10) || 0); });
  return { order: order, optOrder: opt, tok: String(l.tok || '').slice(0, 40) };
}

/* ------------------------------------------------------------------ attempts */
function getAttempt(id) {
  /* returns {sh,row,o}; o.reconn mirrors o.reconnects so it is written back */
  if (!id) return null;
  const sh = tab(TAB.RESULTS, RES_COLS);
  const row = findRow(sh, R.id, String(id));
  if (!row) return null;
  const o = fromRow(sh.getRange(row, 1, 1, RES_COLS.length).getValues()[0]); o.reconn = o.reconnects;
  return { sh: sh, row: row, o: o };
}
function putAttempt(a, m) {
  const o = a.o;
  o.updated = Date.now();
  /* Another request for the same student may have finished a moment ago (e.g. a save and a "left the window"
     report at once). Merge with what is stored now so nothing is lost: a kick or a submission is never undone. */
  const v = a.sh.getRange(a.row, 1, 1, RES_COLS.length).getValues()[0];
  if (String(v[R.id]) === o.id) {
    const curStatus = String(v[R.status]);
    if (['kicked', 'submitted', 'timeup'].indexOf(curStatus) >= 0 && o.status === 'in_progress') {
      o.status = curStatus; o.endMs = v[R.endMs] === '' ? '' : (+v[R.endMs] || '');
    }
    const seen = {}; o.violations.forEach(x => { seen[x.t + '|' + x.reason] = 1; });
    parse(v[R.viol], []).forEach(x => { if (!seen[x.t + '|' + x.reason]) o.violations.push(x); });
    o.violations.sort((x, y) => x.t - y.t);
    o.warn = Math.max(o.warn || 0, +v[R.warn] || 0);
    if ((+v[R.ver] || 0) > (o.ver || 0) && v[R.answers] !== '#blob') { o.answers = parse(v[R.answers], o.answers); o.cur = +v[R.cur] || 0; o.ver = +v[R.ver]; }
  }
  a.sh.getRange(a.row, 1, 1, RES_COLS.length).setValues([toRow(o, m)]);
}
function fromRow(v) {
  return { id: String(v[R.id]), exam: String(v[R.exam]), name: uncell(v[R.name]), cls: uncell(v[R.cls]), status: String(v[R.status]),
    answers: v[R.answers] === '#blob' ? parse(getBlob('ans:' + v[R.id]), {}) : parse(v[R.answers], {}),
    bigAnswers: v[R.answers] === '#blob', violations: parse(v[R.viol], []), sa: parse(v[R.sa], {}), forgiven: v[R.forgiven] === 'yes',
    warn: +v[R.warn] || 0, deadline: +v[R.deadline] || 0, updated: +v[R.updated] || 0, key: String(v[R.key]),
    startMs: +v[R.startMs] || 0, endMs: v[R.endMs] === '' ? '' : (+v[R.endMs] || ''),
    cur: +v[R.cur] || 0, lastSeen: +v[R.lastSeen] || 0, reconnects: +v[R.reconn] || 0, layout: parse(v[R.layout], null), ver: +v[R.ver] || 0, rejoin: String(v[R.rejoin] || ''), notes: parse(v[R.notes], {}), held: v[R.held] === 'yes', endedByTeacher: v[R.byTeacher] === 'yes' };
}
function toRow(o, m) {
  const s = score(o, m);
  const fail = o.status === 'kicked' && !o.forgiven;
  const result = fail ? 'FAIL (left window)' : (s.max ? Math.round(s.total / s.max * 1000) / 10 + '%' : '');
  const row = [];
  row[R.id] = o.id; row[R.exam] = o.exam; row[R.name] = cell(o.name); row[R.cls] = cell(o.cls); row[R.status] = o.status;
  row[R.score] = fail ? 0 : s.total; row[R.max] = s.max; row[R.result] = result; row[R.left] = o.violations.length;
  row[R.started] = stamp(o.startMs); row[R.ended] = o.endMs ? stamp(o.endMs) : ''; row[R.deadline] = String(o.deadline);
  row[R.updated] = String(o.updated); row[R.answers] = answersCell(o); row[R.viol] = JSON.stringify(o.violations);
  row[R.sa] = JSON.stringify(o.sa); row[R.forgiven] = o.forgiven ? 'yes' : 'no'; row[R.warn] = o.warn; row[R.key] = cell(o.key);
  row[R.startMs] = String(o.startMs); row[R.endMs] = o.endMs ? String(o.endMs) : '';
  row[R.cur] = String(o.cur || 0); row[R.lastSeen] = String(o.lastSeen || ''); row[R.reconn] = String(o.reconn != null ? o.reconn : (o.reconnects || 0));
  row[R.layout] = o.layout ? JSON.stringify(o.layout) : ''; row[R.ver] = String(o.ver || 0); row[R.rejoin] = o.rejoin || ''; row[R.notes] = o.notes && Object.keys(o.notes).length ? JSON.stringify(o.notes) : '';
  row[R.held] = o.held ? 'yes' : '';
  row[R.byTeacher] = o.endedByTeacher ? 'yes' : '';
  return row;
}
/* A Sheets cell holds 50,000 characters; answers with several graphs can be bigger, so those go to the Data tab. */
function answersCell(o) {
  const j = JSON.stringify(o.answers);
  if (j.length > 45000) { withLock(() => putBlob('ans:' + o.id, j)); o.bigAnswers = true; return '#blob'; }
  if (o.bigAnswers) { withLock(() => deleteBlob('ans:' + o.id)); o.bigAnswers = false; }
  return j;
}
/* square-root curve: the percent becomes k × √percent, never lower than before, at most 100 (the teacher page uses the same formula) */
function curvePct(total, max, k) {
  const p = Math.max(0, total) / max * 100;
  return Math.round(Math.min(100, Math.max(p, k * Math.sqrt(p))) * 10) / 10;
}
function readCurve(sh, row) {
  try { const c = JSON.parse(String(sh.getRange(row, 8).getValue() || '') || 'null'); return c && c.type === 'sqrt' && +c.k > 0 ? c : null; } catch (e) { return null; }
}
function score(o, m) {
  let auto = 0, sa = 0, max = 0;
  m.questions.forEach(q => {
    if (!q.bonus) max += q.points;     // a bonus question adds to the score, never to the total
    if (q.type === 'sa') { if (o.sa[q.id] != null) sa += +o.sa[q.id] || 0; }
    else if (q.type === 'frq') (q.parts || []).forEach(p => { const v = o.sa[q.id + '.' + p.id]; if (v != null) sa += +v || 0; });
    else if (q.type === 'mcset') { const a = o.answers[q.id] || {}; (q.parts || []).forEach(p => {
      if (p.kind === 'clado') { const v = o.sa[q.id + '.' + p.id]; if (v != null) sa += +v || 0; }
      else if (a[p.id] != null && a[p.id] === p.correct) auto += p.points; }); }
    else if (o.answers[q.id] != null && o.answers[q.id] === q.correct) auto += q.points;
  });
  const total = auto + sa;
  return { total: m.bonusCap ? Math.min(total, max) : total, max: max };
}
function pub(o, m, short) {
  const p = { id: o.id, status: o.status, deadline: o.deadline, warningsUsed: o.warn, warnings: m.warnings, name: o.name, cls: o.cls, ver: o.ver || 0 };
  if (!short) { p.answers = o.answers; p.cur = o.cur || 0; p.layout = o.layout || null; }
  return p;
}
function cleanAnswers(ans, m) {
  const out = {};
  m.questions.forEach(q => {
    if (!(q.id in ans)) return;
    const v = ans[q.id];
    if (q.type === 'sa') { if (v != null && String(v).trim()) out[q.id] = String(v).slice(0, 2000); }
    else if (q.type === 'frq') {
      if (!v || typeof v !== 'object') return;
      const parts = {};
      (q.parts || []).forEach(p => {
        const a = v[p.id]; if (!a || typeof a !== 'object') return;
        const e = {};
        if (a.t != null && String(a.t).trim()) e.t = String(a.t).slice(0, 4000);
        if (a.g && Array.isArray(a.g.items) && JSON.stringify(a.g).length <= 40000) {
          const g = { v: 1, items: a.g.items.slice(0, 400) };
          if (a.g.ax && typeof a.g.ax === 'object') { const x = {}; ['xl', 'yl', 'xs', 'xd', 'ys', 'yd', 'ev'].forEach(k => { if (a.g.ax[k] != null && a.g.ax[k] !== '') x[k] = String(a.g.ax[k]).slice(0, 50); }); if (Object.keys(x).length) g.ax = x; }
          if (g.items.length || g.ax) e.g = g;
        }
        if (a.c && typeof a.c === 'object' && ((Array.isArray(a.c.top) && a.c.top.length) || (Array.isArray(a.c.edges) && a.c.edges.length) || (a.c.labels && Object.keys(a.c.labels).length))
            && JSON.stringify(a.c).length <= 30000) e.c = a.c;
        if (e.t || e.g || e.c) parts[p.id] = e;
      });
      if (Object.keys(parts).length) out[q.id] = parts;
    }
    else if (q.type === 'mcset') {
      if (!v || typeof v !== 'object') return;
      const parts = {};
      (q.parts || []).forEach(p => {
        if (p.kind === 'clado') { const c = v[p.id] && v[p.id].c;
          if (c && typeof c === 'object' && ((Array.isArray(c.top) && c.top.length) || (Array.isArray(c.edges) && c.edges.length) || (c.labels && Object.keys(c.labels).length)) && JSON.stringify(c).length <= 30000) parts[p.id] = { c: c };
          return; }
        const n = parseInt(v[p.id], 10); if (n >= 0 && n < p.n) parts[p.id] = n; });
      if (Object.keys(parts).length) out[q.id] = parts;
    }
    else { const n = parseInt(v, 10); if (n >= 0 && n < q.n) out[q.id] = n; }
  });
  return out;
}
function rescoreExam(code) {
  const m = meta(code); const sh = tab(TAB.RESULTS, RES_COLS);
  const all = rows(TAB.RESULTS, RES_COLS);
  all.forEach((v, i) => { if (String(v[R.exam]) === code) sh.getRange(i + 2, 1, 1, RES_COLS.length).setValues([toRow(fromRow(v), m)]); });
}

/* ------------------------------------------------------------------ exams */
/* The student copy of an exam (no answer key), kept in the cache so 70 students opening it at once don't all read the sheet. */
function studentExam(code) {
  const c = CacheService.getScriptCache(), head = c.get('sx:' + code);
  if (head) {
    const keys = []; for (let i = 0; i < +head; i++) keys.push('sx:' + code + ':' + i);
    const got = c.getAll(keys);
    if (keys.every(k => got[k] != null)) { const b = JSON.parse(keys.map(k => got[k]).join('')); b._ex = { classes: b._classes || [] }; delete b._classes; return b; }
  }
  const ex = loadExam(code);
  const b = {
    code: code, title: ex.title, instructions: ex.instructions || '', minutes: +ex.minutes, warnings: +ex.warnings || 0,
    calc: ex.calc !== false, formulas: ex.formulas || 'ap', formulaImage: ex.formulas === 'custom' ? (ex.formulaImage || '') : '',
    access: ex.access === 'roster' ? 'roster' : 'open', shuffleQ: !!ex.shuffleQ, frqLast: ex.frqLast === false ? false : true, shuffleO: !!ex.shuffleO,
    glossary: (ex.glossary || []).slice(0, 150).map(g => ({ t: String(g.t || '').slice(0, 60), d: String(g.d || '').slice(0, 300) })).filter(g => g.t && g.d),
    questions: ex.questions.map(q => ({ id: q.id, type: q.type, text: q.text, image: q.image || '', options: q.options || [], points: +q.points || 0, bonus: q.bonus ? true : undefined,
      optImages: (q.optImages || []).some(Boolean) ? q.optImages : undefined,
      parts: q.type === 'frq' ? (q.parts || []).map(p => ({ id: p.id, label: p.label, text: p.text, points: +p.points || 0, mode: p.mode || 'text',
        axes: !!p.axes, xLabel: p.xLabel || '', yLabel: p.yLabel || '', xStart: p.xStart, xStep: p.xStep, yStart: p.yStart, yStep: p.yStep, ev: p.ev, taxa: (p.taxa || []).slice(0, 30), cstyle: p.cstyle === 'join' ? 'join' : 'draw' }))
        : q.type === 'mcset' ? (q.parts || []).map(p => ({ id: p.id, label: p.label, text: p.text, points: +p.points || 0, options: p.kind === 'clado' ? [] : (p.options || []),
            kind: p.kind === 'clado' ? 'clado' : undefined, taxa: p.kind === 'clado' ? (p.taxa || []).slice(0, 30) : undefined, cstyle: p.kind === 'clado' ? (p.cstyle === 'join' ? 'join' : 'draw') : undefined,
            optImages: (p.optImages || []).some(Boolean) ? p.optImages : undefined })) : undefined }))
  };
  try {
    const s = JSON.stringify(Object.assign({ _classes: ex.classes || [] }, b)), parts = {}; let n = 0;
    for (let i = 0; i < s.length; i += 90000) parts['sx:' + code + ':' + (n++)] = s.slice(i, i + 90000);
    if (n <= 40) { c.putAll(parts, 21600); c.put('sx:' + code, String(n), 21600); }
  } catch (x) {}
  b._ex = ex;
  return b;
}
function loadExam(code) {
  code = String(code).toUpperCase();
  const c = CacheService.getScriptCache(), head = c.get('fx:' + code);
  if (head) {
    const keys = []; for (let i = 0; i < +head; i++) keys.push('fx:' + code + ':' + i);
    const got = c.getAll(keys);
    if (keys.every(k => got[k] != null)) return JSON.parse(keys.map(k => got[k]).join(''));
  }
  const s = getBlob('exam:' + code);
  if (!s) return null;
  try {
    const parts = {}; let n = 0;
    for (let i = 0; i < s.length; i += 90000) parts['fx:' + code + ':' + (n++)] = s.slice(i, i + 90000);
    if (n <= 40) { c.putAll(parts, 21600); c.put('fx:' + code, String(n), 21600); }
  } catch (x) {}
  return JSON.parse(s);
}
function forgetExam(code) { const c = CacheService.getScriptCache(); ['meta5:', 'meta3:', 'sx:', 'fx:'].forEach(p => c.remove(p + code)); }
function meta(code) {
  const c = CacheService.getScriptCache(), k = 'meta5:' + code, s = c.get(k);
  if (s) return JSON.parse(s);
  const ex = loadExam(code); if (!ex) throw new Error('Exam not found');
  const m = { code: code, minutes: +ex.minutes || 60, warnings: +ex.warnings || 0,
    access: ex.access === 'roster' ? 'roster' : 'open', classes: (ex.classes || []).slice(), bonusCap: !!ex.bonusCap,
    questions: ex.questions.map(q => ({ id: q.id, type: q.type, points: +q.points || 0, correct: q.correct, n: (q.options || []).length, bonus: !!q.bonus,
      parts: q.type === 'frq' ? (q.parts || []).map(p => ({ id: p.id, points: +p.points || 0 }))
        : q.type === 'mcset' ? (q.parts || []).map(p => ({ id: p.id, points: +p.points || 0, correct: p.correct, n: (p.options || []).length, kind: p.kind === 'clado' ? 'clado' : undefined })) : undefined })) };
  try { c.put(k, JSON.stringify(m), 21600); } catch (x) {}
  return m;
}
function newCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', sh = tab(TAB.EXAMS, EXAM_COLS);
  for (;;) { let c = ''; for (let i = 0; i < 6; i++) c += A.charAt(Math.floor(Math.random() * A.length)); if (!findRow(sh, 0, c)) return c; }
}

/* ------------------------------------------------------------------ storage helpers */
function tab(name, cols) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < cols.length) {
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  }
  return sh;
}
/* Only the Results rows of one exam (they sit together because students start at the same time). */
function examRows(code) {
  const sh = tab(TAB.RESULTS, RES_COLS), n = sh.getLastRow();
  if (n < 2) return [];
  const ex = sh.getRange(2, R.exam + 1, n - 1, 1).getValues();
  let first = -1, last = -1;
  for (let i = 0; i < ex.length; i++) if (String(ex[i][0]) === code) { if (first < 0) first = i; last = i; }
  if (first < 0) return [];
  return sh.getRange(first + 2, 1, last - first + 1, RES_COLS.length).getValues().filter(v => String(v[R.exam]) === code);
}
function rows(name, cols) { const sh = tab(name, cols), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, cols.length).getValues(); }
function findRow(sh, col, value) {
  const n = sh.getLastRow(); if (n < 2) return 0;
  const v = sh.getRange(2, col + 1, n - 1, 1).getValues();
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === String(value) || uncell(v[i][0]) === String(value)) return i + 2;
  return 0;
}
const CHUNK = 40000;
function putBlob(key, str) {
  deleteBlob(key);
  const sh = tab(TAB.DATA, ['Key', 'Part', 'Data']);
  const out = [];
  for (let i = 0; i < str.length || i === 0; i += CHUNK) out.push([key, String(out.length), '~' + str.slice(i, i + CHUNK)]);
  sh.getRange(sh.getLastRow() + 1, 1, out.length, 3).setValues(out);
}
function getBlob(key) {
  const sh = tab(TAB.DATA, ['Key', 'Part', 'Data']), n = sh.getLastRow();
  if (n < 2) return null;
  const keys = sh.getRange(2, 1, n - 1, 1).getValues();
  let first = -1, last = -1;
  for (let i = 0; i < keys.length; i++) if (keys[i][0] === key) { if (first < 0) first = i; last = i; }
  if (first < 0) return null;
  const v = sh.getRange(first + 2, 1, last - first + 1, 3).getValues().filter(r => r[0] === key).sort((a, b) => +a[1] - +b[1]);
  return v.map(r => String(r[2]).slice(1)).join('');
}
function deleteBlob(key) {
  const sh = tab(TAB.DATA, ['Key', 'Part', 'Data']), n = sh.getLastRow();
  if (n < 2) return;
  const keys = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = keys.length - 1; i >= 0; i--) if (keys[i][0] === key) sh.deleteRow(i + 2);
}
function props() { return PropertiesService.getScriptProperties(); }
function auth(r) {
  const h = props().getProperty('PW');
  if (!h) throw new Error('NO_PASSWORD');
  if (!r.pw || hash(r.pw) !== h) throw new Error('Wrong password.');
}
function hash(pw) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pw) + '|exam-server', Utilities.Charset.UTF_8)); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function parse(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }
function clean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function norm(s) { return clean(s, 80).toLowerCase(); }
function cell(s) { s = String(s == null ? '' : s); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function uncell(s) { s = String(s == null ? '' : s); return s.charAt(0) === "'" && /^[=+\-@]/.test(s.slice(1)) ? s.slice(1) : s; }
function stamp(ms) { return ms ? Utilities.formatDate(new Date(+ms), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss') : ''; }

/** Run this once from the editor (select "authorize" above and press Run) if Google asks for permission. */
function authorize() { tab(TAB.EXAMS, EXAM_COLS); tab(TAB.RESULTS, RES_COLS); tab(TAB.DATA, ['Key', 'Part', 'Data']); }
