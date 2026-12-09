require("dotenv").config();
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const COOKIE_NAME = "ap_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dana
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash("sha256")
    .update(
      `${process.env.DB_PASSWORD || "dev-secret"}|${process.env.DB_NAME || "akademski_panel"}`,
    )
    .digest("hex");

app.use(express.json({ limit: "4mb" }));
app.use(express.static(path.join(__dirname, "public")));

const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
});

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function signSession(accountId) {
  const payload = Buffer.from(
    JSON.stringify({
      aid: Number(accountId),
      exp: Date.now() + SESSION_TTL_MS,
    }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (!parsed || typeof parsed.aid !== "number" || parsed.aid <= 0)
      return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    return parsed.aid;
  } catch {
    return null;
  }
}

function isHttpsRequest(req) {
  if (req.secure) return true;
  const proto = (req.headers["x-forwarded-proto"] || "")
    .toString()
    .split(",")[0]
    .trim();
  return proto === "https";
}

function setSessionCookie(req, res, accountId) {
  const token = signSession(accountId);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttpsRequest(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(req, res) {
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttpsRequest(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function validatePasswordStrength(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "Lozinka mora imati najmanje 8 karaktera.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Lozinka mora sadržati najmanje jedno slovo i jedan broj.";
  }
  return null;
}

function requireAuth(req, res, next) {
  const cookies = parseCookies(req);
  const accountId = verifySessionToken(cookies[COOKIE_NAME]);
  if (!accountId) {
    return res.status(401).json({ error: "Potrebna je prijava na nalog." });
  }
  req.accountId = accountId;
  return next();
}

app.get(
  "/api/health",
  asyncHandler(async (req, res) => {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: process.env.DB_NAME });
  }),
);

// --- AUTH ---
app.post(
  "/api/auth/register",
  asyncHandler(async (req, res) => {
    const {
      first_name,
      last_name,
      email,
      password,
      index_number = null,
      faculty = null,
      program = null,
      city = null,
      country = null,
    } = req.body || {};

    const cleanFirst = (first_name || "").trim();
    const cleanLast = (last_name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanFirst || !cleanLast || !cleanEmail || !password) {
      return res
        .status(400)
        .json({ error: "Ime, prezime, email i lozinka su obavezni." });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: "Unesi ispravnu email adresu." });
    }

    const passError = validatePasswordStrength(password);
    if (passError) {
      return res.status(400).json({ error: passError });
    }

    const [existing] = await pool.query(
      "SELECT id FROM account_security WHERE LOWER(email) = ? LIMIT 1",
      [cleanEmail],
    );
    if (existing.length) {
      return res
        .status(409)
        .json({ error: "Nalog sa ovim emailom već postoji." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const [maxRow] = await conn.query(
        "SELECT COALESCE(MAX(account_id), 0) AS maxId FROM account_security",
      );
      const nextAccountId = Number(maxRow[0]?.maxId || 0) + 1;

      const [profRes] = await conn.query(
        `INSERT INTO student_profile
          (account_id, first_name, last_name, index_number, city, country, faculty, program, email)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          nextAccountId,
          cleanFirst,
          cleanLast,
          index_number ? String(index_number).trim() : null,
          city ? String(city).trim() : null,
          country ? String(country).trim() : null,
          faculty ? String(faculty).trim() : null,
          program ? String(program).trim() : null,
          cleanEmail,
        ],
      );

      const profileId = profRes.insertId;

      await conn.query(
        `INSERT INTO account_security
          (account_id, profile_id, email, password_hash, last_login_at)
         VALUES (?, ?, ?, ?, NOW())`,
        [nextAccountId, profileId, cleanEmail, passwordHash],
      );

      await conn.commit();

      const [profiles] = await conn.query(
        "SELECT * FROM student_profile WHERE id = ? AND account_id = ?",
        [profileId, nextAccountId],
      );

      setSessionCookie(req, res, nextAccountId);
      return res.status(201).json({
        authenticated: true,
        accountId: nextAccountId,
        profile: profiles[0] || null,
      });
    } catch (err) {
      await conn.rollback();
      if (err && err.code === "ER_DUP_ENTRY") {
        return res
          .status(409)
          .json({ error: "Nalog sa ovim emailom već postoji." });
      }
      throw err;
    } finally {
      conn.release();
    }
  }),
);

app.post(
  "/api/auth/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({ error: "Unesi email i lozinku." });
    }

    const [secRows] = await pool.query(
      "SELECT id, account_id, profile_id, email, password_hash FROM account_security WHERE LOWER(email) = ? LIMIT 1",
      [cleanEmail],
    );

    if (!secRows.length) {
      return res.status(401).json({ error: "Pogrešan email ili lozinka." });
    }

    const sec = secRows[0];
    const ok = await bcrypt.compare(password, sec.password_hash);
    if (!ok) {
      return res.status(401).json({ error: "Pogrešan email ili lozinka." });
    }

    await pool.query(
      "UPDATE account_security SET last_login_at = NOW() WHERE id = ?",
      [sec.id],
    );

    const [profiles] = await pool.query(
      "SELECT * FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [sec.account_id],
    );

    setSessionCookie(req, res, sec.account_id);
    return res.json({
      authenticated: true,
      accountId: sec.account_id,
      profile: profiles[0] || null,
    });
  }),
);

app.post("/api/auth/logout", (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true, authenticated: false });
});

app.get(
  "/api/auth/me",
  asyncHandler(async (req, res) => {
    const cookies = parseCookies(req);
    const accountId = verifySessionToken(cookies[COOKIE_NAME]);
    if (!accountId) {
      return res.json({ authenticated: false });
    }

    const [profiles] = await pool.query(
      "SELECT * FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [accountId],
    );

    return res.json({
      authenticated: true,
      accountId,
      profile: profiles[0] || null,
    });
  }),
);

// Sve rute ispod zahtevaju prijavljenog korisnika
app.use("/api", requireAuth);

// --- SUBJECTS ---
app.get(
  "/api/subjects",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT * FROM subjects WHERE account_id = ? ORDER BY id DESC",
      [req.accountId],
    );
    res.json(rows);
  }),
);

app.post(
  "/api/subjects",
  asyncHandler(async (req, res) => {
    const {
      name,
      code,
      ects = 6,
      teaching_type = "Semestarski",
      professor = null,
      assistant = null,
      execution_month = null,
    } = req.body;
    if (!name || !code) {
      return res.status(400).json({ error: "Polja name i code su obavezna." });
    }
    const [result] = await pool.query(
      "INSERT INTO subjects (account_id, name, code, ects, teaching_type, professor, assistant, execution_month) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        req.accountId,
        name,
        code,
        Number(ects) || 6,
        teaching_type,
        professor,
        assistant,
        execution_month,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM subjects WHERE id = ? AND account_id = ?",
      [result.insertId, req.accountId],
    );
    res.status(201).json(rows[0]);
  }),
);

app.put(
  "/api/subjects/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const {
      name,
      code,
      ects,
      teaching_type,
      professor,
      assistant,
      execution_month,
    } = req.body;
    const [existing] = await pool.query(
      "SELECT * FROM subjects WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!existing.length) {
      return res.status(404).json({ error: "Predmet nije pronađen." });
    }
    const cur = existing[0];
    await pool.query(
      "UPDATE subjects SET name = ?, code = ?, ects = ?, teaching_type = ?, professor = ?, assistant = ?, execution_month = ? WHERE id = ? AND account_id = ?",
      [
        name ?? cur.name,
        code ?? cur.code,
        ects !== undefined ? Number(ects) : cur.ects,
        teaching_type ?? cur.teaching_type,
        professor !== undefined ? professor : cur.professor,
        assistant !== undefined ? assistant : cur.assistant,
        execution_month !== undefined ? execution_month : cur.execution_month,
        id,
        req.accountId,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM subjects WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    res.json(rows[0]);
  }),
);

app.delete(
  "/api/subjects/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [result] = await pool.query(
      "DELETE FROM subjects WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: "Predmet nije pronađen." });
    }
    res.json({ deleted: true, id });
  }),
);

// --- ASSESSMENTS ---
app.get(
  "/api/assessments",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT a.*, s.name AS subject_name, s.code AS subject_code
       FROM assessments a
       JOIN subjects s ON a.subject_id = s.id AND s.account_id = a.account_id
       WHERE a.account_id = ?
       ORDER BY a.id DESC`,
      [req.accountId],
    );
    res.json(rows);
  }),
);

app.post(
  "/api/assessments",
  asyncHandler(async (req, res) => {
    const {
      subject_id,
      category,
      status = "U toku",
      score_or_grade = null,
      exam_date = null,
    } = req.body;
    if (!subject_id || !category) {
      return res
        .status(400)
        .json({ error: "Polja subject_id i category su obavezna." });
    }

    const [subj] = await pool.query(
      "SELECT id FROM subjects WHERE id = ? AND account_id = ?",
      [Number(subject_id), req.accountId],
    );
    if (!subj.length) {
      return res
        .status(400)
        .json({ error: "Izabrani predmet ne pripada vašem nalogu." });
    }

    const [result] = await pool.query(
      "INSERT INTO assessments (account_id, subject_id, category, status, score_or_grade, exam_date) VALUES (?, ?, ?, ?, ?, ?)",
      [
        req.accountId,
        Number(subject_id),
        category,
        status,
        score_or_grade,
        exam_date,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM assessments WHERE id = ? AND account_id = ?",
      [result.insertId, req.accountId],
    );
    res.status(201).json(rows[0]);
  }),
);

app.put(
  "/api/assessments/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const { subject_id, category, status, score_or_grade, exam_date } =
      req.body;
    const [existing] = await pool.query(
      "SELECT * FROM assessments WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!existing.length) {
      return res.status(404).json({ error: "Ispitna obaveza nije pronađena." });
    }
    const cur = existing[0];
    const nextSubjectId =
      subject_id !== undefined ? Number(subject_id) : cur.subject_id;

    const [subj] = await pool.query(
      "SELECT id FROM subjects WHERE id = ? AND account_id = ?",
      [nextSubjectId, req.accountId],
    );
    if (!subj.length) {
      return res
        .status(400)
        .json({ error: "Izabrani predmet ne pripada vašem nalogu." });
    }

    await pool.query(
      "UPDATE assessments SET subject_id = ?, category = ?, status = ?, score_or_grade = ?, exam_date = ? WHERE id = ? AND account_id = ?",
      [
        nextSubjectId,
        category ?? cur.category,
        status ?? cur.status,
        score_or_grade !== undefined ? score_or_grade : cur.score_or_grade,
        exam_date !== undefined ? exam_date : cur.exam_date,
        id,
        req.accountId,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM assessments WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    res.json(rows[0]);
  }),
);

app.delete(
  "/api/assessments/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [result] = await pool.query(
      "DELETE FROM assessments WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: "Ispitna obaveza nije pronađena." });
    }
    res.json({ deleted: true, id });
  }),
);

// --- PROJECTS ---
app.get(
  "/api/projects",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT * FROM projects WHERE account_id = ? ORDER BY id DESC",
      [req.accountId],
    );
    res.json(rows);
  }),
);

