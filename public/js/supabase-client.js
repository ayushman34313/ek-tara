/**
 * EK TARA Browser Supabase Client & Data Layer
 * Uses ONLY the public Supabase URL + Publishable Key from /api/config.
 * Never holds or exposes any service_role key.
 */
(() => {
  let clientPromise = null;
  let realtimeChannel = null;

  async function init() {
    if (clientPromise) return clientPromise;
    clientPromise = (async () => {
      try {
        const res = await fetch('/api/config');
        const cfg = await res.json();
        if (!cfg.supabaseEnabled || !cfg.supabaseUrl || !cfg.supabasePublishableKey || !window.supabase) {
          return { enabled: false, client: null };
        }
        const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          }
        });
        return { enabled: true, client, url: cfg.supabaseUrl };
      } catch {
        return { enabled: false, client: null };
      }
    })();
    return clientPromise;
  }

  async function getClient() {
    const { enabled, client } = await init();
    return enabled ? client : null;
  }

  function mapStudentRowToClient(row) {
    if (!row) return null;
    return {
      id: row.id,
      authUserId: row.auth_user_id,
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
      profilePicturePath: row.profile_picture_path || '',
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
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  function computeHeightFields(payload) {
    if (payload.heightUnit === 'ft_in') {
      const feet = Number(payload.heightFeet);
      const inches = Number(payload.heightInches || 0);
      const cm = Math.round(((feet * 12) + inches) * 2.54 * 10) / 10;
      return {
        height_cm: cm,
        height_display: `${feet} ft ${inches} in (${Math.round(cm)} cm)`
      };
    }
    const cm = Math.round(Number(payload.heightCm) * 10) / 10;
    return {
      height_cm: cm,
      height_display: `${cm} cm`
    };
  }

  function buildStudentInsertRecord(payload, authUserId) {
    const h = computeHeightFields(payload);
    return {
      auth_user_id: authUserId,
      full_name: payload.fullName,
      age: Number(payload.age),
      height_cm: h.height_cm,
      height_display: h.height_display,
      weight_kg: Math.round(Number(payload.weightKg) * 10) / 10,
      email: payload.email.toLowerCase(),
      phone: payload.phone || '',
      instagram_private: payload.instagramPrivate || '',
      display_name: payload.displayName || '',
      instagram_public: payload.instagramPublic || '',
      short_intro: payload.shortIntro || '',
      about_me_letter: payload.aboutMeLetter || '',
      hobbies: payload.hobbies || '',
      conversation_starters: payload.conversationStarters || '',
      connection_type: payload.connectionType || '',
      share_display_name: payload.shareDisplayName !== false,
      share_about_me: payload.shareAboutMe !== false,
      share_short_intro: payload.shareShortIntro !== false,
      share_hobbies: payload.shareHobbies !== false,
      share_starters: payload.shareStarters !== false,
      share_connection_type: payload.shareConnectionType !== false,
      share_instagram: payload.shareInstagram === true,
      share_profile_picture: payload.shareProfilePicture === true,
      consent_age_terms: true,
      consent_share_intro: payload.consentShareIntro === true,
      available_dates: Array.isArray(payload.availableDates) ? payload.availableDates : [],
      status: 'active'
    };
  }

  function savePendingDraft(email, payload) {
    try {
      localStorage.setItem(`ek_tara_pending_${email.toLowerCase()}`, JSON.stringify(payload));
    } catch {}
  }

  function consumePendingDraft(email) {
    try {
      const key = `ek_tara_pending_${email.toLowerCase()}`;
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      localStorage.removeItem(key);
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async function ensureStudentFromDraftIfNeeded(client, user) {
    const { data: existing } = await client
      .from('students')
      .select('*')
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (existing) return existing;

    // Check if an unlinked row exists by email (linked via auth trigger) or create from draft
    const draft = consumePendingDraft(user.email || '');
    if (!draft) return null;

    const record = buildStudentInsertRecord(draft, user.id);
    const { data: inserted, error } = await client
      .from('students')
      .upsert(record, { onConflict: 'auth_user_id' })
      .select('*')
      .single();
    if (error) throw error;
    return inserted;
  }

  async function registerStudent(payload, password) {
    const client = await getClient();
    if (!client) throw new Error('Supabase client is not configured.');

    const { data: authData, error: authError } = await client.auth.signUp({
      email: payload.email.toLowerCase(),
      password
    });
    if (authError) throw authError;

    const user = authData.user;
    if (!user) throw new Error('Registration did not return a user record.');

    // If email confirmation is required, authData.session is null: store draft locally
    // and complete profile insertion automatically on first confirmed sign-in.
    if (!authData.session) {
      savePendingDraft(payload.email, payload);
      return {
        needsEmailConfirmation: true,
        email: payload.email.toLowerCase()
      };
    }

    const record = buildStudentInsertRecord(payload, user.id);
    const { data: studentRow, error: insertErr } = await client
      .from('students')
      .upsert(record, { onConflict: 'auth_user_id' })
      .select('*')
      .single();

    if (insertErr) throw insertErr;
    return {
      needsEmailConfirmation: false,
      student: mapStudentRowToClient(studentRow)
    };
  }

  async function signInWithPassword(email, password) {
    const client = await getClient();
    if (!client) throw new Error('Supabase client not configured.');
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    });
    if (error) throw error;
    const student = await ensureStudentFromDraftIfNeeded(client, data.user);
    return { user: data.user, student: mapStudentRowToClient(student) };
  }

  async function sendMagicLink(email) {
    const client = await getClient();
    if (!client) throw new Error('Supabase client not configured.');
    const { error } = await client.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin }
    });
    if (error) throw error;
    return true;
  }

  async function signOut() {
    const client = await getClient();
    if (!client) return;
    if (realtimeChannel) {
      await client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
    await client.auth.signOut();
  }

  async function getCurrentStudentBundle() {
    const client = await getClient();
    if (!client) return null;
    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return null;

    const studentRow = await ensureStudentFromDraftIfNeeded(client, user);
    if (!studentRow) return { user, student: null, connections: [], notifications: [] };

    const student = mapStudentRowToClient(studentRow);
    const [connections, notifications] = await Promise.all([
      getMyConnections(student.id),
      getNotifications(student.id)
    ]);

    return { user, student, connections, notifications };
  }

  async function getSignedProfilePictureUrl(path) {
    if (!path) return null;
    const client = await getClient();
    if (!client) return null;
    const { data, error } = await client.storage
      .from('profile-pictures')
      .createSignedUrl(path, 3600);
    if (error) return null;
    return data?.signedUrl || null;
  }

  async function uploadProfilePicture(file, studentId) {
    const client = await getClient();
    if (!client) throw new Error('Supabase client not configured.');
    const { data: userRes } = await client.auth.getUser();
    const user = userRes?.user;
    if (!user) throw new Error('Please sign in first.');

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      throw new Error('Only PNG, JPEG, or WebP images are allowed.');
    }
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('Profile picture must be under 3 MB.');
    }

    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const filePath = `${user.id}/avatar.${ext}`;

    const { error: upErr } = await client.storage
      .from('profile-pictures')
      .upload(filePath, file, { upsert: true, contentType: file.type });
    if (upErr) throw upErr;

    const { error: updErr } = await client
      .from('students')
      .update({ profile_picture_path: filePath, updated_at: new Date().toISOString() })
      .eq('id', studentId);
    if (updErr) throw updErr;

    const signedUrl = await getSignedProfilePictureUrl(filePath);
    return { filePath, signedUrl };
  }

  async function updateAvailability(studentId, availableDates) {
    const client = await getClient();
    const { error } = await client
      .from('students')
      .update({ available_dates: availableDates, updated_at: new Date().toISOString() })
      .eq('id', studentId);
    if (error) throw error;
    return availableDates;
  }

  async function updateIntroduction(studentId, fields) {
    const client = await getClient();
    const { data, error } = await client
      .from('students')
      .update({
        display_name: fields.displayName,
        instagram_public: fields.instagramPublic,
        short_intro: fields.shortIntro,
        about_me_letter: fields.aboutMeLetter,
        hobbies: fields.hobbies,
        conversation_starters: fields.conversationStarters,
        connection_type: fields.connectionType,
        consent_share_intro: fields.consentShareIntro,
        share_display_name: fields.shareDisplayName,
        share_about_me: fields.shareAboutMe,
        share_short_intro: fields.shareShortIntro,
        share_hobbies: fields.shareHobbies,
        share_starters: fields.shareStarters,
        share_instagram: fields.shareInstagram,
        share_profile_picture: fields.shareProfilePicture,
        updated_at: new Date().toISOString()
      })
      .eq('id', studentId)
      .select('*')
      .single();
    if (error) throw error;
    return mapStudentRowToClient(data);
  }

  async function toggleWithdraw(studentId, currentStatus) {
    const client = await getClient();
    const nextStatus = currentStatus === 'withdrawn' ? 'active' : 'withdrawn';
    const { error } = await client
      .from('students')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', studentId);
    if (error) throw error;
    return nextStatus;
  }

  async function deleteMyStudentAccount(studentId, authUserId) {
    const client = await getClient();
    // Delete any uploaded profile pictures first
    if (authUserId) {
      const { data: list } = await client.storage.from('profile-pictures').list(authUserId);
      if (list && list.length > 0) {
        await client.storage.from('profile-pictures').remove(list.map((f) => `${authUserId}/${f.name}`));
      }
    }
    const { error } = await client.from('students').delete().eq('id', studentId);
    if (error) throw error;
    await signOut();
  }

  async function getDiscoveryCards(myStudentId) {
    const client = await getClient();
    if (!client) return [];

    const [{ data: cards, error: cardsErr }, { data: myLikes }] = await Promise.all([
      client
        .from('student_public_cards')
        .select('*')
        .eq('status', 'active')
        .neq('student_id', myStudentId)
        .order('updated_at', { ascending: false })
        .limit(40),
      client
        .from('likes')
        .select('to_student_id, status')
        .eq('from_student_id', myStudentId)
    ]);
    if (cardsErr) throw cardsErr;

    const likedSet = new Set((myLikes || []).map((l) => l.to_student_id));
    return (cards || []).filter((c) => !likedSet.has(c.student_id));
  }

  async function sendLike(fromStudentId, toStudentId, status = 'liked') {
    const client = await getClient();
    const { data, error } = await client
      .from('likes')
      .upsert({ from_student_id: fromStudentId, to_student_id: toStudentId, status }, { onConflict: 'from_student_id,to_student_id' })
      .select('*')
      .single();
    if (error) throw error;

    // Check if mutual match was created by trigger
    const { data: conn } = await client
      .from('connections')
      .select('id, status')
      .or(`and(student_a_id.eq.${fromStudentId},student_b_id.eq.${toStudentId}),and(student_a_id.eq.${toStudentId},student_b_id.eq.${fromStudentId})`)
      .maybeSingle();

    return {
      like: data,
      matched: Boolean(conn && ['mutually_accepted', 'date_proposed', 'date_confirmed'].includes(conn.status)),
      connectionId: conn?.id || null
    };
  }

  async function getMyConnections(myStudentId) {
    const client = await getClient();
    if (!client) return [];

    const [{ data: conns, error }, { data: partnerCards }] = await Promise.all([
      client
        .from('connections')
        .select('*')
        .or(`student_a_id.eq.${myStudentId},student_b_id.eq.${myStudentId}`)
        .order('updated_at', { ascending: false }),
      client
        .from('connection_partner_cards')
        .select('*')
        .eq('viewer_student_id', myStudentId)
    ]);

    if (error) throw error;
    const cardMap = new Map((partnerCards || []).map((pc) => [pc.connection_id, pc]));

    const formatted = await Promise.all((conns || []).map(async (conn) => {
      const isA = conn.student_a_id === myStudentId;
      const partnerId = isA ? conn.student_b_id : conn.student_a_id;
      const myResponse = isA ? conn.student_a_response : conn.student_b_response;
      const partnerResponse = isA ? conn.student_b_response : conn.student_a_response;
      const bothAccepted = conn.student_a_response === 'accepted' && conn.student_b_response === 'accepted';
      const card = cardMap.get(conn.id);
      const partnerPhotoUrl = (bothAccepted && card?.profile_picture_path)
        ? await getSignedProfilePictureUrl(card.profile_picture_path)
        : null;

      return {
        id: conn.id,
        isA,
        partnerStudentId: partnerId,
        status: conn.status,
        myResponse,
        partnerResponse,
        bothAccepted,
        mutualDates: Array.isArray(conn.mutual_dates) ? conn.mutual_dates : [],
        proposedDate: conn.proposed_date || '',
        proposedTime: conn.proposed_time || '',
        proposedSpot: conn.proposed_spot || '',
        myDateConfirmed: isA ? Boolean(conn.student_a_date_confirmed) : Boolean(conn.student_b_date_confirmed),
        partnerDateConfirmed: isA ? Boolean(conn.student_b_date_confirmed) : Boolean(conn.student_a_date_confirmed),
        partnerIntro: card
          ? {
              hasConsentedIntro: Boolean(card.has_consented_intro),
              displayName: card.display_name || 'A Fellow NITA Student',
              shortIntro: card.short_intro || '',
              aboutMeLetter: card.about_me_letter || '',
              hobbies: card.hobbies || '',
              conversationStarters: card.conversation_starters || '',
              connectionType: card.connection_type || '',
              instagramPublic: card.instagram_public || '',
              profilePictureUrl: partnerPhotoUrl
            }
          : {
              hasConsentedIntro: false,
              displayName: 'A Fellow NITA Student',
              message: 'Private introduction.'
            },
        createdAt: conn.created_at,
        updatedAt: conn.updated_at
      };
    }));

    return formatted;
  }

  async function respondToConnection(connId, myStudentId, decision) {
    const client = await getClient();
    const { data: conn, error: fetchErr } = await client
      .from('connections')
      .select('*')
      .eq('id', connId)
      .single();
    if (fetchErr) throw fetchErr;

    const isA = conn.student_a_id === myStudentId;
    const nextA = isA ? decision : conn.student_a_response;
    const nextB = !isA ? decision : conn.student_b_response;
    let nextStatus = conn.status;
    if (nextA === 'declined' || nextB === 'declined') {
      nextStatus = 'declined';
    } else if (nextA === 'accepted' && nextB === 'accepted') {
      nextStatus = conn.proposed_date ? conn.status : 'mutually_accepted';
    }

    const { error } = await client
      .from('connections')
      .update({
        student_a_response: nextA,
        student_b_response: nextB,
        status: nextStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', connId);
    if (error) throw error;
  }

  async function confirmConnectionDate(connId, myStudentId) {
    const client = await getClient();
    const { data: conn, error: fetchErr } = await client
      .from('connections')
      .select('*')
      .eq('id', connId)
      .single();
    if (fetchErr) throw fetchErr;

    const isA = conn.student_a_id === myStudentId;
    const nextConfA = isA ? true : conn.student_a_date_confirmed;
    const nextConfB = !isA ? true : conn.student_b_date_confirmed;
    const nextStatus = (nextConfA && nextConfB) ? 'date_confirmed' : 'date_proposed';

    const { error } = await client
      .from('connections')
      .update({
        student_a_date_confirmed: nextConfA,
        student_b_date_confirmed: nextConfB,
        status: nextStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', connId);
    if (error) throw error;
  }

  async function getMessages(connectionId) {
    const client = await getClient();
    const { data, error } = await client
      .from('messages')
      .select('*')
      .eq('connection_id', connectionId)
      .order('created_at', { ascending: true })
      .limit(150);
    if (error) throw error;
    return data || [];
  }

  async function sendMessage(connectionId, senderStudentId, recipientStudentId, body) {
    const client = await getClient();
    const { data, error } = await client
      .from('messages')
      .insert({
        connection_id: connectionId,
        sender_student_id: senderStudentId,
        recipient_student_id: recipientStudentId,
        body: body.trim()
      })
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  async function markMessagesRead(connectionId, myStudentId) {
    const client = await getClient();
    await client
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('connection_id', connectionId)
      .eq('recipient_student_id', myStudentId)
      .is('read_at', null);
  }

  async function getNotifications(myStudentId) {
    const client = await getClient();
    if (!client) return [];
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('student_id', myStudentId)
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) throw error;
    return data || [];
  }

  async function markAllNotificationsRead(myStudentId) {
    const client = await getClient();
    await client
      .from('notifications')
      .update({ is_read: true })
      .eq('student_id', myStudentId)
      .eq('is_read', false);
  }

  async function subscribeRealtime(myStudentId, handlers = {}) {
    const client = await getClient();
    if (!client || !myStudentId) return null;
    if (realtimeChannel) {
      await client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }

    realtimeChannel = client
      .channel(`ektara-student-${myStudentId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          if (typeof handlers.onMessage === 'function') handlers.onMessage(payload.new);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `student_id=eq.${myStudentId}` },
        (payload) => {
          if (typeof handlers.onNotification === 'function') handlers.onNotification(payload);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'connections' },
        (payload) => {
          if (typeof handlers.onConnection === 'function') handlers.onConnection(payload);
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'likes', filter: `to_student_id=eq.${myStudentId}` },
        (payload) => {
          if (typeof handlers.onLike === 'function') handlers.onLike(payload);
        }
      )
      .subscribe();

    return realtimeChannel;
  }

  async function getApprovedStories() {
    const client = await getClient();
    if (!client) return null;
    const { data, error } = await client
      .from('testimonials')
      .select('id, author_name, is_anonymous, story_text, photo_filename, created_at')
      .eq('status', 'approved')
      .eq('permission_granted', true)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) return null;

    return (data || []).map((r) => {
      let photoUrl = null;
      if (r.photo_filename) {
        const { data: pub } = client.storage.from('story-photos').getPublicUrl(r.photo_filename);
        photoUrl = pub?.publicUrl || null;
      }
      return {
        id: r.id,
        authorName: r.is_anonymous ? 'Anonymous NITA Student' : r.author_name,
        storyText: r.story_text,
        photoUrl,
        createdAt: r.created_at
      };
    });
  }

  async function submitStory({ isAnonymous, authorName, storyText, permissionGranted, photoFile }) {
    const client = await getClient();
    if (!client) return null;

    let photoFilename = '';
    if (photoFile) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(photoFile.type)) {
        throw new Error('Only valid PNG, JPEG, or WebP images are allowed.');
      }
      if (photoFile.size > 3 * 1024 * 1024) {
        throw new Error('Photo must be under 3 MB.');
      }
      const ext = photoFile.type === 'image/png' ? 'png' : photoFile.type === 'image/webp' ? 'webp' : 'jpg';
      photoFilename = `story_${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${ext}`;
      const { error: upErr } = await client.storage
        .from('story-photos')
        .upload(photoFilename, photoFile, { contentType: photoFile.type });
      if (upErr) throw upErr;
    }

    const { error } = await client.from('testimonials').insert({
      author_name: isAnonymous ? 'Anonymous NITA Student' : authorName,
      is_anonymous: Boolean(isAnonymous),
      story_text: storyText,
      photo_filename: photoFilename,
      permission_granted: Boolean(permissionGranted),
      status: 'pending'
    });
    if (error) throw error;
    return 'Thank you for sharing! Your story has been submitted for review and will only be published with your explicit consent.';
  }

  async function submitFeedback({ kind, email, subject, message }) {
    const client = await getClient();
    if (!client) return null;
    const { error } = await client.from('feedback_reports').insert({
      kind,
      reporter_email: email || '',
      subject,
      message,
      status: 'open'
    });
    if (error) throw error;
    return 'Received safely. Our student team will review this promptly.';
  }

  async function submitDeletionRequest({ email, reason }) {
    const client = await getClient();
    if (!client) return null;
    const { error } = await client.from('deletion_requests').insert({
      email,
      reason: reason || '',
      status: 'pending'
    });
    if (error) throw error;
    return 'Your data deletion request has been logged in Supabase. If you are signed in to "My Profile", you can also delete your account immediately.';
  }

  window.EkTaraSupabase = {
    init,
    getClient,
    registerStudent,
    signInWithPassword,
    sendMagicLink,
    signOut,
    getCurrentStudentBundle,
    getSignedProfilePictureUrl,
    uploadProfilePicture,
    updateAvailability,
    updateIntroduction,
    toggleWithdraw,
    deleteMyStudentAccount,
    getDiscoveryCards,
    sendLike,
    getMyConnections,
    respondToConnection,
    confirmConnectionDate,
    getMessages,
    sendMessage,
    markMessagesRead,
    getNotifications,
    markAllNotificationsRead,
    subscribeRealtime,
    getApprovedStories,
    submitStory,
    submitFeedback,
    submitDeletionRequest
  };
})();
