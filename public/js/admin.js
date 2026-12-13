(() => {
  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let currentStudents = [];
  let supabaseAdminSession = null;

  function mapSbStudent(row) {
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
      availableDates: Array.isArray(row.available_dates) ? row.available_dates : [],
      status: row.status,
      adminNotes: row.admin_notes || '',
      sharingPreferences: {
        consentShareIntro: Boolean(row.consent_share_intro),
        shareDisplayName: Boolean(row.share_display_name),
        shareAboutMe: Boolean(row.share_about_me),
        shareShortIntro: Boolean(row.share_short_intro),
        shareHobbies: Boolean(row.share_hobbies),
        shareStarters: Boolean(row.share_starters),
        shareConnectionType: Boolean(row.share_connection_type),
        shareInstagram: Boolean(row.share_instagram)
      }
    };
  }

  async function sbAdminRequest(url, opts = {}) {
    const client = await window.EkTaraSupabase.getClient();
    const method = (opts.method || 'GET').toUpperCase();
    const body = opts.body ? JSON.parse(opts.body) : {};
    const ok = (data) => ({ res: { ok: true, status: 200 }, data });
    const fail = (err, status = 400) => ({ res: { ok: false, status }, data: { error: err?.message || String(err) } });

    try {
      if (url === '/api/admin/overview' && method === 'GET') {
        const [{ data: students }, { data: conns }, { data: stories }, { data: fb }, { data: dels }] = await Promise.all([
          client.from('students').select('status'),
          client.from('connections').select('status'),
          client.from('testimonials').select('status'),
          client.from('feedback_reports').select('status'),
          client.from('deletion_requests').select('status')
        ]);
        const sList = students || [];
        const cList = conns || [];
        return ok({
          counts: {
            activeStudents: sList.filter((s) => s.status === 'active').length,
            totalStudents: sList.length,
            mutuallyAccepted: cList.filter((c) => ['mutually_accepted', 'date_proposed', 'date_confirmed'].includes(c.status)).length,
            confirmedDates: cList.filter((c) => c.status === 'date_confirmed').length,
            pendingStories: (stories || []).filter((t) => t.status === 'pending').length,
            openReports: (fb || []).filter((f) => f.status === 'open').length,
            pendingDeletions: (dels || []).filter((d) => d.status === 'pending').length
          }
        });
      }

      if (url.startsWith('/api/admin/students') && method === 'GET') {
        const params = new URLSearchParams(url.split('?')[1] || '');
        const q = (params.get('q') || '').trim().toLowerCase();
        const date = params.get('date') || '';
        const connType = params.get('connectionType') || '';
        const status = params.get('status') || '';

        const { data: rows, error } = await client.from('students').select('*').order('created_at', { ascending: false });
        if (error) return fail(error);
        let mapped = (rows || []).map(mapSbStudent);
        if (q) {
          mapped = mapped.filter((s) =>
            [s.fullName, s.displayName, s.email, s.hobbies, s.aboutMeLetter].some((v) => String(v || '').toLowerCase().includes(q))
          );
        }
        if (date) mapped = mapped.filter((s) => s.availableDates.includes(date));
        if (connType) mapped = mapped.filter((s) => s.connectionType === connType);
        if (status) mapped = mapped.filter((s) => s.status === status);
        return ok({ students: mapped });
      }

      const stMatch = url.match(/^\/api\/admin\/students\/(\d+)$/);
      if (stMatch && method === 'PATCH') {
        const { error } = await client
          .from('students')
          .update({ status: body.status, admin_notes: body.adminNotes, updated_at: new Date().toISOString() })
          .eq('id', Number(stMatch[1]));
        return error ? fail(error) : ok({ updated: true });
      }
      if (stMatch && method === 'DELETE') {
        const { error } = await client.from('students').delete().eq('id', Number(stMatch[1]));
        return error ? fail(error) : ok({ deleted: true });
      }

      if (url === '/api/admin/match-suggestions' && method === 'GET') {
        const [{ data: rows }, { data: existing }] = await Promise.all([
          client.from('students').select('*').eq('status', 'active'),
          client.from('connections').select('student_a_id, student_b_id, status')
        ]);
        const students = (rows || []).map(mapSbStudent);
        const pairedSet = new Set(
          (existing || [])
            .filter((c) => c.status !== 'cancelled')
            .map((c) => `${Math.min(c.student_a_id, c.student_b_id)}:${Math.max(c.student_a_id, c.student_b_id)}`)
        );
        const suggestions = [];
        for (let i = 0; i < students.length; i++) {
          for (let j = i + 1; j < students.length; j++) {
            const a = students[i];
            const b = students[j];
            const key = `${Math.min(a.id, b.id)}:${Math.max(a.id, b.id)}`;
            if (pairedSet.has(key)) continue;
            const mutualDates = a.availableDates.filter((d) => b.availableDates.includes(d));
            const sameConnectionGoal = Boolean(a.connectionType && b.connectionType && a.connectionType === b.connectionType);
            if (mutualDates.length > 0 || sameConnectionGoal) {
              suggestions.push({ studentA: a, studentB: b, mutualDates, sameConnectionGoal, score: mutualDates.length * 3 + (sameConnectionGoal ? 2 : 0) });
            }
          }
        }
        suggestions.sort((x, y) => y.score - x.score);
        return ok({ suggestions });
      }

      if (url === '/api/admin/connections' && method === 'GET') {
        const [{ data: conns, error }, { data: stRows }] = await Promise.all([
          client.from('connections').select('*').order('created_at', { ascending: false }),
          client.from('students').select('id, full_name, email')
        ]);
        if (error) return fail(error);
        const stMap = new Map((stRows || []).map((s) => [s.id, { id: s.id, fullName: s.full_name, email: s.email }]));
        return ok({
          connections: (conns || []).map((c) => ({
            id: c.id,
            status: c.status,
            studentAResponse: c.student_a_response,
            studentBResponse: c.student_b_response,
            mutualDates: Array.isArray(c.mutual_dates) ? c.mutual_dates : [],
            proposedDate: c.proposed_date || '',
            proposedTime: c.proposed_time || '',
            proposedSpot: c.proposed_spot || '',
            studentADateConfirmed: Boolean(c.student_a_date_confirmed),
            studentBDateConfirmed: Boolean(c.student_b_date_confirmed),
            studentA: stMap.get(c.student_a_id),
            studentB: stMap.get(c.student_b_id)
          }))
        });
      }

      if (url === '/api/admin/connections' && method === 'POST') {
        const aId = Number(body.studentAId);
        const bId = Number(body.studentBId);
        const { data: pair } = await client.from('students').select('id, available_dates').in('id', [aId, bId]);
        const aDates = (pair || []).find((p) => p.id === aId)?.available_dates || [];
        const bDates = (pair || []).find((p) => p.id === bId)?.available_dates || [];
        const mutualDates = aDates.filter((d) => bDates.includes(d));
        const { error } = await client.from('connections').insert({
          student_a_id: Math.min(aId, bId),
          student_b_id: Math.max(aId, bId),
          mutual_dates: mutualDates,
          status: 'proposed'
        });
        return error ? fail(error) : ok({ created: true });
      }

      const coordMatch = url.match(/^\/api\/admin\/connections\/(\d+)\/coordinate-date$/);
      if (coordMatch && method === 'PATCH') {
        const { error } = await client
          .from('connections')
          .update({
            proposed_date: body.proposedDate,
            proposed_time: body.proposedTime,
            proposed_spot: body.proposedSpot,
            student_a_date_confirmed: false,
            student_b_date_confirmed: false,
            status: 'date_proposed',
            updated_at: new Date().toISOString()
          })
          .eq('id', Number(coordMatch[1]));
        return error ? fail(error) : ok({ updated: true });
      }

      const cancelMatch = url.match(/^\/api\/admin\/connections\/(\d+)\/cancel$/);
      if (cancelMatch && method === 'PATCH') {
        const { error } = await client
          .from('connections')
          .update({ status: 'cancelled', updated_at: new Date().toISOString() })
          .eq('id', Number(cancelMatch[1]));
        return error ? fail(error) : ok({ cancelled: true });
      }

      if (url === '/api/admin/stories' && method === 'GET') {
        const { data: rows, error } = await client.from('testimonials').select('*').order('created_at', { ascending: false });
        if (error) return fail(error);
        return ok({
          stories: (rows || []).map((s) => {
            const photoUrl = s.photo_filename
              ? (s.photo_filename.startsWith('http') || s.photo_filename.startsWith('/')
                  ? s.photo_filename
                  : client.storage.from('story-photos').getPublicUrl(s.photo_filename).data.publicUrl)
              : '';
            return {
              id: s.id,
              authorName: s.author_name,
              isAnonymous: Boolean(s.is_anonymous),
              storyText: s.story_text,
              photoUrl,
              permissionGranted: Boolean(s.permission_granted),
              status: s.status
            };
          })
        });
      }

      const storyPatch = url.match(/^\/api\/admin\/stories\/(\d+)$/);
      if (storyPatch && method === 'PATCH') {
        const { error } = await client
          .from('testimonials')
          .update({
            status: body.status
          })
          .eq('id', Number(storyPatch[1]));
        return error ? fail(error) : ok({ updated: true });
      }

      if (url === '/api/admin/feedback' && method === 'GET') {
        const { data: items, error } = await client.from('feedback_reports').select('*').order('created_at', { ascending: false });
        return error ? fail(error) : ok({ items: items || [] });
      }

      const fbPatch = url.match(/^\/api\/admin\/feedback\/(\d+)$/);
      if (fbPatch && method === 'PATCH') {
        const { error } = await client.from('feedback_reports').update({ status: body.status }).eq('id', Number(fbPatch[1]));
        return error ? fail(error) : ok({ updated: true });
      }

      if (url === '/api/admin/deletion-requests' && method === 'GET') {
        const { data: requests, error } = await client.from('deletion_requests').select('*').order('created_at', { ascending: false });
        return error ? fail(error) : ok({ requests: requests || [] });
      }

      const delProc = url.match(/^\/api\/admin\/deletion-requests\/(\d+)\/process$/);
      if (delProc && method === 'POST') {
        const reqId = Number(delProc[1]);
        const { data: reqRow } = await client.from('deletion_requests').select('email').eq('id', reqId).single();
        if (reqRow?.email) {
          await client.from('students').delete().ilike('email', reqRow.email.trim());
        }
        const { error } = await client
          .from('deletion_requests')
          .update({ status: 'completed', resolved_at: new Date().toISOString() })
          .eq('id', reqId);
        return error ? fail(error) : ok({ processed: true });
      }

      return fail('Unsupported admin action');
    } catch (err) {
      return fail(err);
    }
  }

  async function api(url, opts = {}) {
    if (supabaseAdminSession && window.EkTaraSupabase) {
      return sbAdminRequest(url, opts);
    }
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async function checkSession() {
    if (window.EkTaraSupabase) {
      try {
        const client = await window.EkTaraSupabase.getClient();
        if (client) {
          const { data: sData } = await client.auth.getSession();
          const user = sData?.session?.user;
          if (user && user.app_metadata?.role === 'admin') {
            supabaseAdminSession = sData.session;
            document.getElementById('admin-login-view').style.display = 'none';
            document.getElementById('admin-app-view').style.display = 'block';
            document.getElementById('admin-whoami').textContent = `Signed in as ${user.email} (Supabase Admin)`;
            await loadAllAdminData();
            return;
          }
        }
      } catch {
        // ignore and fall back to server session check
      }
    }

    supabaseAdminSession = null;
    const { res, data } = await api('/api/admin/session');
    if (res.ok && data.authenticated) {
      document.getElementById('admin-login-view').style.display = 'none';
      document.getElementById('admin-app-view').style.display = 'block';
      document.getElementById('admin-whoami').textContent = `Signed in as ${data.admin.username}`;
      await loadAllAdminData();
    } else {
      document.getElementById('admin-login-view').style.display = 'flex';
      document.getElementById('admin-app-view').style.display = 'none';
    }
  }

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('admin-login-err');
    errEl.classList.remove('visible');
    const username = document.getElementById('admin-username').value.trim();
    const password = document.getElementById('admin-password').value;

    if (username.includes('@') && window.EkTaraSupabase) {
      const client = await window.EkTaraSupabase.getClient();
      if (client) {
        const { data: authData, error } = await client.auth.signInWithPassword({ email: username.toLowerCase(), password });
        if (error) {
          errEl.textContent = error.message || 'Sign-in failed.';
          errEl.classList.add('visible');
          return;
        }
        if (authData?.user?.app_metadata?.role !== 'admin') {
          await client.auth.signOut();
          errEl.textContent = 'Access denied: this Supabase user does not have app_metadata.role = "admin".';
          errEl.classList.add('visible');
          return;
        }
        await checkSession();
        return;
      }
    }

    const { res, data } = await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      errEl.textContent = data.error || 'Sign-in failed.';
      errEl.classList.add('visible');
      return;
    }
    await checkSession();
  });

  document.getElementById('admin-logout-btn').addEventListener('click', async () => {
    if (supabaseAdminSession && window.EkTaraSupabase) {
      await window.EkTaraSupabase.signOut();
      supabaseAdminSession = null;
    }
    await api('/api/admin/logout', { method: 'POST' });
    await checkSession();
  });

  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      ['students', 'matching', 'stories', 'feedback', 'deletions'].forEach((id) => {
        document.getElementById(`tab-${id}`).style.display = id === target ? 'block' : 'none';
      });
    });
  });

  async function loadOverview() {
    const { res, data } = await api('/api/admin/overview');
    if (!res.ok) return;
    const c = data.counts;
    document.getElementById('admin-stats-grid').innerHTML = `
      <div class="stat-card"><div class="stat-label">Active Students</div><div class="stat-num">${c.activeStudents}</div></div>
      <div class="stat-card"><div class="stat-label">Total Registered</div><div class="stat-num">${c.totalStudents}</div></div>
      <div class="stat-card"><div class="stat-label">Mutual Matches</div><div class="stat-num">${c.mutuallyAccepted}</div></div>
      <div class="stat-card"><div class="stat-label">Confirmed Dates</div><div class="stat-num">${c.confirmedDates}</div></div>
      <div class="stat-card"><div class="stat-label">Pending Stories</div><div class="stat-num">${c.pendingStories}</div></div>
      <div class="stat-card"><div class="stat-label">Open Reports</div><div class="stat-num">${c.openReports}</div></div>
      <div class="stat-card"><div class="stat-label">Deletion Requests</div><div class="stat-num">${c.pendingDeletions}</div></div>
    `;
  }

  async function loadStudents() {
    const params = new URLSearchParams();
    const q = document.getElementById('filter-q').value.trim();
    const date = document.getElementById('filter-date').value;
    const connectionType = document.getElementById('filter-connection').value;
    const status = document.getElementById('filter-status').value;
    if (q) params.set('q', q);
    if (date) params.set('date', date);
    if (connectionType) params.set('connectionType', connectionType);
    if (status) params.set('status', status);

    const { res, data } = await api(`/api/admin/students?${params.toString()}`);
    if (!res.ok) return;
    currentStudents = data.students || [];

    const tbody = document.getElementById('students-tbody');
    if (currentStudents.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted);">No students match the current filters.</td></tr>';
      return;
    }

    tbody.innerHTML = currentStudents.map((s) => `
      <tr>
        <td>
          <strong>${esc(s.fullName)}</strong> (Age ${s.age})<br/>
          <span style="font-size:0.8rem;color:var(--muted);">Display: ${esc(s.displayName || '—')}</span>
        </td>
        <td>
          <div>${esc(s.email)}</div>
          ${s.phone ? `<div style="font-size:0.8rem;color:var(--muted);">Phone: ${esc(s.phone)}</div>` : ''}
          ${s.instagramPrivate ? `<div style="font-size:0.8rem;color:var(--muted);">IG: ${esc(s.instagramPrivate)}</div>` : ''}
        </td>
        <td>${esc(s.connectionType || 'Not specified')}</td>
        <td>${s.availableDates.length ? s.availableDates.slice(0, 4).map(esc).join(', ') + (s.availableDates.length > 4 ? ` (+${s.availableDates.length - 4})` : '') : '<span style="color:var(--muted);">None selected</span>'}</td>
        <td><span class="pill ${esc(s.status)}">${esc(s.status)}</span></td>
        <td>
          <button type="button" class="btn btn-clean" data-view-student="${s.id}" style="padding:6px 10px;font-size:0.8rem;">View</button>
          <button type="button" class="btn btn-danger" data-del-student="${s.id}" style="padding:6px 10px;font-size:0.8rem;">Delete</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-view-student]').forEach((btn) => {
      btn.addEventListener('click', () => openStudentModal(Number(btn.dataset.viewStudent)));
    });
    tbody.querySelectorAll('[data-del-student]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Permanently delete this student registration?')) return;
        await api(`/api/admin/students/${btn.dataset.delStudent}`, { method: 'DELETE' });
        await loadAllAdminData();
      });
    });
  }

  function openStudentModal(id) {
    const s = currentStudents.find((x) => x.id === id);
    if (!s) return;
    const backdrop = document.getElementById('student-detail-backdrop');
    document.getElementById('student-detail-content').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;">${esc(s.fullName)} — Full Profile</h3>
        <button type="button" class="btn btn-clean" id="close-student-detail">&times;</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;font-size:0.88rem;">
        <div class="stat-card">
          <strong>Private Registration Details</strong><br/>
          Age: ${s.age}<br/>
          Height: ${esc(s.heightDisplay)}<br/>
          Weight: ${s.weightKg} kg<br/>
          Email: ${esc(s.email)}<br/>
          Phone: ${esc(s.phone || 'Not provided')}<br/>
          Private IG: ${esc(s.instagramPrivate || 'Not provided')}
        </div>
        <div class="stat-card">
          <strong>Partner-Facing Introduction &amp; Consent</strong><br/>
          Consent to share selected intro: <strong>${s.sharingPreferences.consentShareIntro ? 'Yes' : 'No'}</strong><br/>
          Display Name: ${esc(s.displayName || '—')} (${s.sharingPreferences.shareDisplayName ? 'Shared' : 'Hidden'})<br/>
          Public IG: ${esc(s.instagramPublic || '—')} (${s.sharingPreferences.shareInstagram ? 'Opted in after match' : 'Hidden'})<br/>
          Hobbies: ${esc(s.hobbies || '—')}<br/>
          Starters: ${esc(s.conversationStarters || '—')}
        </div>
      </div>
      <div class="stat-card" style="margin-bottom:14px;font-size:0.9rem;">
        <strong>Before We Meet... Open Note:</strong>
        <p style="white-space:pre-line;margin:8px 0 0;">${esc(s.aboutMeLetter || 'No note written.')}</p>
      </div>
      <div class="stat-card" style="margin-bottom:14px;font-size:0.88rem;">
        <strong>Available Dates:</strong> ${s.availableDates.length ? s.availableDates.map(esc).join(', ') : 'None selected'}
      </div>
      <div style="display:grid;grid-template-columns:1fr 2fr auto;gap:10px;align-items:end;">
        <div>
          <label style="font-size:0.8rem;font-weight:700;">Status</label>
          <select class="select" id="modal-st-status">
            <option value="active" ${s.status === 'active' ? 'selected' : ''}>active</option>
            <option value="paused" ${s.status === 'paused' ? 'selected' : ''}>paused</option>
            <option value="withdrawn" ${s.status === 'withdrawn' ? 'selected' : ''}>withdrawn</option>
          </select>
        </div>
        <div>
          <label style="font-size:0.8rem;font-weight:700;">Coordinator Notes</label>
          <input class="input" id="modal-st-notes" value="${esc(s.adminNotes)}" />
        </div>
        <button type="button" class="btn" id="save-st-modal">Save</button>
      </div>
    `;
    backdrop.classList.add('open');
    document.getElementById('close-student-detail').addEventListener('click', () => backdrop.classList.remove('open'));
    document.getElementById('save-st-modal').addEventListener('click', async () => {
      await api(`/api/admin/students/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: document.getElementById('modal-st-status').value,
          adminNotes: document.getElementById('modal-st-notes').value
        })
      });
      backdrop.classList.remove('open');
      await loadAllAdminData();
    });
  }

  document.getElementById('apply-student-filters').addEventListener('click', loadStudents);

  async function loadMatching() {
    const sugRes = await api('/api/admin/match-suggestions');
    const sugList = document.getElementById('suggestions-list');
    const suggestions = sugRes.data.suggestions || [];

    if (suggestions.length === 0) {
      sugList.innerHTML = '<p style="color:var(--muted);">No new mutual-availability or preference suggestions right now.</p>';
    } else {
      sugList.innerHTML = suggestions.map((sg) => `
        <div class="stat-card" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <strong>${esc(sg.studentA.fullName)}</strong> &harr; <strong>${esc(sg.studentB.fullName)}</strong><br/>
            <span style="font-size:0.84rem;color:var(--muted);">
              Mutual Dates: ${sg.mutualDates.length ? sg.mutualDates.map(esc).join(', ') : 'None yet'}
              ${sg.sameConnectionGoal ? ` &bull; Shared Goal: ${esc(sg.studentA.connectionType)}` : ''}
            </span>
          </div>
          <button type="button" class="btn" data-propose-a="${sg.studentA.id}" data-propose-b="${sg.studentB.id}">Propose Connection</button>
        </div>
      `).join('');

      sugList.querySelectorAll('[data-propose-a]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const { res, data } = await api('/api/admin/connections', {
            method: 'POST',
            body: JSON.stringify({
              studentAId: Number(btn.dataset.proposeA),
              studentBId: Number(btn.dataset.proposeB)
            })
          });
          if (!res.ok) alert(data.error || 'Could not propose connection.');
          await loadAllAdminData();
        });
      });
    }

    const connRes = await api('/api/admin/connections');
    const connList = document.getElementById('connections-list');
    const connections = connRes.data.connections || [];
    if (connections.length === 0) {
      connList.innerHTML = '<p style="color:var(--muted);">No connection records yet.</p>';
      return;
    }

    connList.innerHTML = connections.map((c) => {
      const bothAccepted = c.studentAResponse === 'accepted' && c.studentBResponse === 'accepted';
      return `
        <div class="stat-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <strong>${esc(c.studentA?.fullName)}</strong> (${esc(c.studentAResponse)}) &harr;
              <strong>${esc(c.studentB?.fullName)}</strong> (${esc(c.studentBResponse)})
            </div>
            <span class="pill ${esc(c.status)}">${esc(c.status.replace(/_/g, ' '))}</span>
          </div>
          <div style="font-size:0.84rem;color:var(--muted);margin-top:6px;">
            Mutual Available Dates: ${c.mutualDates.length ? c.mutualDates.map(esc).join(', ') : 'None overlapping yet'}
          </div>
          ${c.proposedDate ? `
            <div style="margin-top:8px;font-size:0.86rem;background:#fff7fa;padding:8px 12px;border-radius:10px;">
              <strong>Coordinated Date:</strong> ${esc(c.proposedDate)} at ${esc(c.proposedTime)} &mdash; ${esc(c.proposedSpot)}<br/>
              Confirmations: ${esc(c.studentA?.fullName)}: ${c.studentADateConfirmed ? 'Confirmed ✓' : 'Pending'} |
              ${esc(c.studentB?.fullName)}: ${c.studentBDateConfirmed ? 'Confirmed ✓' : 'Pending'}
            </div>
          ` : ''}
          ${bothAccepted && c.status !== 'cancelled' ? `
            <div style="display:grid;grid-template-columns:1fr 1fr 1.5fr auto;gap:8px;margin-top:10px;">
              <input class="input" type="date" id="cd-date-${c.id}" value="${esc(c.proposedDate || c.mutualDates[0] || '')}" />
              <input class="input" type="text" id="cd-time-${c.id}" placeholder="Time (e.g. 5:00 PM)" value="${esc(c.proposedTime || '')}" />
              <input class="input" type="text" id="cd-spot-${c.id}" placeholder="Campus/Agartala spot" value="${esc(c.proposedSpot || '')}" />
              <button type="button" class="btn" data-coord-conn="${c.id}">Propose Date</button>
            </div>
          ` : ''}
          ${c.status !== 'cancelled' ? `
            <div style="margin-top:10px;">
              <button type="button" class="btn btn-danger" data-cancel-conn="${c.id}" style="padding:5px 10px;font-size:0.78rem;">Cancel Connection</button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    connList.querySelectorAll('[data-coord-conn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.coordConn;
        const { res, data } = await api(`/api/admin/connections/${id}/coordinate-date`, {
          method: 'PATCH',
          body: JSON.stringify({
            proposedDate: document.getElementById(`cd-date-${id}`).value,
            proposedTime: document.getElementById(`cd-time-${id}`).value.trim(),
            proposedSpot: document.getElementById(`cd-spot-${id}`).value.trim()
          })
        });
        if (!res.ok) alert(data.error || 'Could not propose date.');
        await loadAllAdminData();
      });
    });

    connList.querySelectorAll('[data-cancel-conn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/connections/${btn.dataset.cancelConn}/cancel`, { method: 'PATCH' });
        await loadAllAdminData();
      });
    });
  }

  async function loadStories() {
    const { res, data } = await api('/api/admin/stories');
    if (!res.ok) return;
    const el = document.getElementById('admin-stories-list');
    const stories = data.stories || [];
    if (stories.length === 0) {
      el.innerHTML = '<p style="color:var(--muted);">No stories submitted yet.</p>';
      return;
    }
    el.innerHTML = stories.map((s) => `
      <div class="stat-card" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>${esc(s.authorName)} ${s.isAnonymous ? '(Anonymous)' : ''}</strong>
          <span class="pill ${esc(s.status)}">${esc(s.status)}</span>
        </div>
        <p style="margin:8px 0;">"${esc(s.storyText)}"</p>
        ${s.photoUrl ? `<img src="${s.photoUrl}" alt="Submitted photo" style="max-height:140px;border-radius:10px;margin-bottom:8px;" />` : ''}
        <div style="font-size:0.82rem;color:var(--muted);margin-bottom:8px;">Explicit permission granted: <strong>${s.permissionGranted ? 'Yes' : 'No'}</strong></div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn" data-story-status="${s.id}" data-val="approved">Approve &amp; Publish</button>
          <button type="button" class="btn btn-danger" data-story-status="${s.id}" data-val="rejected">Reject</button>
        </div>
      </div>
    `).join('');

    el.querySelectorAll('[data-story-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/stories/${btn.dataset.storyStatus}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: btn.dataset.val })
        });
        await loadAllAdminData();
      });
    });
  }

  async function loadFeedback() {
    const { res, data } = await api('/api/admin/feedback');
    if (!res.ok) return;
    const el = document.getElementById('admin-feedback-list');
    const items = data.items || [];
    if (items.length === 0) {
      el.innerHTML = '<p style="color:var(--muted);">No feedback or safety reports yet.</p>';
      return;
    }
    el.innerHTML = items.map((f) => `
      <div class="stat-card" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>[${esc(f.kind)}] ${esc(f.subject)}</strong>
          <span class="pill">${esc(f.status)}</span>
        </div>
        <div style="font-size:0.82rem;color:var(--muted);">From: ${esc(f.reporter_email || 'Anonymous')}</div>
        <p style="margin:8px 0;">${esc(f.message)}</p>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-clean" data-fb-resolve="${f.id}" data-val="reviewed">Mark Reviewed</button>
          <button type="button" class="btn" data-fb-resolve="${f.id}" data-val="resolved">Mark Resolved</button>
        </div>
      </div>
    `).join('');

    el.querySelectorAll('[data-fb-resolve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/feedback/${btn.dataset.fbResolve}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: btn.dataset.val })
        });
        await loadAllAdminData();
      });
    });
  }

  async function loadDeletions() {
    const { res, data } = await api('/api/admin/deletion-requests');
    if (!res.ok) return;
    const el = document.getElementById('admin-deletions-list');
    const reqs = data.requests || [];
    if (reqs.length === 0) {
      el.innerHTML = '<p style="color:var(--muted);">No data deletion requests.</p>';
      return;
    }
    el.innerHTML = reqs.map((r) => `
      <div class="stat-card" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <strong>${esc(r.email)}</strong> &mdash; <span class="pill ${esc(r.status)}">${esc(r.status)}</span><br/>
          <span style="font-size:0.84rem;color:var(--muted);">Reason: ${esc(r.reason || 'None given')}</span>
        </div>
        ${r.status === 'pending'
          ? `<button type="button" class="btn btn-danger" data-proc-del="${r.id}">Process &amp; Purge Student Data</button>`
          : `<span style="font-size:0.82rem;color:var(--muted);">Resolved ${esc(r.resolved_at)}</span>`}
      </div>
    `).join('');

    el.querySelectorAll('[data-proc-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Purge student data matching this email and mark request completed?')) return;
        await api(`/api/admin/deletion-requests/${btn.dataset.procDel}/process`, { method: 'POST' });
        await loadAllAdminData();
      });
    });
  }

  async function loadAllAdminData() {
    await Promise.all([
      loadOverview(),
      loadStudents(),
      loadMatching(),
      loadStories(),
      loadFeedback(),
      loadDeletions()
    ]);
  }

  checkSession();
})();