app.post(
  "/api/projects",
  asyncHandler(async (req, res) => {
    const {
      title,
      subject_name,
      focus = null,
      deadline = null,
      status = "U toku",
      grade = null,
    } = req.body;
    if (!title || !subject_name) {
      return res
        .status(400)
        .json({ error: "Polja title i subject_name su obavezna." });
    }
    const [result] = await pool.query(
      "INSERT INTO projects (account_id, title, subject_name, focus, deadline, status, grade) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [req.accountId, title, subject_name, focus, deadline, status, grade],
    );
    const [rows] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND account_id = ?",
      [result.insertId, req.accountId],
    );
    res.status(201).json(rows[0]);
  }),
);

app.put(
  "/api/projects/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const { title, subject_name, focus, deadline, status, grade } = req.body;
    const [existing] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!existing.length) {
      return res.status(404).json({ error: "Projekat nije pronađen." });
    }
    const cur = existing[0];
    await pool.query(
      "UPDATE projects SET title = ?, subject_name = ?, focus = ?, deadline = ?, status = ?, grade = ? WHERE id = ? AND account_id = ?",
      [
        title ?? cur.title,
        subject_name ?? cur.subject_name,
        focus !== undefined ? focus : cur.focus,
        deadline !== undefined ? deadline : cur.deadline,
        status ?? cur.status,
        grade !== undefined ? grade : cur.grade,
        id,
        req.accountId,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    res.json(rows[0]);
  }),
);

