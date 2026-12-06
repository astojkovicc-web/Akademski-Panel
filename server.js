require('dotenv').config();
const path = require('path');
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

app.get('/api/health', asyncHandler(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true, database: process.env.DB_NAME });
}));

// --- SUBJECTS ---
app.get('/api/subjects', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM subjects ORDER BY id DESC');
  res.json(rows);
}));

app.post('/api/subjects', asyncHandler(async (req, res) => {
  const { name, code, ects = 6, teaching_type = 'Semestarski', professor = null, assistant = null, execution_month = null } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'Polja name i code su obavezna.' });
  const [result] = await pool.query(
    'INSERT INTO subjects (name, code, ects, teaching_type, professor, assistant, execution_month) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, code, Number(ects) || 6, teaching_type, professor, assistant, execution_month]
  );
  const [rows] = await pool.query('SELECT * FROM subjects WHERE id = ?', [result.insertId]);
  res.status(201).json(rows[0]);
}));

app.put('/api/subjects/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, code, ects, teaching_type, professor, assistant, execution_month } = req.body;
  const [existing] = await pool.query('SELECT * FROM subjects WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'Predmet nije pronađen.' });
  const cur = existing[0];
  await pool.query(
    'UPDATE subjects SET name = ?, code = ?, ects = ?, teaching_type = ?, professor = ?, assistant = ?, execution_month = ? WHERE id = ?',
    [
      name ?? cur.name,
      code ?? cur.code,
      ects !== undefined ? Number(ects) : cur.ects,
      teaching_type ?? cur.teaching_type,
      professor !== undefined ? professor : cur.professor,
      assistant !== undefined ? assistant : cur.assistant,
      execution_month !== undefined ? execution_month : cur.execution_month,
      id,
    ]
  );
  const [rows] = await pool.query('SELECT * FROM subjects WHERE id = ?', [id]);
  res.json(rows[0]);
}));

app.delete('/api/subjects/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [result] = await pool.query('DELETE FROM subjects WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Predmet nije pronađen.' });
  res.json({ deleted: true, id });
}));

