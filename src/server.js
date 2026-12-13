const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');

const { loadEnv } = require('./env');
loadEnv();

const { initDatabase, safeJsonParseArray, buildConsentedIntroView, UPLOADS_DIR } = require('./db');
const { hashSecret, verifySecret, generateAccessCode, signToken, verifyToken, parseCookies } = require('./auth');
const {
  isSupabaseEnabled,
  hasServiceRoleKey,
  getSupabasePublicConfig,
  createSupabaseAdminClient
} = require('./supabase');
const { handleSupabaseApiRoute } = require('./supabase-routes');

const PUBLIC_DIR = fs.existsSync(path.join(__dirname, '..', 'public'))
  ? path.join(__dirname, '..', 'public')
  : path.join(process.cwd(), 'public');
let SUPABASE_UMD_PATH = path.join(
  __dirname,
  '..',
  'node_modules',
  '@supabase',
  'supabase-js',
  'dist',
  'umd',
  'supabase.js'
);
try {
  SUPABASE_UMD_PATH = require.resolve('@supabase/supabase-js/dist/umd/supabase.js');
} catch {
  // Keep path fallback above
}

async function sendStaticFile(res, filePath, contentType, isHead) {
  setSecurityHeaders(res);
  res.writeHead(200, { 'Content-Type': contentType });
  if (isHead) {
    res.end();
    return;
  }
  const buf = await fs.promises.readFile(filePath);
  res.end(buf);
}

const ALLOWED_CONNECTION_TYPES = new Set([
  '',
  'A meaningful relationship.',
  'Someone to spend time with.',
  'Friendship first.',
  'Someone with similar interests.',
  'Open to seeing where things go.'
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

function sendJson(res, status, data, extraHeaders = {}) {
  setSecurityHeaders(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function setCookieHeader(name, value, maxAgeSeconds) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/'
  ];
  if (typeof maxAgeSeconds === 'number') {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  return parts.join('; ');
}

function readRawBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = await readRawBody(req, 1024 * 1024);
  if (!raw.length) return {};
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { statusCode: 400 });
  }
}

/**
 * Lightweight, safe multipart/form-data parser for optional story image uploads.
 */
function parseMultipartForm(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!match) throw Object.assign(new Error('Invalid multipart boundary'), { statusCode: 400 });
  const boundary = match[1] || match[2];
  const boundaryBuf = Buffer.from(`--${boundary}`, 'latin1');

  const fields = {};
  const files = {};
  let pos = buffer.indexOf(boundaryBuf);
  if (pos === -1) return { fields, files };

  while (pos !== -1) {
    pos += boundaryBuf.length;
    if (buffer.slice(pos, pos + 2).toString('latin1') === '--') break;
    if (buffer.slice(pos, pos + 2).toString('latin1') === '\r\n') pos += 2;

    const nextBoundary = buffer.indexOf(boundaryBuf, pos);
    if (nextBoundary === -1) break;

    const part = buffer.slice(pos, nextBoundary - 2); // strip trailing \r\n
    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n', 'latin1'));
    if (headerEnd === -1) {
      pos = nextBoundary;
      continue;
    }

    const headerStr = part.slice(0, headerEnd).toString('utf8');
    const bodyBuf = part.slice(headerEnd + 4);
    const dispMatch = /name="([^"]+)"/i.exec(headerStr);
    if (dispMatch) {
      const fieldName = dispMatch[1];
      const fileMatch = /filename="([^"]*)"/i.exec(headerStr);
      const typeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headerStr);
      if (fileMatch && fileMatch[1]) {
        files[fieldName] = {
          originalName: fileMatch[1],
          mimeType: (typeMatch ? typeMatch[1].trim().toLowerCase() : ''),
          buffer: bodyBuf
        };
      } else {
        fields[fieldName] = bodyBuf.toString('utf8');
      }
    }
    pos = nextBoundary;
  }

  return { fields, files };
}

function detectImageExtension(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return '.png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

function cleanStr(val, maxLen = 1000) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidDateStr(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
}

function sanitizeDatesArray(arr) {
  if (!Array.isArray(arr)) return [];
  const unique = new Set();
  for (const item of arr) {
    if (isValidDateStr(item)) unique.add(item);
    if (unique.size >= 60) break;
  }
  return Array.from(unique).sort();
}

function validateAndNormalizeRegistration(body) {
  const errors = [];

  const fullName = cleanStr(body.fullName, 120);
  if (fullName.length < 2) errors.push('Full Name is required (at least 2 characters).');

  const age = Number(body.age);
  if (!Number.isInteger(age) || age < 18 || age > 99) {
    errors.push('You must be at least 18 years old to register (valid numeric age 18–99).');
  }

  let heightCm = 0;
  let heightDisplay = '';
  if (body.heightUnit === 'ft_in') {
    const feet = Number(body.heightFeet);
    const inches = Number(body.heightInches || 0);
    if (!Number.isFinite(feet) || feet < 4 || feet > 7 || !Number.isFinite(inches) || inches < 0 || inches > 11) {
      errors.push('Please enter a valid height in feet and inches (4–7 ft, 0–11 in).');
    } else {
      heightCm = Math.round(((feet * 12) + inches) * 2.54 * 10) / 10;
      heightDisplay = `${feet} ft ${inches} in (${Math.round(heightCm)} cm)`;
    }
  } else {
    const cm = Number(body.heightCm);
    if (!Number.isFinite(cm) || cm < 120 || cm > 230) {
      errors.push('Please enter a valid height in centimetres (120–230 cm).');
    } else {
      heightCm = Math.round(cm * 10) / 10;
      heightDisplay = `${heightCm} cm`;
    }
  }

  const weightKg = Number(body.weightKg);
  if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 250) {
    errors.push('Please enter a valid weight in kilograms (30–250 kg).');
  }

  const email = cleanStr(body.email, 180).toLowerCase();
  if (!isValidEmail(email)) {
    errors.push('Please enter a valid email address (any provider is accepted).');
  }

  const phone = cleanStr(body.phone, 30);
  if (phone && !/^[+\d\s()-]{7,20}$/.test(phone)) {
    errors.push('If provided, please enter a valid phone number.');
  }

  const instagramPrivate = cleanStr(body.instagramPrivate, 150);
  const displayName = cleanStr(body.displayName, 80);
  const instagramPublic = cleanStr(body.instagramPublic, 150);
  const shortIntro = cleanStr(body.shortIntro, 400);
  const aboutMeLetter = cleanStr(body.aboutMeLetter, 4000);
  const hobbies = cleanStr(body.hobbies, 600);
  const conversationStarters = cleanStr(body.conversationStarters, 600);

  const connectionType = cleanStr(body.connectionType, 100);
  if (!ALLOWED_CONNECTION_TYPES.has(connectionType)) {
    errors.push('Invalid connection preference option selected.');
  }

  const availableDates = sanitizeDatesArray(body.availableDates);

  if (body.consentAgeTerms !== true) {
    errors.push('You must confirm you are at least 18 years old and agree to the privacy policy and terms.');
  }

  return {
    errors,
    data: {
      fullName,
      age,
      heightCm,
      heightDisplay,
      weightKg: Math.round(weightKg * 10) / 10,
      email,
      phone,
      instagramPrivate,
      displayName,
      instagramPublic,
      shortIntro,
      aboutMeLetter,
      hobbies,
      conversationStarters,
      connectionType,
      shareDisplayName: body.shareDisplayName !== false ? 1 : 0,
      shareAboutMe: body.shareAboutMe !== false ? 1 : 0,
      shareShortIntro: body.shareShortIntro !== false ? 1 : 0,
      shareHobbies: body.shareHobbies !== false ? 1 : 0,
      shareStarters: body.shareStarters !== false ? 1 : 0,
      shareConnectionType: body.shareConnectionType !== false ? 1 : 0,
      shareInstagram: body.shareInstagram === true ? 1 : 0,
      consentAgeTerms: 1,
      consentShareIntro: body.consentShareIntro === true ? 1 : 0,
      availableDates
    }
  };
}