app.delete(
  "/api/projects/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [result] = await pool.query(
      "DELETE FROM projects WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: "Projekat nije pronađen." });
    }
    res.json({ deleted: true, id });
  }),
);

// --- DEADLINES ---
app.get(
  "/api/deadlines",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT * FROM deadlines WHERE account_id = ? ORDER BY id DESC",
      [req.accountId],
    );
    res.json(rows);
  }),
);

app.post(
  "/api/deadlines",
  asyncHandler(async (req, res) => {
    const {
      title,
      obligation_type,
      subject_name,
      due_date,
      is_completed = false,
    } = req.body;
    if (!title || !obligation_type || !subject_name || !due_date) {
      return res.status(400).json({
        error:
          "Polja title, obligation_type, subject_name i due_date su obavezna.",
      });
    }
    const [result] = await pool.query(
      "INSERT INTO deadlines (account_id, title, obligation_type, subject_name, due_date, is_completed) VALUES (?, ?, ?, ?, ?, ?)",
      [
        req.accountId,
        title,
        obligation_type,
        subject_name,
        due_date,
        Boolean(is_completed),
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM deadlines WHERE id = ? AND account_id = ?",
      [result.insertId, req.accountId],
    );
    res.status(201).json(rows[0]);
  }),
);

app.put(
  "/api/deadlines/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const { title, obligation_type, subject_name, due_date, is_completed } =
      req.body;
    const [existing] = await pool.query(
      "SELECT * FROM deadlines WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!existing.length) {
      return res.status(404).json({ error: "Rok nije pronađen." });
    }
    const cur = existing[0];
    await pool.query(
      "UPDATE deadlines SET title = ?, obligation_type = ?, subject_name = ?, due_date = ?, is_completed = ? WHERE id = ? AND account_id = ?",
      [
        title ?? cur.title,
        obligation_type ?? cur.obligation_type,
        subject_name ?? cur.subject_name,
        due_date ?? cur.due_date,
        is_completed !== undefined
          ? Boolean(is_completed)
          : Boolean(cur.is_completed),
        id,
        req.accountId,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM deadlines WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    res.json(rows[0]);
  }),
);

app.delete(
  "/api/deadlines/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [result] = await pool.query(
      "DELETE FROM deadlines WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: "Rok nije pronađen." });
    }
    res.json({ deleted: true, id });
  }),
);