// --- ASSESSMENTS ---
app.get('/api/assessments', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT a.*, s.name AS subject_name, s.code AS subject_code
     FROM assessments a
     JOIN subjects s ON a.subject_id = s.id
     ORDER BY a.id DESC`
  );
  res.json(rows);
}));

app.post('/api/assessments', asyncHandler(async (req, res) => {
  const { subject_id, category, status = 'U toku', score_or_grade = null, exam_date = null } = req.body;
  if (!subject_id || !category) return res.status(400).json({ error: 'Polja subject_id i category su obavezna.' });
  const [result] = await pool.query(
    'INSERT INTO assessments (subject_id, category, status, score_or_grade, exam_date) VALUES (?, ?, ?, ?, ?)',
    [Number(subject_id), category, status, score_or_grade, exam_date]
  );
  const [rows] = await pool.query('SELECT * FROM assessments WHERE id = ?', [result.insertId]);
  res.status(201).json(rows[0]);
}));

app.put('/api/assessments/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { subject_id, category, status, score_or_grade, exam_date } = req.body;
  const [existing] = await pool.query('SELECT * FROM assessments WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'Ispitna obaveza nije pronađena.' });
  const cur = existing[0];
  await pool.query(
    'UPDATE assessments SET subject_id = ?, category = ?, status = ?, score_or_grade = ?, exam_date = ? WHERE id = ?',
    [
      subject_id !== undefined ? Number(subject_id) : cur.subject_id,
      category ?? cur.category,
      status ?? cur.status,
      score_or_grade !== undefined ? score_or_grade : cur.score_or_grade,
      exam_date !== undefined ? exam_date : cur.exam_date,
      id,
    ]
  );
  const [rows] = await pool.query('SELECT * FROM assessments WHERE id = ?', [id]);
  res.json(rows[0]);
}));

app.delete('/api/assessments/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [result] = await pool.query('DELETE FROM assessments WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Ispitna obaveza nije pronađena.' });
  res.json({ deleted: true, id });
}));

// --- PROJECTS ---
app.get('/api/projects', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM projects ORDER BY id DESC');
  res.json(rows);
}));

app.post('/api/projects', asyncHandler(async (req, res) => {
  const { title, subject_name, focus = null, deadline = null, status = 'U toku', grade = null } = req.body;
  if (!title || !subject_name) return res.status(400).json({ error: 'Polja title i subject_name su obavezna.' });
  const [result] = await pool.query(
    'INSERT INTO projects (title, subject_name, focus, deadline, status, grade) VALUES (?, ?, ?, ?, ?, ?)',
    [title, subject_name, focus, deadline, status, grade]
  );
  const [rows] = await pool.query('SELECT * FROM projects WHERE id = ?', [result.insertId]);
  res.status(201).json(rows[0]);
}));

app.put('/api/projects/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { title, subject_name, focus, deadline, status, grade } = req.body;
  const [existing] = await pool.query('SELECT * FROM projects WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'Projekat nije pronađen.' });
  const cur = existing[0];
  await pool.query(
    'UPDATE projects SET title = ?, subject_name = ?, focus = ?, deadline = ?, status = ?, grade = ? WHERE id = ?',
    [
      title ?? cur.title,
      subject_name ?? cur.subject_name,
      focus !== undefined ? focus : cur.focus,
      deadline !== undefined ? deadline : cur.deadline,
      status ?? cur.status,
      grade !== undefined ? grade : cur.grade,
      id,
    ]
  );
  const [rows] = await pool.query('SELECT * FROM projects WHERE id = ?', [id]);
  res.json(rows[0]);
}));

app.delete('/api/projects/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [result] = await pool.query('DELETE FROM projects WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Projekat nije pronađen.' });
  res.json({ deleted: true, id });
}));

// --- DEADLINES ---
app.get('/api/deadlines', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM deadlines ORDER BY id DESC');
  res.json(rows);
}));

app.post('/api/deadlines', asyncHandler(async (req, res) => {
  const { title, obligation_type, subject_name, due_date, is_completed = false } = req.body;
  if (!title || !obligation_type || !subject_name || !due_date) {
    return res.status(400).json({ error: 'Polja title, obligation_type, subject_name i due_date su obavezna.' });
  }
  const [result] = await pool.query(
    'INSERT INTO deadlines (title, obligation_type, subject_name, due_date, is_completed) VALUES (?, ?, ?, ?, ?)',
    [title, obligation_type, subject_name, due_date, Boolean(is_completed)]
  );
  const [rows] = await pool.query('SELECT * FROM deadlines WHERE id = ?', [result.insertId]);
  res.status(201).json(rows[0]);
}));

app.put('/api/deadlines/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { title, obligation_type, subject_name, due_date, is_completed } = req.body;
  const [existing] = await pool.query('SELECT * FROM deadlines WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ error: 'Rok nije pronađen.' });
  const cur = existing[0];
  await pool.query(
    'UPDATE deadlines SET title = ?, obligation_type = ?, subject_name = ?, due_date = ?, is_completed = ? WHERE id = ?',
    [
      title ?? cur.title,
      obligation_type ?? cur.obligation_type,
      subject_name ?? cur.subject_name,
      due_date ?? cur.due_date,
      is_completed !== undefined ? Boolean(is_completed) : Boolean(cur.is_completed),
      id,
    ]
  );
  const [rows] = await pool.query('SELECT * FROM deadlines WHERE id = ?', [id]);
  res.json(rows[0]);
}));

app.delete('/api/deadlines/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [result] = await pool.query('DELETE FROM deadlines WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Rok nije pronađen.' });
  res.json({ deleted: true, id });
}));

// --- STUDENT PROFILE ---
app.post('/api/profile/avatar', asyncHandler(async (req, res) => {
  const { imageBase64 } = req.body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return res.status(400).json({ error: 'Slika nije poslata.' });
  }

  const match = imageBase64.match(/^data:(image\/(jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Dozvoljeni su samo JPG i PNG fajlovi.' });
  }

  const ext = match[2] === 'png' ? 'png' : 'jpg';
  const buffer = Buffer.from(match[3], 'base64');

  if (!buffer.length || buffer.length > 2 * 1024 * 1024) {
    return res.status(400).json({ error: 'Slika ne sme biti veća od 2 MB.' });
  }

  const fsSync = require('fs');
  const uploadDir = path.join(__dirname, 'public', 'uploads', 'avatars');
  fsSync.mkdirSync(uploadDir, { recursive: true });

  const [existing] = await pool.query('SELECT id, avatar_url FROM student_profile ORDER BY id ASC LIMIT 1');
  if (!existing.length) {
    return res.status(404).json({ error: 'Profil nije pronađen.' });
  }

  const profileId = existing[0].id;
  const filename = `avatar-${profileId}-${Date.now()}.${ext}`;
  const fullPath = path.join(uploadDir, filename);
  await fsSync.promises.writeFile(fullPath, buffer);

  if (existing[0].avatar_url && existing[0].avatar_url.startsWith('/uploads/avatars/')) {
    const oldFile = path.join(__dirname, 'public', existing[0].avatar_url);
    fsSync.promises.unlink(oldFile).catch(() => {});
  }

  const avatarUrl = `/uploads/avatars/${filename}`;
  await pool.query('UPDATE student_profile SET avatar_url = ? WHERE id = ?', [avatarUrl, profileId]);
  const [rows] = await pool.query('SELECT * FROM student_profile WHERE id = ?', [profileId]);
  res.json({ avatar_url: avatarUrl, profile: rows[0] });
}));

app.post('/api/profile/avatar', asyncHandler(async (req, res) => {
  const { imageBase64 } = req.body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return res.status(400).json({ error: 'Slika nije poslata.' });
  }

  const match = imageBase64.match(/^data:(image\/(jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Dozvoljeni su samo JPG i PNG fajlovi.' });
  }

  const ext = match[2] === 'png' ? 'png' : 'jpg';
  const buffer = Buffer.from(match[3], 'base64');

  if (!buffer.length || buffer.length > 2 * 1024 * 1024) {
    return res.status(400).json({ error: 'Slika ne sme biti veća od 2 MB.' });
  }

  const fsSync = require('fs');
  const uploadDir = path.join(__dirname, 'public', 'uploads', 'avatars');
  fsSync.mkdirSync(uploadDir, { recursive: true });

  const [existing] = await pool.query('SELECT id, avatar_url FROM student_profile ORDER BY id ASC LIMIT 1');
  if (!existing.length) {
    return res.status(404).json({ error: 'Profil nije pronađen.' });
  }

  const profileId = existing[0].id;
  const filename = `avatar-${profileId}-${Date.now()}.${ext}`;
  const fullPath = path.join(uploadDir, filename);
  await fsSync.promises.writeFile(fullPath, buffer);

  if (existing[0].avatar_url && existing[0].avatar_url.startsWith('/uploads/avatars/')) {
    const oldFile = path.join(__dirname, 'public', existing[0].avatar_url);
    fsSync.promises.unlink(oldFile).catch(() => {});
  }

  const avatarUrl = `/uploads/avatars/${filename}`;
  await pool.query('UPDATE student_profile SET avatar_url = ? WHERE id = ?', [avatarUrl, profileId]);
  const [rows] = await pool.query('SELECT * FROM student_profile WHERE id = ?', [profileId]);
  res.json({ avatar_url: avatarUrl, profile: rows[0] });
}));

app.get('/api/profile', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM student_profile ORDER BY id ASC LIMIT 1');
  res.json(rows[0] || null);
}));

app.put('/api/profile', asyncHandler(async (req, res) => {
  const { first_name, last_name, index_number = null, city = null, country = null, faculty = null, program = null, email = null } = req.body;
  if (!first_name || !last_name) return res.status(400).json({ error: 'Polja first_name i last_name su obavezna.' });
  const [existing] = await pool.query('SELECT * FROM student_profile ORDER BY id ASC LIMIT 1');
  if (!existing.length) {
    const [result] = await pool.query(
      'INSERT INTO student_profile (first_name, last_name, index_number, city, country, faculty, program, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [first_name, last_name, index_number, city, country, faculty, program, email]
    );
    const [rows] = await pool.query('SELECT * FROM student_profile WHERE id = ?', [result.insertId]);
    return res.json(rows[0]);
  }
  const id = existing[0].id;
  await pool.query(
    'UPDATE student_profile SET first_name = ?, last_name = ?, index_number = ?, city = ?, country = ?, faculty = ?, program = ?, email = ? WHERE id = ?',
    [first_name, last_name, index_number, city, country, faculty, program, email, id]
  );
  const [rows] = await pool.query('SELECT * FROM student_profile WHERE id = ?', [id]);
  res.json(rows[0]);
}));


app.put('/api/profile/security', asyncHandler(async (req, res) => {
  const { newEmail, newPassword, confirmPassword, currentPassword } = req.body || {};

  if (!currentPassword) {
    return res.status(400).json({ error: 'Unesi trenutnu lozinku radi potvrde.' });
  }

  if (!newEmail && !newPassword) {
    return res.status(400).json({ error: 'Unesi novi email ili novu lozinku za izmenu.' });
  }

  if (newPassword) {
    const hasLetter = /[A-Za-z]/.test(newPassword);
    const hasNumber = /\d/.test(newPassword);
    if (newPassword.length < 8 || !hasLetter || !hasNumber) {
      return res.status(400).json({ error: 'Nova lozinka mora imati najmanje 8 karaktera, uz slova i brojeve.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Nova lozinka i potvrda lozinke se ne poklapaju.' });
    }
  }

  const [profileRows] = await pool.query('SELECT * FROM student_profile ORDER BY id ASC LIMIT 1');
  const profileId = profileRows[0]?.id || 1;
  const currentDbEmail = profileRows[0]?.email || '';

  const [secRows] = await pool.query(
    'SELECT id, email, password_hash FROM account_security WHERE profile_id = ? ORDER BY id ASC LIMIT 1',
    [profileId]
  );

  if (!secRows.length) {
    return res.status(404).json({ error: 'Bezbednosni nalog nije pronađen u bazi.' });
  }

  const sec = secRows[0];
  const validPass = await bcrypt.compare(currentPassword, sec.password_hash);
  if (!validPass) {
    return res.status(401).json({ error: 'Trenutna lozinka nije ispravna.' });
  }

  const finalEmail = newEmail ? newEmail.trim() : (sec.email || currentDbEmail);
  const finalHash = newPassword ? await bcrypt.hash(newPassword, 10) : sec.password_hash;

  await pool.query(
    'UPDATE account_security SET email = ?, password_hash = ?, updated_at = NOW() WHERE id = ?',
    [finalEmail, finalHash, sec.id]
  );

  if (profileRows[0]) {
    await pool.query(
      'UPDATE student_profile SET email = ? WHERE id = ?',
      [finalEmail, profileId]
    );
  }

  const [updatedProfileRows] = await pool.query('SELECT * FROM student_profile WHERE id = ?', [profileId]);
  res.json({
    message: 'Podaci bezbednosti su uspešno ažurirani.',
    email: finalEmail,
    profile: updatedProfileRows[0] || null
  });
}));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Greška na serveru.' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Server sluša na http://127.0.0.1:${PORT}`);
});