function formatStudentForAdmin(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    age: row.age,
    heightCm: row.height_cm,
    heightDisplay: row.height_display,
    weightKg: row.weight_kg,
    email: row.email,
    phone: row.phone,
    instagramPrivate: row.instagram_private,
    displayName: row.display_name,
    instagramPublic: row.instagram_public,
    shortIntro: row.short_intro,
    aboutMeLetter: row.about_me_letter,
    hobbies: row.hobbies,
    conversationStarters: row.conversation_starters,
    connectionType: row.connection_type,
    sharingPreferences: {
      consentShareIntro: Boolean(row.consent_share_intro),
      shareDisplayName: Boolean(row.share_display_name),
      shareAboutMe: Boolean(row.share_about_me),
      shareShortIntro: Boolean(row.share_short_intro),
      shareHobbies: Boolean(row.share_hobbies),
      shareStarters: Boolean(row.share_starters),
      shareConnectionType: Boolean(row.share_connection_type),
      shareInstagram: Boolean(row.share_instagram)
    },
    availableDates: safeJsonParseArray(row.available_dates),
    status: row.status,
    adminNotes: row.admin_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function formatStudentForSelf(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    age: row.age,
    heightDisplay: row.height_display,
    weightKg: row.weight_kg,
    email: row.email,
    phone: row.phone,
    instagramPrivate: row.instagram_private,
    displayName: row.display_name,
    instagramPublic: row.instagram_public,
    shortIntro: row.short_intro,
    aboutMeLetter: row.about_me_letter,
    hobbies: row.hobbies,
    conversationStarters: row.conversation_starters,
    connectionType: row.connection_type,
    sharingPreferences: {
      consentShareIntro: Boolean(row.consent_share_intro),
      shareDisplayName: Boolean(row.share_display_name),
      shareAboutMe: Boolean(row.share_about_me),
      shareShortIntro: Boolean(row.share_short_intro),
      shareHobbies: Boolean(row.share_hobbies),
      shareStarters: Boolean(row.share_starters),
      shareConnectionType: Boolean(row.share_connection_type),
      shareInstagram: Boolean(row.share_instagram)
    },
    availableDates: safeJsonParseArray(row.available_dates),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function createApp(options = {}) {
  const useSupabase = !options.dbPath && isSupabaseEnabled();
  const skipLocalDb = Boolean(options.serverless || (process.env.VERCEL && !options.dbPath));
  const db = skipLocalDb ? null : initDatabase(options.dbPath);

  function getAdminSession(req) {
    if (!db) return null;
    const cookies = parseCookies(req);
    const token = cookies.ek_tara_admin_session;
    const payload = verifyToken(token, 'admin');
    if (!payload) return null;
    const admin = db.prepare('SELECT id, username FROM admins WHERE id = ?').get(payload.adminId);
    return admin || null;
  }

  function getStudentSession(req) {
    if (!db) return null;
    const cookies = parseCookies(req);
    const token = cookies.ek_tara_student_session;
    const payload = verifyToken(token, 'student');
    if (!payload) return null;
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(payload.studentId);
    return student || null;
  }

  function getStudentConnectionsView(studentId) {
    const rows = db.prepare(`
      SELECT * FROM connections
      WHERE student_a_id = ? OR student_b_id = ?
      ORDER BY updated_at DESC
    `).all(studentId, studentId);

    return rows.map((conn) => {
      const isA = conn.student_a_id === studentId;
      const partnerId = isA ? conn.student_b_id : conn.student_a_id;
      const partner = db.prepare('SELECT * FROM students WHERE id = ?').get(partnerId);
      const myResponse = isA ? conn.student_a_response : conn.student_b_response;
      const partnerResponse = isA ? conn.student_b_response : conn.student_a_response;
      const bothAccepted = conn.student_a_response === 'accepted' && conn.student_b_response === 'accepted';
      const myDateConfirmed = isA ? Boolean(conn.student_a_date_confirmed) : Boolean(conn.student_b_date_confirmed);
      const partnerDateConfirmed = isA ? Boolean(conn.student_b_date_confirmed) : Boolean(conn.student_a_date_confirmed);

      return {
        id: conn.id,
        status: conn.status,
        myResponse,
        partnerResponse,
        bothAccepted,
        mutualDates: safeJsonParseArray(conn.mutual_dates),
        proposedDate: conn.proposed_date,
        proposedTime: conn.proposed_time,
        proposedSpot: conn.proposed_spot,
        myDateConfirmed,
        partnerDateConfirmed,
        partnerIntro: buildConsentedIntroView(partner, bothAccepted),
        createdAt: conn.created_at,
        updatedAt: conn.updated_at
      };
    });
  }

  const supabaseAdmin = useSupabase && hasServiceRoleKey() ? createSupabaseAdminClient() : null;

  async function handleRequest(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;
    const method = req.method.toUpperCase();

    try {
      // --- HEALTH & PUBLIC SUPABASE CONFIG ---
      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          service: 'EK TARA',
          backend: useSupabase ? 'supabase' : 'sqlite',
          hasServiceRole: Boolean(supabaseAdmin)
        });
      }

      if (pathname === '/api/config' && method === 'GET') {
        if (!useSupabase) {
          return sendJson(res, 200, { ok: true, supabaseEnabled: false, supabaseUrl: '', supabasePublishableKey: '' });
        }
        return sendJson(res, 200, { ok: true, ...getSupabasePublicConfig() });
      }

      if (pathname === '/vendor/supabase.js' && (method === 'GET' || method === 'HEAD')) {
        if (fs.existsSync(SUPABASE_UMD_PATH)) {
          return await sendStaticFile(res, SUPABASE_UMD_PATH, 'application/javascript; charset=utf-8', method === 'HEAD');
        }
        return sendJson(res, 404, { error: 'Supabase client bundle not found' });
      }

      if (useSupabase && pathname.startsWith('/api/')) {
        const handled = await handleSupabaseApiRoute({
          req,
          res,
          url,
          pathname,
          method,
          supabaseAdmin,
          sendJson,
          setCookieHeader,
          readJsonBody,
          readRawBody,
          parseMultipartForm,
          validateAndNormalizeRegistration,
          detectImageExtension,
          cleanStr,
          isValidEmail,
          isValidDateStr
        });
        if (handled) return;
      }

      if (!db && pathname.startsWith('/api/')) {
        if (pathname === '/api/student/logout' && method === 'POST') {
          return sendJson(res, 200, { ok: true }, { 'Set-Cookie': setCookieHeader('ek_tara_student_session', '', 0) });
        }
        if (pathname === '/api/admin/logout' && method === 'POST') {
          return sendJson(res, 200, { ok: true }, { 'Set-Cookie': setCookieHeader('ek_tara_admin_session', '', 0) });
        }
        if ((pathname === '/api/student/me' || pathname === '/api/admin/session') && method === 'GET') {
          return sendJson(res, 401, { ok: false, authenticated: false });
        }
        return sendJson(res, 503, {
          ok: false,
          error: 'Local SQLite fallback is disabled in serverless mode. Authenticate via Supabase Auth or configure SUPABASE_SERVICE_ROLE_KEY.'
        });
      }

      // --- PUBLIC: REGISTER STUDENT ---
      if (pathname === '/api/registrations' && method === 'POST') {
        const body = await readJsonBody(req);
        const { errors, data } = validateAndNormalizeRegistration(body);
        if (errors.length > 0) {
          return sendJson(res, 400, { ok: false, error: errors[0], errors });
        }

        const existing = db.prepare('SELECT id FROM students WHERE LOWER(email) = LOWER(?)').get(data.email);
        if (existing) {
          return sendJson(res, 409, {
            ok: false,
            error: 'This email address is already registered with EK TARA. Use "Manage My Profile" to update your availability or details.'
          });
        }

        const accessCode = generateAccessCode();
        const accessCodeHash = hashSecret(accessCode);
        const now = new Date().toISOString();

        const result = db.prepare(`
          INSERT INTO students (
            full_name, age, height_cm, height_display, weight_kg,
            email, phone, instagram_private,
            display_name, instagram_public, short_intro, about_me_letter,
            hobbies, conversation_starters, connection_type,
            share_display_name, share_about_me, share_short_intro,
            share_hobbies, share_starters, share_connection_type, share_instagram,
            consent_age_terms, consent_share_intro,
            available_dates, access_code_hash, status, created_at, updated_at
          ) VALUES (
            ?, ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?,
            ?, ?, 'active', ?, ?
          )
        `).run(
          data.fullName, data.age, data.heightCm, data.heightDisplay, data.weightKg,
          data.email, data.phone, data.instagramPrivate,
          data.displayName, data.instagramPublic, data.shortIntro, data.aboutMeLetter,
          data.hobbies, data.conversationStarters, data.connectionType,
          data.shareDisplayName, data.shareAboutMe, data.shareShortIntro,
          data.shareHobbies, data.shareStarters, data.shareConnectionType, data.shareInstagram,
          data.consentAgeTerms, data.consentShareIntro,
          JSON.stringify(data.availableDates), accessCodeHash, now, now
        );

        return sendJson(res, 201, {
          ok: true,
          studentId: Number(result.lastInsertRowid),
          accessCode,
          message: "You're officially part of EK TARA!"
        });
      }

      // --- PUBLIC: APPROVED STORIES ---
      if (pathname === '/api/stories' && method === 'GET') {
        const rows = db.prepare(`
          SELECT id, author_name, is_anonymous, story_text, photo_filename, created_at
          FROM testimonials
          WHERE status = 'approved' AND permission_granted = 1
          ORDER BY created_at DESC
          LIMIT 30
        `).all();

        const stories = rows.map((r) => ({
          id: r.id,
          authorName: r.is_anonymous ? 'Anonymous NITA Student' : r.author_name,
          storyText: r.story_text,
          photoUrl: r.photo_filename ? `/uploads/${encodeURIComponent(r.photo_filename)}` : null,
          createdAt: r.created_at
        }));

        return sendJson(res, 200, { ok: true, stories });
      }

      // --- PUBLIC: SUBMIT STORY (WITH OPTIONAL PHOTO) ---
      if (pathname === '/api/stories' && method === 'POST') {
        const contentType = (req.headers['content-type'] || '').toLowerCase();
        let fields = {};
        let uploadedFile = null;

        if (contentType.startsWith('multipart/form-data')) {
          const raw = await readRawBody(req, 4 * 1024 * 1024);
          const parsed = parseMultipartForm(raw, req.headers['content-type']);
          fields = parsed.fields;
          uploadedFile = parsed.files.photo || null;
        } else {
          fields = await readJsonBody(req);
        }

        const isAnonymous = fields.isAnonymous === true || fields.isAnonymous === 'true' || fields.isAnonymous === 'on' ? 1 : 0;
        const permissionGranted = fields.permissionGranted === true || fields.permissionGranted === 'true' || fields.permissionGranted === 'on' ? 1 : 0;
        const authorName = isAnonymous ? 'Anonymous NITA Student' : cleanStr(fields.authorName, 80);
        const storyText = cleanStr(fields.storyText, 1500);

        if (!isAnonymous && authorName.length < 2) {
          return sendJson(res, 400, { ok: false, error: 'Please provide your name/nickname or choose Anonymous.' });
        }
        if (storyText.length < 15) {
          return sendJson(res, 400, { ok: false, error: 'Please write at least 15 characters for your story.' });
        }
        if (!permissionGranted) {
          return sendJson(res, 400, { ok: false, error: 'Explicit permission is required before submitting a story or photo.' });
        }

        let photoFilename = '';
        if (uploadedFile && uploadedFile.buffer && uploadedFile.buffer.length > 0) {
          if (uploadedFile.buffer.length > 3 * 1024 * 1024) {
            return sendJson(res, 400, { ok: false, error: 'Photo must be under 3 MB.' });
          }
          const ext = detectImageExtension(uploadedFile.buffer);
          if (!ext) {
            return sendJson(res, 400, { ok: false, error: 'Only valid PNG, JPEG, or WebP images are allowed.' });
          }
          photoFilename = `story_${crypto.randomBytes(12).toString('hex')}${ext}`;
          fs.writeFileSync(path.join(UPLOADS_DIR, photoFilename), uploadedFile.buffer);
        }

        const now = new Date().toISOString();
        db.prepare(`
          INSERT INTO testimonials (author_name, is_anonymous, story_text, photo_filename, permission_granted, status, created_at)
          VALUES (?, ?, ?, ?, ?, 'pending', ?)
        `).run(authorName, isAnonymous, storyText, photoFilename, permissionGranted, now);

        return sendJson(res, 201, {
          ok: true,
          message: 'Thank you for sharing! Your story has been submitted for review and will only be published with your explicit consent.'
        });
      }

      // --- PUBLIC: FEEDBACK / CONTACT / SAFETY REPORT ---
      if (pathname === '/api/feedback' && method === 'POST') {
        const body = await readJsonBody(req);
        const kind = ['feedback', 'safety_report', 'contact'].includes(body.kind) ? body.kind : 'feedback';
        const reporterEmail = cleanStr(body.email, 180).toLowerCase();
        const subject = cleanStr(body.subject, 140);
        const message = cleanStr(body.message, 2500);

        if (reporterEmail && !isValidEmail(reporterEmail)) {
          return sendJson(res, 400, { ok: false, error: 'Please provide a valid email address.' });
        }
        if (subject.length < 3 || message.length < 10) {
          return sendJson(res, 400, { ok: false, error: 'Please provide a subject and a detailed message (at least 10 characters).' });
        }

        db.prepare(`
          INSERT INTO feedback_reports (kind, reporter_email, subject, message, status, created_at)
          VALUES (?, ?, ?, ?, 'open', ?)
        `).run(kind, reporterEmail, subject, message, new Date().toISOString());

        return sendJson(res, 201, {
          ok: true,
          message: 'Received safely. Our student team will review this promptly.'
        });
      }

      // --- PUBLIC: SUBMIT DATA DELETION REQUEST BY EMAIL ---
      if (pathname === '/api/deletion-requests' && method === 'POST') {
        const body = await readJsonBody(req);
        const email = cleanStr(body.email, 180).toLowerCase();
        const reason = cleanStr(body.reason, 600);
        if (!isValidEmail(email)) {
          return sendJson(res, 400, { ok: false, error: 'Please enter the valid email address you registered with.' });
        }

        db.prepare(`
          INSERT INTO deletion_requests (email, reason, status, created_at)
          VALUES (?, ?, 'pending', ?)
        `).run(email, reason, new Date().toISOString());

        return sendJson(res, 201, {
          ok: true,
          message: 'Your data deletion request has been logged. If you have your Private Access Code, you can also delete your account immediately inside "Manage My Profile".'
        });
      }

      // --- STUDENT PORTAL AUTH & SELF-SERVICE ---
      if (pathname === '/api/student/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const email = cleanStr(body.email, 180).toLowerCase();
        const accessCode = cleanStr(body.accessCode, 40).toUpperCase();

        const student = db.prepare('SELECT * FROM students WHERE LOWER(email) = LOWER(?)').get(email);
        if (!student || !verifySecret(accessCode, student.access_code_hash)) {
          return sendJson(res, 401, { ok: false, error: 'Invalid email or Private Access Code.' });
        }

        const token = signToken({ role: 'student', studentId: student.id }, 60 * 60 * 6);
        return sendJson(
          res,
          200,
          {
            ok: true,
            student: formatStudentForSelf(student),
            connections: getStudentConnectionsView(student.id)
          },
          { 'Set-Cookie': setCookieHeader('ek_tara_student_session', token, 60 * 60 * 6) }
        );
      }

      if (pathname === '/api/student/logout' && method === 'POST') {
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': setCookieHeader('ek_tara_student_session', '', 0) }
        );
      }

      if (pathname.startsWith('/api/student/')) {
        const student = getStudentSession(req);
        if (!student) {
          return sendJson(res, 401, { ok: false, error: 'Please sign in with your registered email and Private Access Code.' });
        }

        if (pathname === '/api/student/me' && method === 'GET') {
          return sendJson(res, 200, {
            ok: true,
            student: formatStudentForSelf(student),
            connections: getStudentConnectionsView(student.id)
          });
        }

        if (pathname === '/api/student/availability' && method === 'PATCH') {
          const body = await readJsonBody(req);
          const dates = sanitizeDatesArray(body.availableDates);
          const now = new Date().toISOString();
          db.prepare('UPDATE students SET available_dates = ?, updated_at = ? WHERE id = ?')
            .run(JSON.stringify(dates), now, student.id);
          return sendJson(res, 200, { ok: true, availableDates: dates });
        }

        if (pathname === '/api/student/introduction' && method === 'PATCH') {
          const body = await readJsonBody(req);
          const displayName = cleanStr(body.displayName, 80);
          const instagramPublic = cleanStr(body.instagramPublic, 150);
          const shortIntro = cleanStr(body.shortIntro, 400);
          const aboutMeLetter = cleanStr(body.aboutMeLetter, 4000);
          const hobbies = cleanStr(body.hobbies, 600);
          const conversationStarters = cleanStr(body.conversationStarters, 600);
          const connectionType = cleanStr(body.connectionType, 100);
          if (!ALLOWED_CONNECTION_TYPES.has(connectionType)) {
            return sendJson(res, 400, { ok: false, error: 'Invalid connection preference.' });
          }

          const now = new Date().toISOString();
          db.prepare(`
            UPDATE students SET
              display_name = ?, instagram_public = ?, short_intro = ?, about_me_letter = ?,
              hobbies = ?, conversation_starters = ?, connection_type = ?,
              share_display_name = ?, share_about_me = ?, share_short_intro = ?,
              share_hobbies = ?, share_starters = ?, share_connection_type = ?,
              share_instagram = ?, consent_share_intro = ?, updated_at = ?
            WHERE id = ?
          `).run(
            displayName, instagramPublic, shortIntro, aboutMeLetter,
            hobbies, conversationStarters, connectionType,
            body.shareDisplayName !== false ? 1 : 0,
            body.shareAboutMe !== false ? 1 : 0,
            body.shareShortIntro !== false ? 1 : 0,
            body.shareHobbies !== false ? 1 : 0,
            body.shareStarters !== false ? 1 : 0,
            body.shareConnectionType !== false ? 1 : 0,
            body.shareInstagram === true ? 1 : 0,
            body.consentShareIntro === true ? 1 : 0,
            now, student.id
          );

          const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(student.id);
          return sendJson(res, 200, { ok: true, student: formatStudentForSelf(updated) });
        }

        const respondMatch = /^\/api\/student\/connections\/(\d+)\/respond$/.exec(pathname);
        if (respondMatch && method === 'POST') {
          const connId = Number(respondMatch[1]);
          const body = await readJsonBody(req);
          const decision = body.decision === 'accepted' ? 'accepted' : body.decision === 'declined' ? 'declined' : null;
          if (!decision) return sendJson(res, 400, { ok: false, error: 'Decision must be accepted or declined.' });

          const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId);
          if (!conn || (conn.student_a_id !== student.id && conn.student_b_id !== student.id)) {
            return sendJson(res, 404, { ok: false, error: 'Connection proposal not found.' });
          }

          const isA = conn.student_a_id === student.id;
          const nextA = isA ? decision : conn.student_a_response;
          const nextB = !isA ? decision : conn.student_b_response;
          let nextStatus = conn.status;
          if (nextA === 'declined' || nextB === 'declined') {
            nextStatus = 'declined';
          } else if (nextA === 'accepted' && nextB === 'accepted') {
            nextStatus = conn.proposed_date ? conn.status : 'mutually_accepted';
          }

          db.prepare(`
            UPDATE connections
            SET student_a_response = ?, student_b_response = ?, status = ?, updated_at = ?
            WHERE id = ?
          `).run(nextA, nextB, nextStatus, new Date().toISOString(), connId);

          return sendJson(res, 200, { ok: true, connections: getStudentConnectionsView(student.id) });
        }

        const confirmDateMatch = /^\/api\/student\/connections\/(\d+)\/confirm-date$/.exec(pathname);
        if (confirmDateMatch && method === 'POST') {
          const connId = Number(confirmDateMatch[1]);
          const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId);
          if (!conn || (conn.student_a_id !== student.id && conn.student_b_id !== student.id)) {
            return sendJson(res, 404, { ok: false, error: 'Connection not found.' });
          }
          if (conn.student_a_response !== 'accepted' || conn.student_b_response !== 'accepted' || !conn.proposed_date) {
            return sendJson(res, 400, { ok: false, error: 'Both students must accept and a date must be proposed first.' });
          }

          const isA = conn.student_a_id === student.id;
          const nextConfA = isA ? 1 : conn.student_a_date_confirmed;
          const nextConfB = !isA ? 1 : conn.student_b_date_confirmed;
          const nextStatus = (nextConfA && nextConfB) ? 'date_confirmed' : 'date_proposed';

          db.prepare(`
            UPDATE connections
            SET student_a_date_confirmed = ?, student_b_date_confirmed = ?, status = ?, updated_at = ?
            WHERE id = ?
          `).run(nextConfA, nextConfB, nextStatus, new Date().toISOString(), connId);

          return sendJson(res, 200, { ok: true, connections: getStudentConnectionsView(student.id) });
        }

        if (pathname === '/api/student/withdraw' && method === 'POST') {
          const nextStatus = student.status === 'withdrawn' ? 'active' : 'withdrawn';
          db.prepare('UPDATE students SET status = ?, updated_at = ? WHERE id = ?')
            .run(nextStatus, new Date().toISOString(), student.id);
          return sendJson(res, 200, { ok: true, status: nextStatus });
        }

        if (pathname === '/api/student/account' && method === 'DELETE') {
          db.prepare('DELETE FROM students WHERE id = ?').run(student.id);
          return sendJson(
            res,
            200,
            { ok: true, message: 'Your registration and all personal data have been permanently deleted.' },
            { 'Set-Cookie': setCookieHeader('ek_tara_student_session', '', 0) }
          );
        }
      }

      // --- ADMIN AUTH ---
      if (pathname === '/api/admin/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const username = cleanStr(body.username, 80);
        const password = typeof body.password === 'string' ? body.password : '';
        const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
        if (!admin || !verifySecret(password, admin.password_hash)) {
          return sendJson(res, 401, { ok: false, error: 'Invalid administrator credentials.' });
        }

        const token = signToken({ role: 'admin', adminId: admin.id, username: admin.username }, 60 * 60 * 12);
        return sendJson(
          res,
          200,
          { ok: true, admin: { id: admin.id, username: admin.username } },
          { 'Set-Cookie': setCookieHeader('ek_tara_admin_session', token, 60 * 60 * 12) }
        );
      }

      if (pathname === '/api/admin/logout' && method === 'POST') {
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': setCookieHeader('ek_tara_admin_session', '', 0) }
        );
      }

      if (pathname === '/api/admin/session' && method === 'GET') {
        const admin = getAdminSession(req);
        if (!admin) return sendJson(res, 401, { ok: false, authenticated: false });
        return sendJson(res, 200, { ok: true, authenticated: true, admin });
      }

      // --- PROTECTED ADMIN ENDPOINTS ---
      if (pathname.startsWith('/api/admin/')) {
        const admin = getAdminSession(req);
        if (!admin) {
          return sendJson(res, 401, { ok: false, error: 'Unauthorized: Administrator sign-in required.' });
        }

        if (pathname === '/api/admin/overview' && method === 'GET') {
          const counts = {
            totalStudents: db.prepare('SELECT COUNT(*) AS c FROM students').get().c,
            activeStudents: db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'active'").get().c,
            withdrawnStudents: db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'withdrawn'").get().c,
            totalConnections: db.prepare('SELECT COUNT(*) AS c FROM connections').get().c,
            mutuallyAccepted: db.prepare("SELECT COUNT(*) AS c FROM connections WHERE status IN ('mutually_accepted', 'date_proposed', 'date_confirmed')").get().c,
            confirmedDates: db.prepare("SELECT COUNT(*) AS c FROM connections WHERE status = 'date_confirmed'").get().c,
            pendingStories: db.prepare("SELECT COUNT(*) AS c FROM testimonials WHERE status = 'pending'").get().c,
            openReports: db.prepare("SELECT COUNT(*) AS c FROM feedback_reports WHERE status = 'open'").get().c,
            pendingDeletions: db.prepare("SELECT COUNT(*) AS c FROM deletion_requests WHERE status = 'pending'").get().c
          };
          return sendJson(res, 200, { ok: true, counts });
        }

        if (pathname === '/api/admin/students' && method === 'GET') {
          const q = cleanStr(url.searchParams.get('q') || '', 100).toLowerCase();
          const dateFilter = cleanStr(url.searchParams.get('date') || '', 20);
          const statusFilter = cleanStr(url.searchParams.get('status') || '', 20);
          const connectionFilter = cleanStr(url.searchParams.get('connectionType') || '', 100);

          const rows = db.prepare('SELECT * FROM students ORDER BY created_at DESC').all();
          const filtered = rows
            .map(formatStudentForAdmin)
            .filter((s) => {
              if (statusFilter && s.status !== statusFilter) return false;
              if (connectionFilter && s.connectionType !== connectionFilter) return false;
              if (dateFilter && !s.availableDates.includes(dateFilter)) return false;
              if (q) {
                const hay = [
                  s.fullName, s.displayName, s.email, s.hobbies,
                  s.shortIntro, s.aboutMeLetter, s.connectionType
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });

          return sendJson(res, 200, { ok: true, students: filtered });
        }

        const adminStudentMatch = /^\/api\/admin\/students\/(\d+)$/.exec(pathname);
        if (adminStudentMatch) {
          const studentId = Number(adminStudentMatch[1]);
          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
            if (!student) return sendJson(res, 404, { ok: false, error: 'Student not found.' });

            const status = ['active', 'paused', 'withdrawn'].includes(body.status) ? body.status : student.status;
            const adminNotes = typeof body.adminNotes === 'string' ? cleanStr(body.adminNotes, 1500) : student.admin_notes;

            db.prepare('UPDATE students SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?')
              .run(status, adminNotes, new Date().toISOString(), studentId);

            const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
            return sendJson(res, 200, { ok: true, student: formatStudentForAdmin(updated) });
          }
          if (method === 'DELETE') {
            db.prepare('DELETE FROM students WHERE id = ?').run(studentId);
            return sendJson(res, 200, { ok: true });
          }
        }

        /**
         * Matching helper: computes potential connections ONLY from mutual availability dates
         * and voluntarily provided connection preferences/interests.
         * Never uses physical characteristics (height, weight) or discriminatory criteria.
         */
        if (pathname === '/api/admin/match-suggestions' && method === 'GET') {
          const active = db.prepare("SELECT * FROM students WHERE status = 'active' ORDER BY created_at DESC").all();
          const existingPairs = db.prepare('SELECT student_a_id, student_b_id FROM connections').all();
          const pairSet = new Set();
          for (const p of existingPairs) {
            const key = p.student_a_id < p.student_b_id ? `${p.student_a_id}-${p.student_b_id}` : `${p.student_b_id}-${p.student_a_id}`;
            pairSet.add(key);
          }

          const suggestions = [];
          for (let i = 0; i < active.length; i += 1) {
            for (let j = i + 1; j < active.length; j += 1) {
              const a = active[i];
              const b = active[j];
              const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
              if (pairSet.has(key)) continue;

              const datesA = safeJsonParseArray(a.available_dates);
              const datesB = new Set(safeJsonParseArray(b.available_dates));
              const mutualDates = datesA.filter((d) => datesB.has(d));
              const sameConnectionGoal = Boolean(a.connection_type && b.connection_type && a.connection_type === b.connection_type);

              if (mutualDates.length > 0 || sameConnectionGoal) {
                suggestions.push({
                  studentA: {
                    id: a.id,
                    fullName: a.full_name,
                    displayName: a.display_name || a.full_name,
                    connectionType: a.connection_type,
                    hobbies: a.hobbies,
                    consentShareIntro: Boolean(a.consent_share_intro)
                  },
                  studentB: {
                    id: b.id,
                    fullName: b.full_name,
                    displayName: b.display_name || b.full_name,
                    connectionType: b.connection_type,
                    hobbies: b.hobbies,
                    consentShareIntro: Boolean(b.consent_share_intro)
                  },
                  mutualDates,
                  sameConnectionGoal,
                  compatibilityScore: (mutualDates.length * 10) + (sameConnectionGoal ? 25 : 0)
                });
              }
            }
          }

          suggestions.sort((x, y) => y.compatibilityScore - x.compatibilityScore);
          return sendJson(res, 200, { ok: true, suggestions: suggestions.slice(0, 50) });
        }

        if (pathname === '/api/admin/connections' && method === 'GET') {
          const rows = db.prepare('SELECT * FROM connections ORDER BY updated_at DESC').all();
          const connections = rows.map((c) => {
            const a = db.prepare('SELECT * FROM students WHERE id = ?').get(c.student_a_id);
            const b = db.prepare('SELECT * FROM students WHERE id = ?').get(c.student_b_id);
            return {
              id: c.id,
              status: c.status,
              studentA: a ? formatStudentForAdmin(a) : null,
              studentB: b ? formatStudentForAdmin(b) : null,
              studentAResponse: c.student_a_response,
              studentBResponse: c.student_b_response,
              mutualDates: safeJsonParseArray(c.mutual_dates),
              proposedDate: c.proposed_date,
              proposedTime: c.proposed_time,
              proposedSpot: c.proposed_spot,
              studentADateConfirmed: Boolean(c.student_a_date_confirmed),
              studentBDateConfirmed: Boolean(c.student_b_date_confirmed),
              adminNote: c.admin_note,
              createdAt: c.created_at,
              updatedAt: c.updated_at
            };
          });
          return sendJson(res, 200, { ok: true, connections });
        }

        if (pathname === '/api/admin/connections' && method === 'POST') {
          const body = await readJsonBody(req);
          const studentAId = Number(body.studentAId);
          const studentBId = Number(body.studentBId);
          if (!studentAId || !studentBId || studentAId === studentBId) {
            return sendJson(res, 400, { ok: false, error: 'Please select two distinct students.' });
          }

          const a = db.prepare('SELECT * FROM students WHERE id = ?').get(studentAId);
          const b = db.prepare('SELECT * FROM students WHERE id = ?').get(studentBId);
          if (!a || !b) return sendJson(res, 404, { ok: false, error: 'One or both students not found.' });

          const existing = db.prepare(`
            SELECT id FROM connections
            WHERE (student_a_id = ? AND student_b_id = ?) OR (student_a_id = ? AND student_b_id = ?)
          `).get(studentAId, studentBId, studentBId, studentAId);
          if (existing) {
            return sendJson(res, 409, { ok: false, error: 'A connection record already exists between these two students.' });
          }

          const datesA = safeJsonParseArray(a.available_dates);
          const datesB = new Set(safeJsonParseArray(b.available_dates));
          const mutualDates = datesA.filter((d) => datesB.has(d));
          const now = new Date().toISOString();

          const result = db.prepare(`
            INSERT INTO connections (
              student_a_id, student_b_id, status, mutual_dates, admin_note, created_at, updated_at
            ) VALUES (?, ?, 'proposed', ?, ?, ?, ?)
          `).run(studentAId, studentBId, JSON.stringify(mutualDates), cleanStr(body.adminNote, 600), now, now);

          return sendJson(res, 201, { ok: true, id: Number(result.lastInsertRowid) });
        }

        const coordMatch = /^\/api\/admin\/connections\/(\d+)\/coordinate-date$/.exec(pathname);
        if (coordMatch && method === 'PATCH') {
          const connId = Number(coordMatch[1]);
          const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId);
          if (!conn) return sendJson(res, 404, { ok: false, error: 'Connection not found.' });
          if (conn.student_a_response !== 'accepted' || conn.student_b_response !== 'accepted') {
            return sendJson(res, 400, { ok: false, error: 'Cannot arrange a date until both students independently accept.' });
          }

          const body = await readJsonBody(req);
          const proposedDate = cleanStr(body.proposedDate, 20);
          const proposedTime = cleanStr(body.proposedTime, 40);
          const proposedSpot = cleanStr(body.proposedSpot, 140);
          const adminNote = cleanStr(body.adminNote, 600);

          if (!isValidDateStr(proposedDate) || proposedTime.length < 2 || proposedSpot.length < 3) {
            return sendJson(res, 400, { ok: false, error: 'Please specify a valid date, time, and campus/Agartala spot.' });
          }

          db.prepare(`
            UPDATE connections
            SET proposed_date = ?, proposed_time = ?, proposed_spot = ?, admin_note = ?,
                student_a_date_confirmed = 0, student_b_date_confirmed = 0,
                status = 'date_proposed', updated_at = ?
            WHERE id = ?
          `).run(proposedDate, proposedTime, proposedSpot, adminNote, new Date().toISOString(), connId);

          return sendJson(res, 200, { ok: true });
        }

        const cancelConnMatch = /^\/api\/admin\/connections\/(\d+)\/cancel$/.exec(pathname);
        if (cancelConnMatch && method === 'PATCH') {
          const connId = Number(cancelConnMatch[1]);
          db.prepare("UPDATE connections SET status = 'cancelled', updated_at = ? WHERE id = ?")
            .run(new Date().toISOString(), connId);
          return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/admin/stories' && method === 'GET') {
          const rows = db.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all();
          const stories = rows.map((r) => ({
            id: r.id,
            authorName: r.author_name,
            isAnonymous: Boolean(r.is_anonymous),
            storyText: r.story_text,
            photoUrl: r.photo_filename ? `/uploads/${encodeURIComponent(r.photo_filename)}` : null,
            permissionGranted: Boolean(r.permission_granted),
            status: r.status,
            createdAt: r.created_at
          }));
          return sendJson(res, 200, { ok: true, stories });
        }

        const storyAdminMatch = /^\/api\/admin\/stories\/(\d+)$/.exec(pathname);
        if (storyAdminMatch && method === 'PATCH') {
          const storyId = Number(storyAdminMatch[1]);
          const body = await readJsonBody(req);
          const status = ['approved', 'rejected', 'pending'].includes(body.status) ? body.status : null;
          if (!status) return sendJson(res, 400, { ok: false, error: 'Invalid status.' });

          const story = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(storyId);
          if (!story) return sendJson(res, 404, { ok: false, error: 'Story not found.' });
          if (status === 'approved' && !story.permission_granted) {
            return sendJson(res, 400, { ok: false, error: 'Cannot publish story without explicit student permission.' });
          }

          db.prepare('UPDATE testimonials SET status = ? WHERE id = ?').run(status, storyId);
          return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/admin/feedback' && method === 'GET') {
          const items = db.prepare('SELECT * FROM feedback_reports ORDER BY created_at DESC').all();
          return sendJson(res, 200, { ok: true, items });
        }

        const feedbackAdminMatch = /^\/api\/admin\/feedback\/(\d+)$/.exec(pathname);
        if (feedbackAdminMatch && method === 'PATCH') {
          const id = Number(feedbackAdminMatch[1]);
          const body = await readJsonBody(req);
          const status = ['open', 'reviewed', 'resolved'].includes(body.status) ? body.status : 'reviewed';
          const adminNote = cleanStr(body.adminNote, 600);
          db.prepare('UPDATE feedback_reports SET status = ?, admin_note = ? WHERE id = ?')
            .run(status, adminNote, id);
          return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/admin/deletion-requests' && method === 'GET') {
          const requests = db.prepare('SELECT * FROM deletion_requests ORDER BY created_at DESC').all();
          return sendJson(res, 200, { ok: true, requests });
        }

        const delReqMatch = /^\/api\/admin\/deletion-requests\/(\d+)\/process$/.exec(pathname);
        if (delReqMatch && method === 'POST') {
          const id = Number(delReqMatch[1]);
          const reqRow = db.prepare('SELECT * FROM deletion_requests WHERE id = ?').get(id);
          if (!reqRow) return sendJson(res, 404, { ok: false, error: 'Deletion request not found.' });

          const deleted = db.prepare('DELETE FROM students WHERE LOWER(email) = LOWER(?)').run(reqRow.email);
          db.prepare("UPDATE deletion_requests SET status = 'completed', resolved_at = ? WHERE id = ?")
            .run(new Date().toISOString(), id);

          return sendJson(res, 200, { ok: true, deletedStudentCount: deleted.changes });
        }
      }

      // --- SECURE UPLOADED PHOTO SERVING (Approved stories OR Admin only) ---
      if (pathname.startsWith('/uploads/') && method === 'GET') {
        if (!db) return sendJson(res, 404, { error: 'Not found' });
        const filename = path.basename(decodeURIComponent(pathname.slice('/uploads/'.length)));
        if (!/^story_[a-f0-9]+\.(png|jpg|webp)$/.test(filename)) {
          return sendJson(res, 404, { error: 'Not found' });
        }
        const story = db.prepare('SELECT status, permission_granted FROM testimonials WHERE photo_filename = ?').get(filename);
        const isAdmin = Boolean(getAdminSession(req));
        if (!isAdmin && (!story || story.status !== 'approved' || !story.permission_granted)) {
          return sendJson(res, 403, { error: 'Forbidden' });
        }
        const filePath = path.join(UPLOADS_DIR, filename);
        if (!fs.existsSync(filePath)) return sendJson(res, 404, { error: 'Not found' });
        const ext = path.extname(filename);
        return await sendStaticFile(res, filePath, MIME_TYPES[ext] || 'application/octet-stream', false);
      }

      // --- STATIC FILES (public/) ---
      if (method === 'GET' || method === 'HEAD') {
        let relPath = pathname === '/' ? '/index.html' : pathname;
        if (relPath === '/admin') relPath = '/admin.html';
        const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
        const target = path.join(PUBLIC_DIR, safePath);
        if (!target.startsWith(PUBLIC_DIR)) {
          return sendJson(res, 403, { error: 'Forbidden' });
        }
        if (fs.existsSync(target) && fs.statSync(target).isFile()) {
          const ext = path.extname(target).toLowerCase();
          return await sendStaticFile(res, target, MIME_TYPES[ext] || 'application/octet-stream', method === 'HEAD');
        }
        if (pathname === '/favicon.ico') {
          setSecurityHeaders(res);
          res.writeHead(204);
          return res.end();
        }
      }

      return sendJson(res, 404, { ok: false, error: 'Route not found' });
    } catch (err) {
      const code = err.statusCode || 500;
      const msg = code >= 500 ? 'Internal server error' : err.message;
      return sendJson(res, code, { ok: false, error: msg });
    }
  }

  const server = http.createServer(handleRequest);
  return { server, db, handleRequest };
}

let cachedVercelHandler = null;
function vercelHandler(req, res) {
  if (!cachedVercelHandler) {
    cachedVercelHandler = createApp({ serverless: true }).handleRequest;
  }
  return cachedVercelHandler(req, res);
}
vercelHandler.createApp = createApp;
vercelHandler.default = vercelHandler;

if (require.main === module && !process.env.VERCEL) {
  const PORT = Number(process.env.PORT) || 3000;
  const { server } = createApp();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`EK TARA server running at http://127.0.0.1:${PORT}`);
  });
}

module.exports = vercelHandler;
