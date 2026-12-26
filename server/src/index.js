require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin'
    );
    CREATE TABLE IF NOT EXISTS tickets (
      id SERIAL PRIMARY KEY,
      subject TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open',
      priority TEXT NOT NULL DEFAULT 'Medium',
      category TEXT NOT NULL DEFAULT 'General',
      requester TEXT NOT NULL,
      assignee TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const hash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Alex Nguyen', 'admin@helpdesk.local', $1, 'admin')
     ON CONFLICT (email) DO NOTHING`,
    [hash]
  );

  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM tickets');
  if (rows[0].count === 0) {
    await pool.query(`
      INSERT INTO tickets (subject, description, status, priority, category, requester, assignee)
      VALUES
      ('Cannot connect to office Wi-Fi', 'Laptop shows connected but no internet access.', 'Open', 'High', 'Network', 'Sarah Chen', 'Alex Nguyen'),
      ('Microsoft Outlook is not syncing', 'Outlook stopped syncing emails this morning.', 'In Progress', 'Medium', 'Software', 'David Kim', 'Alex Nguyen'),
      ('VPN access request', 'Need VPN access for the new remote work policy.', 'Pending', 'Low', 'Access', 'Minh Tran', 'Jordan Lee'),
      ('Laptop battery draining quickly', 'Battery drops from 80% to 20% within an hour.', 'Resolved', 'Medium', 'Hardware', 'Emma Wilson', 'Alex Nguyen'),
      ('Shared folder permission denied', 'Cannot access the Finance shared drive.', 'Open', 'High', 'Access', 'James Brown', 'Jordan Lee'),
      ('Printer not responding', 'Office printer HP-2200 is offline for all staff.', 'In Progress', 'Medium', 'Hardware', 'Lisa Park', 'Alex Nguyen')
    `);
  }
}

function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/tickets', auth, async (req, res) => {
  const { status, priority, search } = req.query;
  const clauses = [];
  const values = [];
  if (status && status !== 'All') { values.push(status); clauses.push(`status = $${values.length}`); }
  if (priority && priority !== 'All') { values.push(priority); clauses.push(`priority = $${values.length}`); }
  if (search) { values.push(`%${search}%`); clauses.push(`(subject ILIKE $${values.length} OR requester ILIKE $${values.length})`); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT *, to_char(created_at, 'DD Mon YYYY') AS created FROM tickets ${where} ORDER BY created_at DESC`,
    values
  );
  res.json(result.rows);
});

app.post('/api/tickets', auth, async (req, res) => {
  const { subject, description = '', priority = 'Medium', category = 'General', requester, assignee } = req.body;
  if (!subject || !requester) return res.status(400).json({ error: 'Subject and requester are required' });
  const result = await pool.query(
    `INSERT INTO tickets (subject, description, priority, category, requester, assignee)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [subject, description, priority, category, requester, assignee || null]
  );
  res.status(201).json(result.rows[0]);
});

app.patch('/api/tickets/:id', auth, async (req, res) => {
  const fields = ['subject', 'description', 'status', 'priority', 'category', 'requester', 'assignee'];
  const entries = Object.entries(req.body).filter(([key]) => fields.includes(key));
  if (!entries.length) return res.status(400).json({ error: 'No valid fields supplied' });
  const set = entries.map(([key], i) => `${key} = $${i + 1}`).join(', ');
  const values = entries.map(([, value]) => value);
  values.push(req.params.id);
  const result = await pool.query(
    `UPDATE tickets SET ${set}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`,
    values
  );
  if (!result.rows[0]) return res.status(404).json({ error: 'Ticket not found' });
  res.json(result.rows[0]);
});

app.get('/api/stats', auth, async (_req, res) => {
  const result = await pool.query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'Open')::int AS open,
      COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress,
      COUNT(*) FILTER (WHERE status = 'Resolved')::int AS resolved,
      COUNT(*) FILTER (WHERE priority = 'High')::int AS high
    FROM tickets
  `);
  res.json(result.rows[0]);
});

initDb()
  .then(() => app.listen(process.env.PORT || 4000, () => console.log(`Helpdesk API on port ${process.env.PORT || 4000}`)))
  .catch((error) => { console.error(error); process.exit(1); });
