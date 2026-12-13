const crypto = require('node:crypto');
const { createSupabaseUserClient } = require('./supabase');
const { generateAccessCode, hashSecret, verifySecret, signToken, verifyToken, parseCookies } = require('./auth');

function formatSbStudentForAdmin(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    age: row.age,
    heightCm: row.height_cm,
    heightDisplay: row.height_display,
    weightKg: row.weight_kg,
    email: row.email,
    phone: row.phone || '',
    instagramPrivate: row.instagram_private || '',
    displayName: row.display_name || '',
    instagramPublic: row.instagram_public || '',
    shortIntro: row.short_intro || '',
    aboutMeLetter: row.about_me_letter || '',
    hobbies: row.hobbies || '',
    conversationStarters: row.conversation_starters || '',
    connectionType: row.connection_type || '',
    sharingPreferences: {
      consentShareIntro: Boolean(row.consent_share_intro),
      shareDisplayName: Boolean(row.share_display_name),
      shareAboutMe: Boolean(row.share_about_me),
      shareShortIntro: Boolean(row.share_short_intro),
      shareHobbies: Boolean(row.share_hobbies),
      shareStarters: Boolean(row.share_starters),
      shareConnectionType: Boolean(row.share_connection_type),
      shareInstagram: Boolean(row.share_instagram),
      shareProfilePicture: Boolean(row.share_profile_picture)
    },
    availableDates: Array.isArray(row.available_dates) ? row.available_dates : [],
    status: row.status,
    adminNotes: row.admin_notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Handles API routes against Supabase when SUPABASE_URL + PUBLISHABLE_KEY are configured.
 * Returns true if the request was handled and a response was sent, false otherwise.
 */
async function handleSupabaseApiRoute(ctx) {
  const {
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
  } = ctx;

  // Public stories GET works with publishable key via RLS (no service_role needed)
  if (pathname === '/api/stories' && method === 'GET') {
    const client = supabaseAdmin || createSupabaseUserClient();
    const { data: rows, error } = await client
      .from('testimonials')
      .select('id, author_name, is_anonymous, story_text, photo_filename, created_at')
      .eq('status', 'approved')
      .eq('permission_granted', true)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      sendJson(res, 500, { ok: false, error: error.message });
      return true;
    }

    const stories = (rows || []).map((r) => {
      let photoUrl = null;
      if (r.photo_filename) {
        if (r.photo_filename.startsWith('http') || r.photo_filename.startsWith('/')) {
          photoUrl = r.photo_filename;
        } else {
          photoUrl = client.storage.from('story-photos').getPublicUrl(r.photo_filename).data.publicUrl;
        }
      }
      return {
        id: r.id,
        authorName: r.is_anonymous ? 'Anonymous NITA Student' : r.author_name,
        storyText: r.story_text,
        photoUrl,
        createdAt: r.created_at
      };
    });

    sendJson(res, 200, { ok: true, stories });
    return true;
  }

  // Remaining server-side Supabase endpoints require SUPABASE_SERVICE_ROLE_KEY in .env
  if (!supabaseAdmin) {
    return false;
  }

  if (pathname === '/api/registrations' && method === 'POST') {
    const body = await readJsonBody(req);
    const { errors, data } = validateAndNormalizeRegistration(body);
    if (errors.length > 0) {
      sendJson(res, 400, { ok: false, error: errors[0], errors });
      return true;
    }

    const { data: existing } = await supabaseAdmin
      .from('students')
      .select('id')
      .ilike('email', data.email)
      .maybeSingle();

    if (existing) {
      sendJson(res, 409, {
        ok: false,
        error: 'This email address is already registered with EK TARA. Use "My Profile" to sign in.'
      });
      return true;
    }

    let authUserId = null;
    if (typeof body.password === 'string' && body.password.length >= 6) {
      const { data: createdAuth, error: authErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: body.password,
        email_confirm: true
      });
      if (!authErr && createdAuth?.user) {
        authUserId = createdAuth.user.id;
      }
    }

    const accessCode = generateAccessCode();
    const accessCodeHash = hashSecret(accessCode);

    const { data: inserted, error } = await supabaseAdmin
      .from('students')
      .insert({
        auth_user_id: authUserId,
        full_name: data.fullName,
        age: data.age,
        height_cm: data.heightCm,
        height_display: data.heightDisplay,
        weight_kg: data.weightKg,
        email: data.email,
        phone: data.phone,
        instagram_private: data.instagramPrivate,
        display_name: data.displayName,
        instagram_public: data.instagramPublic,
        short_intro: data.shortIntro,
        about_me_letter: data.aboutMeLetter,
        hobbies: data.hobbies,
        conversation_starters: data.conversationStarters,
        connection_type: data.connectionType,
        share_display_name: Boolean(data.shareDisplayName),
        share_about_me: Boolean(data.shareAboutMe),
        share_short_intro: Boolean(data.shareShortIntro),
        share_hobbies: Boolean(data.shareHobbies),
        share_starters: Boolean(data.shareStarters),
        share_connection_type: Boolean(data.shareConnectionType),
        share_instagram: Boolean(data.shareInstagram),
        share_profile_picture: Boolean(body.shareProfilePicture),
        consent_age_terms: true,
        consent_share_intro: Boolean(data.consentShareIntro),
        available_dates: data.availableDates,
        access_code_hash: accessCodeHash,
        status: 'active'
      })
      .select('id')
      .single();

    if (error) {
      sendJson(res, 500, { ok: false, error: error.message });
      return true;
    }

    sendJson(res, 201, {
      ok: true,
      studentId: inserted.id,
      accessCode,
      message: "You're officially part of EK TARA!"
    });
    return true;
  }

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

    const isAnonymous = fields.isAnonymous === true || fields.isAnonymous === 'true' || fields.isAnonymous === 'on';
    const permissionGranted = fields.permissionGranted === true || fields.permissionGranted === 'true' || fields.permissionGranted === 'on';
    const authorName = isAnonymous ? 'Anonymous NITA Student' : cleanStr(fields.authorName, 80);
    const storyText = cleanStr(fields.storyText, 1500);

    if (!isAnonymous && authorName.length < 2) {
      sendJson(res, 400, { ok: false, error: 'Please provide your name/nickname or choose Anonymous.' });
      return true;
    }
    if (storyText.length < 15) {
      sendJson(res, 400, { ok: false, error: 'Please write at least 15 characters for your story.' });
      return true;
    }
    if (!permissionGranted) {
      sendJson(res, 400, { ok: false, error: 'Explicit permission is required before submitting a story or photo.' });
      return true;
    }

    let photoPath = '';
    if (uploadedFile && uploadedFile.buffer && uploadedFile.buffer.length > 0) {
      if (uploadedFile.buffer.length > 3 * 1024 * 1024) {
        sendJson(res, 400, { ok: false, error: 'Photo must be under 3 MB.' });
        return true;
      }
      const ext = detectImageExtension(uploadedFile.buffer);
      if (!ext) {
        sendJson(res, 400, { ok: false, error: 'Only valid PNG, JPEG, or WebP images are allowed.' });
        return true;
      }
      photoPath = `story_${crypto.randomBytes(12).toString('hex')}${ext}`;
      const mimeMap = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
      const { error: upErr } = await supabaseAdmin.storage
        .from('story-photos')
        .upload(photoPath, uploadedFile.buffer, { contentType: mimeMap[ext] || 'image/jpeg', upsert: false });
      if (upErr) {
        sendJson(res, 500, { ok: false, error: upErr.message });
        return true;
      }
    }

    const { error } = await supabaseAdmin.from('testimonials').insert({
      author_name: authorName,
      is_anonymous: isAnonymous,
      story_text: storyText,
      photo_filename: photoPath,
      permission_granted: permissionGranted,
      status: 'pending'
    });

    if (error) {
      sendJson(res, 500, { ok: false, error: error.message });
      return true;
    }

    sendJson(res, 201, {
      ok: true,
      message: 'Thank you for sharing! Your story has been submitted for review and will only be published with your explicit consent.'
    });
    return true;
  }

  if (pathname === '/api/feedback' && method === 'POST') {
    const body = await readJsonBody(req);
    const kind = ['feedback', 'safety_report', 'contact'].includes(body.kind) ? body.kind : 'feedback';
    const reporterEmail = cleanStr(body.email, 180).toLowerCase();
    const subject = cleanStr(body.subject, 140);
    const message = cleanStr(body.message, 2500);

    if (reporterEmail && !isValidEmail(reporterEmail)) {
      sendJson(res, 400, { ok: false, error: 'Please provide a valid email address.' });
      return true;
    }
    if (subject.length < 3 || message.length < 10) {
      sendJson(res, 400, { ok: false, error: 'Please provide a subject and a detailed message (at least 10 characters).' });
      return true;
    }

    const { error } = await supabaseAdmin.from('feedback_reports').insert({
      kind,
      reporter_email: reporterEmail,
      subject,
      message,
      status: 'open'
    });
    if (error) {
      sendJson(res, 500, { ok: false, error: error.message });
      return true;
    }
    sendJson(res, 201, { ok: true, message: 'Received safely. Our student team will review this promptly.' });
    return true;
  }

  if (pathname === '/api/deletion-requests' && method === 'POST') {
    const body = await readJsonBody(req);
    const email = cleanStr(body.email, 180).toLowerCase();
    const reason = cleanStr(body.reason, 600);
    if (!isValidEmail(email)) {
      sendJson(res, 400, { ok: false, error: 'Please enter the valid email address you registered with.' });
      return true;
    }

    const { error } = await supabaseAdmin.from('deletion_requests').insert({
      email,
      reason,
      status: 'pending'
    });
    if (error) {
      sendJson(res, 500, { ok: false, error: error.message });
      return true;
    }
    sendJson(res, 201, {
      ok: true,
      message: 'Your data deletion request has been logged. If you have your account, you can also delete it immediately inside "My Profile".'
    });
    return true;
  }

  // Server-side Admin auth & routes backed by Supabase public.admins
  async function getSbAdminSession() {
    const cookies = parseCookies(req);
    const payload = verifyToken(cookies.ek_tara_admin_session, 'admin');
    if (!payload) return null;
    const { data: admin } = await supabaseAdmin
      .from('admins')
      .select('id, username')
      .eq('id', payload.adminId)
      .maybeSingle();
    return admin || null;
  }

  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readJsonBody(req);
    const username = cleanStr(body.username, 80);
    const password = typeof body.password === 'string' ? body.password : '';
    const { data: admin } = await supabaseAdmin
      .from('admins')
      .select('*')
      .eq('username', username)
      .maybeSingle();

    if (!admin || !verifySecret(password, admin.password_hash)) {
      sendJson(res, 401, { ok: false, error: 'Invalid administrator credentials.' });
      return true;
    }

    const token = signToken({ role: 'admin', adminId: admin.id, username: admin.username }, 60 * 60 * 12);
    sendJson(
      res,
      200,
      { ok: true, admin: { id: admin.id, username: admin.username } },
      { 'Set-Cookie': setCookieHeader('ek_tara_admin_session', token, 60 * 60 * 12) }
    );
    return true;
  }

  if (pathname === '/api/admin/session' && method === 'GET') {
    const admin = await getSbAdminSession();
    if (!admin) {
      sendJson(res, 401, { ok: false, authenticated: false });
      return true;
    }
    sendJson(res, 200, { ok: true, authenticated: true, admin });
    return true;
  }

  if (pathname.startsWith('/api/admin/') && pathname !== '/api/admin/logout') {
    const admin = await getSbAdminSession();
    if (!admin) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized: Administrator sign-in required.' });
      return true;
    }

    if (pathname === '/api/admin/overview' && method === 'GET') {
      const [{ data: students }, { data: conns }, { data: stories }, { data: fb }, { data: dels }] = await Promise.all([
        supabaseAdmin.from('students').select('status'),
        supabaseAdmin.from('connections').select('status'),
        supabaseAdmin.from('testimonials').select('status'),
        supabaseAdmin.from('feedback_reports').select('status'),
        supabaseAdmin.from('deletion_requests').select('status')
      ]);
      const sList = students || [];
      const cList = conns || [];
      sendJson(res, 200, {
        ok: true,
        counts: {
          totalStudents: sList.length,
          activeStudents: sList.filter((s) => s.status === 'active').length,
          withdrawnStudents: sList.filter((s) => s.status === 'withdrawn').length,
          totalConnections: cList.length,
          mutuallyAccepted: cList.filter((c) => ['mutually_accepted', 'date_proposed', 'date_confirmed'].includes(c.status)).length,
          confirmedDates: cList.filter((c) => c.status === 'date_confirmed').length,
          pendingStories: (stories || []).filter((t) => t.status === 'pending').length,
          openReports: (fb || []).filter((f) => f.status === 'open').length,
          pendingDeletions: (dels || []).filter((d) => d.status === 'pending').length
        }
      });
      return true;
    }

    if (pathname === '/api/admin/students' && method === 'GET') {
      const q = cleanStr(url.searchParams.get('q') || '', 100).toLowerCase();
      const dateFilter = cleanStr(url.searchParams.get('date') || '', 20);
      const statusFilter = cleanStr(url.searchParams.get('status') || '', 20);
      const connectionFilter = cleanStr(url.searchParams.get('connectionType') || '', 100);

      const { data: rows, error } = await supabaseAdmin.from('students').select('*').order('created_at', { ascending: false });
      if (error) {
        sendJson(res, 500, { ok: false, error: error.message });
        return true;
      }

      const filtered = (rows || []).map(formatSbStudentForAdmin).filter((s) => {
        if (statusFilter && s.status !== statusFilter) return false;
        if (connectionFilter && s.connectionType !== connectionFilter) return false;
        if (dateFilter && !s.availableDates.includes(dateFilter)) return false;
        if (q) {
          const hay = [s.fullName, s.displayName, s.email, s.hobbies, s.shortIntro, s.aboutMeLetter, s.connectionType].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      sendJson(res, 200, { ok: true, students: filtered });
      return true;
    }

    const adminStudentMatch = /^\/api\/admin\/students\/(\d+)$/.exec(pathname);
    if (adminStudentMatch) {
      const studentId = Number(adminStudentMatch[1]);
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const { data: updated, error } = await supabaseAdmin
          .from('students')
          .update({ status: body.status, admin_notes: cleanStr(body.adminNotes, 1500), updated_at: new Date().toISOString() })
          .eq('id', studentId)
          .select('*')
          .single();
        if (error) {
          sendJson(res, 400, { ok: false, error: error.message });
          return true;
        }
        sendJson(res, 200, { ok: true, student: formatSbStudentForAdmin(updated) });
        return true;
      }
      if (method === 'DELETE') {
        await supabaseAdmin.from('students').delete().eq('id', studentId);
        sendJson(res, 200, { ok: true });
        return true;
      }
    }

    if (pathname === '/api/admin/match-suggestions' && method === 'GET') {
      const [{ data: active }, { data: existingPairs }] = await Promise.all([
        supabaseAdmin.from('students').select('*').eq('status', 'active').order('created_at', { ascending: false }),
        supabaseAdmin.from('connections').select('student_a_id, student_b_id, status')
      ]);
      const pairSet = new Set(
        (existingPairs || [])
          .filter((p) => p.status !== 'cancelled')
          .map((p) => (p.student_a_id < p.student_b_id ? `${p.student_a_id}-${p.student_b_id}` : `${p.student_b_id}-${p.student_a_id}`))
      );

      const list = active || [];
      const suggestions = [];
      for (let i = 0; i < list.length; i += 1) {
        for (let j = i + 1; j < list.length; j += 1) {
          const a = list[i];
          const b = list[j];
          const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
          if (pairSet.has(key)) continue;
          const datesA = Array.isArray(a.available_dates) ? a.available_dates : [];
          const datesB = new Set(Array.isArray(b.available_dates) ? b.available_dates : []);
          const mutualDates = datesA.filter((d) => datesB.has(d));
          const sameConnectionGoal = Boolean(a.connection_type && b.connection_type && a.connection_type === b.connection_type);
          if (mutualDates.length > 0 || sameConnectionGoal) {
            suggestions.push({
              studentA: { id: a.id, fullName: a.full_name, displayName: a.display_name || a.full_name, connectionType: a.connection_type },
              studentB: { id: b.id, fullName: b.full_name, displayName: b.display_name || b.full_name, connectionType: b.connection_type },
              mutualDates,
              sameConnectionGoal,
              compatibilityScore: mutualDates.length * 10 + (sameConnectionGoal ? 25 : 0)
            });
          }
        }
      }
      suggestions.sort((x, y) => y.compatibilityScore - x.compatibilityScore);
      sendJson(res, 200, { ok: true, suggestions: suggestions.slice(0, 50) });
      return true;
    }

    if (pathname === '/api/admin/connections' && method === 'GET') {
      const [{ data: rows }, { data: students }] = await Promise.all([
        supabaseAdmin.from('connections').select('*').order('updated_at', { ascending: false }),
        supabaseAdmin.from('students').select('*')
      ]);
      const stMap = new Map((students || []).map((s) => [s.id, formatSbStudentForAdmin(s)]));
      const connections = (rows || []).map((c) => ({
        id: c.id,
        status: c.status,
        studentA: stMap.get(c.student_a_id) || null,
        studentB: stMap.get(c.student_b_id) || null,
        studentAResponse: c.student_a_response,
        studentBResponse: c.student_b_response,
        mutualDates: Array.isArray(c.mutual_dates) ? c.mutual_dates : [],
        proposedDate: c.proposed_date || '',
        proposedTime: c.proposed_time || '',
        proposedSpot: c.proposed_spot || '',
        studentADateConfirmed: Boolean(c.student_a_date_confirmed),
        studentBDateConfirmed: Boolean(c.student_b_date_confirmed)
      }));
      sendJson(res, 200, { ok: true, connections });
      return true;
    }

    if (pathname === '/api/admin/connections' && method === 'POST') {
      const body = await readJsonBody(req);
      const aId = Math.min(Number(body.studentAId), Number(body.studentBId));
      const bId = Math.max(Number(body.studentAId), Number(body.studentBId));
      const { data: pair } = await supabaseAdmin.from('students').select('id, available_dates').in('id', [aId, bId]);
      if (!pair || pair.length < 2) {
        sendJson(res, 404, { ok: false, error: 'One or both students not found.' });
        return true;
      }
      const dA = pair.find((p) => p.id === aId)?.available_dates || [];
      const dB = pair.find((p) => p.id === bId)?.available_dates || [];
      const mutualDates = dA.filter((d) => dB.includes(d));

      const { data: inserted, error } = await supabaseAdmin
        .from('connections')
        .insert({
          student_a_id: aId,
          student_b_id: bId,
          mutual_dates: mutualDates,
          status: 'proposed',
          admin_note: cleanStr(body.adminNote, 600)
        })
        .select('id')
        .single();
      if (error) {
        sendJson(res, 409, { ok: false, error: error.message });
        return true;
      }
      sendJson(res, 201, { ok: true, id: inserted.id });
      return true;
    }

    const coordMatch = /^\/api\/admin\/connections\/(\d+)\/coordinate-date$/.exec(pathname);
    if (coordMatch && method === 'PATCH') {
      const connId = Number(coordMatch[1]);
      const body = await readJsonBody(req);
      const proposedDate = cleanStr(body.proposedDate, 20);
      const proposedTime = cleanStr(body.proposedTime, 40);
      const proposedSpot = cleanStr(body.proposedSpot, 140);
      if (!isValidDateStr(proposedDate) || proposedTime.length < 2 || proposedSpot.length < 3) {
        sendJson(res, 400, { ok: false, error: 'Please specify a valid date, time, and campus/Agartala spot.' });
        return true;
      }
      const { error } = await supabaseAdmin
        .from('connections')
        .update({
          proposed_date: proposedDate,
          proposed_time: proposedTime,
          proposed_spot: proposedSpot,
          admin_note: cleanStr(body.adminNote, 600),
          student_a_date_confirmed: false,
          student_b_date_confirmed: false,
          status: 'date_proposed',
          updated_at: new Date().toISOString()
        })
        .eq('id', connId);
      if (error) {
        sendJson(res, 400, { ok: false, error: error.message });
        return true;
      }
      sendJson(res, 200, { ok: true });
      return true;
    }

    const cancelConnMatch = /^\/api\/admin\/connections\/(\d+)\/cancel$/.exec(pathname);
    if (cancelConnMatch && method === 'PATCH') {
      await supabaseAdmin
        .from('connections')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', Number(cancelConnMatch[1]));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === '/api/admin/stories' && method === 'GET') {
      const { data: rows } = await supabaseAdmin.from('testimonials').select('*').order('created_at', { ascending: false });
      const stories = (rows || []).map((r) => ({
        id: r.id,
        authorName: r.author_name,
        isAnonymous: Boolean(r.is_anonymous),
        storyText: r.story_text,
        photoUrl: r.photo_filename
          ? (r.photo_filename.startsWith('http') || r.photo_filename.startsWith('/')
              ? r.photo_filename
              : supabaseAdmin.storage.from('story-photos').getPublicUrl(r.photo_filename).data.publicUrl)
          : null,
        permissionGranted: Boolean(r.permission_granted),
        status: r.status,
        createdAt: r.created_at
      }));
      sendJson(res, 200, { ok: true, stories });
      return true;
    }

    const storyAdminMatch = /^\/api\/admin\/stories\/(\d+)$/.exec(pathname);
    if (storyAdminMatch && method === 'PATCH') {
      const body = await readJsonBody(req);
      await supabaseAdmin
        .from('testimonials')
        .update({ status: body.status })
        .eq('id', Number(storyAdminMatch[1]));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === '/api/admin/feedback' && method === 'GET') {
      const { data: items } = await supabaseAdmin.from('feedback_reports').select('*').order('created_at', { ascending: false });
      sendJson(res, 200, { ok: true, items: items || [] });
      return true;
    }

    const fbAdminMatch = /^\/api\/admin\/feedback\/(\d+)$/.exec(pathname);
    if (fbAdminMatch && method === 'PATCH') {
      const body = await readJsonBody(req);
      await supabaseAdmin
        .from('feedback_reports')
        .update({ status: body.status, admin_note: cleanStr(body.adminNote, 600) })
        .eq('id', Number(fbAdminMatch[1]));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === '/api/admin/deletion-requests' && method === 'GET') {
      const { data: requests } = await supabaseAdmin.from('deletion_requests').select('*').order('created_at', { ascending: false });
      sendJson(res, 200, { ok: true, requests: requests || [] });
      return true;
    }

    const delReqMatch = /^\/api\/admin\/deletion-requests\/(\d+)\/process$/.exec(pathname);
    if (delReqMatch && method === 'POST') {
      const id = Number(delReqMatch[1]);
      const { data: reqRow } = await supabaseAdmin.from('deletion_requests').select('email').eq('id', id).maybeSingle();
      if (reqRow?.email) {
        await supabaseAdmin.from('students').delete().ilike('email', reqRow.email.trim());
      }
      await supabaseAdmin
        .from('deletion_requests')
        .update({ status: 'completed', resolved_at: new Date().toISOString() })
        .eq('id', id);
      sendJson(res, 200, { ok: true });
      return true;
    }
  }

  return false;
}

module.exports = {
  handleSupabaseApiRoute
};