// --- STUDENT PROFILE ---
app.post(
  "/api/profile/avatar",
  asyncHandler(async (req, res) => {
    const { imageBase64 } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== "string") {
      return res.status(400).json({ error: "Slika nije poslata." });
    }

    const match = imageBase64.match(
      /^data:(image\/(jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/,
    );
    if (!match) {
      return res
        .status(400)
        .json({ error: "Dozvoljeni su samo JPG i PNG fajlovi." });
    }

    const ext = match[2] === "png" ? "png" : "jpg";
    const buffer = Buffer.from(match[3], "base64");

    if (!buffer.length || buffer.length > 2 * 1024 * 1024) {
      return res.status(400).json({ error: "Slika ne sme biti veća od 2 MB." });
    }

    const uploadDir = path.join(__dirname, "public", "uploads", "avatars");
    fs.mkdirSync(uploadDir, { recursive: true });

    const [existing] = await pool.query(
      "SELECT id, avatar_url FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [req.accountId],
    );
    if (!existing.length) {
      return res.status(404).json({ error: "Profil nije pronađen." });
    }

    const profileId = existing[0].id;
    const filename = `avatar-${req.accountId}-${profileId}-${Date.now()}.${ext}`;
    const fullPath = path.join(uploadDir, filename);
    await fs.promises.writeFile(fullPath, buffer);

    if (
      existing[0].avatar_url &&
      existing[0].avatar_url.startsWith("/uploads/avatars/")
    ) {
      const oldFile = path.join(__dirname, "public", existing[0].avatar_url);
      fs.promises.unlink(oldFile).catch(() => {});
    }

    const avatarUrl = `/uploads/avatars/${filename}`;
    await pool.query(
      "UPDATE student_profile SET avatar_url = ? WHERE id = ? AND account_id = ?",
      [avatarUrl, profileId, req.accountId],
    );
    const [rows] = await pool.query(
      "SELECT * FROM student_profile WHERE id = ? AND account_id = ?",
      [profileId, req.accountId],
    );
    res.json({ avatar_url: avatarUrl, profile: rows[0] });
  }),
);

app.get(
  "/api/profile",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT * FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [req.accountId],
    );
    res.json(rows[0] || null);
  }),
);

