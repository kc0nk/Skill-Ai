'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { randomBytes } = require('node:crypto');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
app.use(express.json({ limit: '2mb' }));
app.use(session({
  secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(__dirname));

async function query(sql, params = []) {
  return pool.query(sql, params);
}

function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
  next();
}

function requireAdmin(req, res, next) {
  if (req.session.user?.role !== 'admin') return res.status(403).json({ error: 'Akses khusus admin.' });
  next();
}

async function initDb() {
  await query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL
  )`);
  await query(`CREATE TABLE IF NOT EXISTS custom_questions (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    prompt TEXT NOT NULL,
    image TEXT,
    choices JSONB NOT NULL,
    answer INTEGER NOT NULL,
    explanation TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await query(`CREATE TABLE IF NOT EXISTS time_settings (
    subject_id TEXT PRIMARY KEY,
    minutes REAL NOT NULL
  )`);
  await query(`CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    student_name TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    subject_title TEXT NOT NULL,
    correct INTEGER NOT NULL,
    total INTEGER NOT NULL,
    percent INTEGER NOT NULL,
    duration_seconds INTEGER NOT NULL,
    timed_out BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    responses JSONB NOT NULL
  )`);
  await query('DROP INDEX IF EXISTS submissions_one_subject_per_user');
  await query('ALTER TABLE submissions ADD COLUMN IF NOT EXISTS attempt_number INTEGER NOT NULL DEFAULT 1');
  await query(`CREATE TABLE IF NOT EXISTS student_subject_locks (
    username TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    locked BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (username, subject_id)
  )`);
  await query(`INSERT INTO student_subject_locks (username,subject_id,locked)
    SELECT DISTINCT username,subject_id,TRUE FROM submissions
    ON CONFLICT (username,subject_id) DO NOTHING`);

  const users = [
    ['rubyrub', 'rubyrubi123', 'Rubyrub', 'student'],
    ['dzaky', 'dzakyzak', 'Dzaky', 'admin']
  ];
  for (const [username, password, name, role] of users) {
    const hash = await bcrypt.hash(password, 12);
    await query(`INSERT INTO users (username,password_hash,name,role)
      VALUES ($1,$2,$3,$4)
      ON CONFLICT (username) DO UPDATE SET name=EXCLUDED.name, role=EXCLUDED.role`,
      [username, hash, name, role]);
  }
}

app.post('/api/login', async (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const password = String(req.body.password || '');
  const result = await query('SELECT username,password_hash,name,role FROM users WHERE username=$1', [username]);
  if (!result.rows[0] || !(await bcrypt.compare(password, result.rows[0].password_hash))) {
    return res.status(401).json({ error: 'Nama pengguna atau kata sandi tidak sesuai.' });
  }
  const { username: authenticated, name, role } = result.rows[0];
  req.session.regenerate(error => {
    if (error) return res.status(500).json({ error: 'Sesi login gagal dibuat.' });
    req.session.user = { username: authenticated, name, role };
    req.session.save(saveError => {
      if (saveError) return res.status(500).json({ error: 'Sesi login gagal disimpan.' });
      res.json({ username: authenticated, name, role });
    });
  });
});

app.post('/api/logout', requireLogin, (req, res) => {
  req.session.destroy(error => {
    if (error) return res.status(500).json({ error: 'Logout gagal.' });
    res.clearCookie('connect.sid', { httpOnly: true, sameSite: 'lax' });
    res.json({ ok: true });
  });
});

app.get('/api/questions', requireLogin, async (req, res) => {
  const result = await query('SELECT * FROM custom_questions ORDER BY created_at DESC');
  res.json(result.rows.map(row => ({ id: row.id, subjectId: row.subject_id, prompt: row.prompt, image: row.image || '', choices: row.choices, answer: row.answer, explanation: row.explanation })));
});

app.post('/api/questions', requireAdmin, async (req, res) => {
  const q = req.body;
  if (!q.subjectId || !q.prompt || !Array.isArray(q.choices) || q.choices.length !== 4) return res.status(400).json({ error: 'Data soal tidak lengkap.' });
  await query(`INSERT INTO custom_questions (id,subject_id,prompt,image,choices,answer,explanation)
    VALUES ($1,$2,$3,$4,$5,$6,$7)`, [q.id, q.subjectId, q.prompt, q.image || '', JSON.stringify(q.choices), Number(q.answer), q.explanation || '']);
  res.status(201).json({ ok: true });
});

app.delete('/api/questions/:id', requireAdmin, async (req, res) => {
  await query('DELETE FROM custom_questions WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/time-settings', requireLogin, async (req, res) => {
  const result = await query('SELECT subject_id,minutes FROM time_settings');
  res.json(Object.fromEntries(result.rows.map(row => [row.subject_id, Number(row.minutes)])));
});

app.post('/api/time-settings/:subjectId', requireAdmin, async (req, res) => {
  const minutes = Number(req.body.minutes);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 480) return res.status(400).json({ error: 'Waktu tidak valid.' });
  await query(`INSERT INTO time_settings (subject_id,minutes) VALUES ($1,$2)
    ON CONFLICT (subject_id) DO UPDATE SET minutes=EXCLUDED.minutes`, [req.params.subjectId, minutes]);
  res.json({ ok: true });
});

app.get('/api/submissions', requireLogin, async (req, res) => {
  const result = req.session.user.role === 'admin'
    ? await query('SELECT * FROM submissions ORDER BY created_at DESC')
    : await query('SELECT * FROM submissions WHERE username=$1 ORDER BY created_at DESC', [req.session.user.username]);
  res.json(result.rows.map(row => ({
    id: row.id, username: row.username, studentName: row.student_name,
    subjectId: row.subject_id, subjectTitle: row.subject_title,
    correct: row.correct, total: row.total, percent: row.percent,
    durationSeconds: row.duration_seconds, timedOut: row.timed_out,
    attemptNumber: row.attempt_number,
    createdAt: new Date(row.created_at).getTime(), responses: row.responses
  })));
});

app.post('/api/submissions', requireLogin, async (req, res) => {
  const s = req.body;
  if (req.session.user.role !== 'student') return res.status(403).json({ error: 'Hanya akun siswa yang dapat mengirim jawaban.' });
  s.username = req.session.user.username;
  s.studentName = req.session.user.name;
  const lock = await query(
    'SELECT locked FROM student_subject_locks WHERE username=$1 AND subject_id=$2',
    [s.username, s.subjectId]
  );
  if (lock.rows[0]?.locked) {
    return res.status(409).json({ error: 'Peserta sudah menyelesaikan mata pelajaran ini. Tunggu pembukaan kunci dari admin.' });
  }
  const attempt = await query(
    'SELECT COALESCE(MAX(attempt_number),0)+1 AS next_attempt FROM submissions WHERE username=$1 AND subject_id=$2',
    [s.username, s.subjectId]
  );
  const attemptNumber = Number(attempt.rows[0].next_attempt);
  await query(`INSERT INTO submissions
    (id,username,student_name,subject_id,subject_title,correct,total,percent,duration_seconds,timed_out,created_at,responses,attempt_number)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [s.id, s.username, s.studentName, s.subjectId, s.subjectTitle, s.correct, s.total, s.percent,
     s.durationSeconds, !!s.timedOut, new Date(s.createdAt), JSON.stringify(s.responses), attemptNumber]);
  await query(`INSERT INTO student_subject_locks (username,subject_id,locked)
    VALUES ($1,$2,TRUE)
    ON CONFLICT (username,subject_id) DO UPDATE SET locked=TRUE,updated_at=NOW()`,
    [s.username, s.subjectId]);
  res.status(201).json({ ok: true, attemptNumber });
});

app.get('/api/locks', requireLogin, async (req, res) => {
  const result = req.session.user.role === 'admin'
    ? await query('SELECT username,subject_id,locked FROM student_subject_locks')
    : await query('SELECT username,subject_id,locked FROM student_subject_locks WHERE username=$1', [req.session.user.username]);
  res.json(Object.fromEntries(result.rows.filter(row => row.locked).map(row => [`${row.username}:${row.subject_id}`, true])));
});

app.post('/api/submissions/reset/:username/:subjectId', requireAdmin, async (req, res) => {
  await query(`INSERT INTO student_subject_locks (username,subject_id,locked)
    VALUES ($1,$2,FALSE)
    ON CONFLICT (username,subject_id) DO UPDATE SET locked=FALSE,updated_at=NOW()`,
    [req.params.username, req.params.subjectId]);
  res.json({ ok: true });
});

app.post('/api/submissions/reset/:username', requireAdmin, async (req, res) => {
  await query(`INSERT INTO student_subject_locks (username,subject_id,locked)
    SELECT DISTINCT $1,subject_id,FALSE FROM submissions WHERE username=$1
    ON CONFLICT (username,subject_id) DO UPDATE SET locked=FALSE,updated_at=NOW()`,
    [req.params.username]);
  res.json({ ok: true });
});

app.get('/api/admin/users', requireAdmin, async (req, res) => {
  const result = await query("SELECT id,username,name,role FROM users WHERE role='student' ORDER BY name,username");
  res.json(result.rows);
});

app.post('/api/admin/users', requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Nama harus terdiri dari 2 sampai 80 karakter.' });
  if (!/^[a-z0-9_-]{3,32}$/.test(username)) return res.status(400).json({ error: 'Username harus 3–32 karakter: huruf kecil, angka, _ atau -.' });
  if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'Kata sandi harus 8 sampai 128 karakter.' });
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await query(`INSERT INTO users (username,password_hash,name,role)
      VALUES ($1,$2,$3,'student') RETURNING id,username,name,role`, [username, passwordHash, name]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Username sudah digunakan.' });
    throw error;
  }
});

app.delete('/api/admin/users/:username', requireAdmin, async (req, res) => {
  const username = String(req.params.username || '').trim().toLowerCase();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const account = await client.query(
      "DELETE FROM users WHERE username=$1 AND role='student' RETURNING username",
      [username]
    );
    if (!account.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
    }
    await client.query('DELETE FROM submissions WHERE username=$1', [username]);
    await client.query('DELETE FROM student_subject_locks WHERE username=$1', [username]);
    await client.query('COMMIT');
    res.json({ ok: true, username });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

app.get('/api/admin/database', requireAdmin, async (req, res) => {
  const [users, questions, submissions] = await Promise.all([
    query('SELECT id,username,name,role FROM users ORDER BY id'),
    query('SELECT COUNT(*)::int AS count FROM custom_questions'),
    query('SELECT COUNT(*)::int AS count FROM submissions')
  ]);
  res.json({ users: users.rows, questionCount: questions.rows[0].count, submissionCount: submissions.rows[0].count });
});

initDb().then(() => {
  const port = process.env.PORT || 3000;
  app.listen(port, '0.0.0.0', () => console.log(`Ruang Uji berjalan pada port ${port}`));
}).catch(error => { console.error('Gagal menginisialisasi database:', error); process.exit(1); });