app.put(
  "/api/profile",
  asyncHandler(async (req, res) => {
    const {
      first_name,
      last_name,
      index_number = null,
      city = null,
      country = null,
      faculty = null,
      program = null,
      email = null,
    } = req.body;
    if (!first_name || !last_name) {
      return res
        .status(400)
        .json({ error: "Polja first_name i last_name su obavezna." });
    }
    const [existing] = await pool.query(
      "SELECT * FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [req.accountId],
    );
    if (!existing.length) {
      const [result] = await pool.query(
        "INSERT INTO student_profile (account_id, first_name, last_name, index_number, city, country, faculty, program, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          req.accountId,
          first_name,
          last_name,
          index_number,
          city,
          country,
          faculty,
          program,
          email,
        ],
      );
      const [rows] = await pool.query(
        "SELECT * FROM student_profile WHERE id = ? AND account_id = ?",
        [result.insertId, req.accountId],
      );
      return res.json(rows[0]);
    }
    const id = existing[0].id;
    await pool.query(
      "UPDATE student_profile SET first_name = ?, last_name = ?, index_number = ?, city = ?, country = ?, faculty = ?, program = ?, email = ? WHERE id = ? AND account_id = ?",
      [
        first_name,
        last_name,
        index_number,
        city,
        country,
        faculty,
        program,
        email,
        id,
        req.accountId,
      ],
    );
    const [rows] = await pool.query(
      "SELECT * FROM student_profile WHERE id = ? AND account_id = ?",
      [id, req.accountId],
    );
    res.json(rows[0]);
  }),
);

app.put(
  "/api/profile/security",
  asyncHandler(async (req, res) => {
    const { newEmail, newPassword, confirmPassword, currentPassword } =
      req.body || {};

    if (!currentPassword) {
      return res
        .status(400)
        .json({ error: "Unesi trenutnu lozinku radi potvrde." });
    }

    if (!newEmail && !newPassword) {
      return res
        .status(400)
        .json({ error: "Unesi novi email ili novu lozinku za izmenu." });
    }

    if (newPassword) {
      const passErr = validatePasswordStrength(newPassword);
      if (passErr) {
        return res.status(400).json({ error: passErr });
      }
      if (newPassword !== confirmPassword) {
        return res
          .status(400)
          .json({ error: "Nova lozinka i potvrda lozinke se ne poklapaju." });
      }
    }

    const [profileRows] = await pool.query(
      "SELECT * FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [req.accountId],
    );
    const currentDbEmail = profileRows[0]?.email || "";

    const [secRows] = await pool.query(
      "SELECT id, email, password_hash FROM account_security WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [req.accountId],
    );

    if (!secRows.length) {
      return res
        .status(404)
        .json({ error: "Bezbednosni nalog nije pronađen u bazi." });
    }

    const sec = secRows[0];
    const validPass = await bcrypt.compare(currentPassword, sec.password_hash);
    if (!validPass) {
      return res.status(401).json({ error: "Trenutna lozinka nije ispravna." });
    }

    const finalEmail = newEmail
      ? newEmail.trim().toLowerCase()
      : sec.email || currentDbEmail;
    const finalHash = newPassword
      ? await bcrypt.hash(newPassword, 10)
      : sec.password_hash;

    await pool.query(
      "UPDATE account_security SET email = ?, password_hash = ?, updated_at = NOW() WHERE id = ? AND account_id = ?",
      [finalEmail, finalHash, sec.id, req.accountId],
    );

    if (profileRows[0]) {
      await pool.query(
        "UPDATE student_profile SET email = ? WHERE id = ? AND account_id = ?",
        [finalEmail, profileRows[0].id, req.accountId],
      );
    }

    const [updatedProfileRows] = await pool.query(
      "SELECT * FROM student_profile WHERE account_id = ? ORDER BY id ASC LIMIT 1",
      [req.accountId],
    );
    res.json({
      message: "Podaci bezbednosti su uspešno ažurirani.",
      email: finalEmail,
      profile: updatedProfileRows[0] || null,
    });
  }),
);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Greška na serveru." });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Server sluša na http://127.0.0.1:${PORT}`);
});
