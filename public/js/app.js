(() => {
  const DATE_IDEAS = [
    {
      art: 'coffee',
      title: 'A Relaxed Coffee Date',
      desc: 'Grab two cups of hot coffee or chai, sit back, and let an easy conversation flow without any rush.'
    },
    {
      art: 'walk',
      title: 'An Evening Campus Walk',
      desc: 'A quiet stroll across campus paths after classes when the evening breeze settles in.'
    },
    {
      art: 'conversation',
      title: 'A Peaceful Conversation',
      desc: 'Find a calm bench or cozy corner to talk about music, classes, dreams, and favorite memories.'
    },
    {
      art: 'food',
      title: 'A Casual Food Outing',
      desc: 'Share momos, Maggi, or snacks together — good food always makes first meetings comfortable.'
    },
    {
      art: 'sunset',
      title: 'A Sunset Conversation',
      desc: 'Watch the sky turn soft pink and lavender while getting to know someone new.'
    },
    {
      art: 'explore',
      title: 'Exploring Places Around Agartala',
      desc: 'When you both feel comfortable, explore a weekend café, park, or local spot around Agartala.'
    }
  ];

  const FAQS = [
    {
      q: '1. Who can use EK TARA?',
      a: 'EK TARA is exclusively designed for students of NIT Agartala who are 18 years of age or older.'
    },
    {
      q: '2. Is registration free?',
      a: 'Yes! Registering on EK TARA and expressing your preferences and availability is completely free.'
    },
    {
      q: '3. Is my email address public?',
      a: 'No, never. Your email address is strictly private and is only used to coordinate potential connections or let you manage your profile.'
    },
    {
      q: '4. Do I need to provide my phone number?',
      a: 'No. Your phone number is completely optional. Only provide it if you are comfortable doing so.'
    },
    {
      q: '5. Is Instagram compulsory?',
      a: 'No, Instagram is completely optional. Even if you add a partner-facing Instagram username, it is never shared unless you explicitly opt in and both students agree to connect.'
    },
    {
      q: '6. Can I update my availability?',
      a: 'Yes! Save the Private Access Code shown after registration and open "My Profile" anytime to update your available dates on the interactive calendar.'
    },
    {
      q: '7. How are potential connections arranged?',
      a: 'Connections are coordinated thoughtfully based on mutual availability and voluntarily shared preferences — never on sensitive physical characteristics. Both students are asked independently whether they are interested before any arrangement is made.'
    },
    {
      q: '8. Will my personal introduction be shared automatically?',
      a: 'Never. Your full name, email, phone, height, and weight are never shown automatically to other students. Only the optional introduction fields you explicitly approve are shared when both students agree.'
    },
    {
      q: '9. Can I withdraw my registration?',
      a: 'Yes, anytime. You can pause/withdraw your profile or permanently delete all of your data from "My Profile" or via the "Delete My Data" link in the footer.'
    },
    {
      q: '10. Is EK TARA officially affiliated with NIT Agartala?',
      a: 'No. EK TARA is an independent student-led initiative created by NIT Agartala students, and is not officially affiliated with or endorsed by NIT Agartala.'
    }
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('open');
      if (!document.querySelector('.modal-backdrop.open')) {
        document.body.style.overflow = '';
      }
    }
  }

  // --- Render Hero Illustrations, Step Illustrations, Date Ideas, FAQs ---
  const leftCharEl = document.getElementById('hero-char-left');
  const rightCharEl = document.getElementById('hero-char-right');
  const panoEl = document.getElementById('hero-campus-panorama');
  if (leftCharEl) leftCharEl.innerHTML = window.EkTaraIllustrations.getLeftStudentArt();
  if (rightCharEl) rightCharEl.innerHTML = window.EkTaraIllustrations.getRightStudentArt();
  if (panoEl) panoEl.innerHTML = window.EkTaraIllustrations.getCampusPanoramaArt();

  document.querySelectorAll('[data-step-art]').forEach((el) => {
    el.innerHTML = window.EkTaraIllustrations.getStepArt(el.dataset.stepArt);
  });

  document.getElementById('date-ideas-grid').innerHTML = DATE_IDEAS.map((idea) => `
    <article class="idea-card">
      <div class="idea-art">${window.EkTaraIllustrations.getDateIdeaArt(idea.art)}</div>
      <div class="idea-body">
        <h3>${escapeHtml(idea.title)}</h3>
        <p>${escapeHtml(idea.desc)}</p>
      </div>
    </article>
  `).join('');

  const faqList = document.getElementById('faq-list');
  faqList.innerHTML = FAQS.map((item, idx) => `
    <div class="faq-item ${idx === 0 ? 'open' : ''}">
      <button type="button" class="faq-question" aria-expanded="${idx === 0 ? 'true' : 'false'}">
        <span>${escapeHtml(item.q)}</span>
        <span class="faq-chevron">+</span>
      </button>
      <div class="faq-answer">${escapeHtml(item.a)}</div>
    </div>
  `).join('');

  faqList.querySelectorAll('.faq-question').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  });

  // --- Mobile Drawer ---
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  mobileBtn.addEventListener('click', () => mobileDrawer.classList.toggle('open'));
  mobileDrawer.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('click', () => mobileDrawer.classList.remove('open'));
  });

  // --- Load Stories (Supabase or local API fallback) ---
  async function loadStories() {
    const container = document.getElementById('stories-container');
    try {
      let stories = null;
      if (window.EkTaraSupabase) {
        stories = await window.EkTaraSupabase.getApprovedStories();
      }
      if (!stories) {
        const res = await fetch('/api/stories');
        const data = await res.json();
        stories = data.stories || [];
      }
      if (stories.length === 0) {
        container.innerHTML = `
          <div class="stories-empty-card">
            <div style="font-size:2rem;margin-bottom:8px;">✨</div>
            <h3 style="margin:0 0 8px;font-size:1.35rem;">Your story could be the first one.</h3>
            <p style="margin:0 auto 14px;max-width:520px;color:var(--dark-rose-muted);font-size:0.94rem;">
              We never publish fake reviews or stock photos pretending to be students. Real NIT Agartala student experiences appear here only after voluntary submission and explicit permission.
            </p>
            <div class="story-card" style="max-width:440px;margin:18px auto 0;text-align:left;">
              <span class="demo-badge">Sample Preview (Demo Illustration)</span>
              <p class="story-quote">"We started with an evening walk near the academic block and ended up talking for two hours over chai."</p>
              <div class="story-author">— Demo Preview &bull; Not a real testimonial</div>
            </div>
          </div>
        `;
      } else {
        container.innerHTML = `<div class="stories-grid">${stories.map((s) => `
          <article class="story-card">
            ${s.photoUrl ? `<img class="story-photo" src="${s.photoUrl}" alt="Student shared moment" />` : ''}
            <p class="story-quote">"${escapeHtml(s.storyText)}"</p>
            <div class="story-author">— ${escapeHtml(s.authorName)}</div>
          </article>
        `).join('')}</div>`;
      }
    } catch {
      container.innerHTML = `<div class="stories-empty-card"><h3>Your story could be the first one.</h3></div>`;
    }
  }
  loadStories();

  // --- Multi-Step Registration Wizard ---
  let currentStep = 1;
  let heightUnit = 'cm';
  let regCalendar = new window.EkTaraCalendar(document.getElementById('reg-calendar-mount'));

  const regErrorBanner = document.getElementById('reg-error-banner');
  const regErrorBottom = document.getElementById('reg-error-banner-bottom');

  function clearFieldErrors() {
    document.querySelectorAll('#registration-modal .input-error').forEach((el) => {
      el.classList.remove('input-error');
    });
  }

  function showRegError(msg, invalidFieldEl = null) {
    clearFieldErrors();
    if (!msg) {
      regErrorBanner.classList.remove('visible');
      regErrorBanner.textContent = '';
      if (regErrorBottom) {
        regErrorBottom.classList.remove('visible');
        regErrorBottom.textContent = '';
      }
      return;
    }
    regErrorBanner.textContent = msg;
    regErrorBanner.classList.add('visible');
    if (regErrorBottom) {
      regErrorBottom.textContent = msg;
      regErrorBottom.classList.add('visible');
    }
    if (invalidFieldEl) {
      invalidFieldEl.classList.add('input-error');
      invalidFieldEl.focus();
      invalidFieldEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      regErrorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  document.querySelectorAll('#registration-modal .input-control').forEach((input) => {
    input.addEventListener('input', () => {
      input.classList.remove('input-error');
    });
  });

  document.querySelectorAll('[data-height-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      heightUnit = btn.dataset.heightUnit;
      document.querySelectorAll('[data-height-unit]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('height-cm-wrap').style.display = heightUnit === 'cm' ? 'block' : 'none';
      document.getElementById('height-ftin-wrap').style.display = heightUnit === 'ft_in' ? 'grid' : 'none';
    });
  });

  document.querySelectorAll('#connection-choices .choice-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('#connection-choices .choice-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      card.querySelector('input[type="radio"]').checked = true;
    });
  });

  document.getElementById('clear-connection-choice').addEventListener('click', () => {
    document.querySelectorAll('#connection-choices .choice-card').forEach((c) => c.classList.remove('selected'));
    document.querySelectorAll('input[name="connectionType"]').forEach((r) => { r.checked = false; });
  });

  function updateWizardUI() {
    const regModalCard = document.querySelector('#registration-modal .modal-card');
    if (regModalCard) regModalCard.scrollTop = 0;
    document.querySelectorAll('.wizard-step').forEach((el) => {
      el.style.display = Number(el.dataset.step) === currentStep ? 'block' : 'none';
    });
    document.querySelectorAll('[data-step-pill]').forEach((pill) => {
      const s = Number(pill.dataset.stepPill);
      pill.classList.toggle('active', s === currentStep);
      pill.classList.toggle('done', s < currentStep);
    });
    document.getElementById('wizard-progress-fill').style.width = `${currentStep * 20}%`;
    document.getElementById('wizard-prev-btn').style.visibility = currentStep === 1 ? 'hidden' : 'visible';
    document.getElementById('wizard-next-btn').style.display = currentStep < 5 ? 'inline-flex' : 'none';
    document.getElementById('wizard-submit-btn').style.display = currentStep === 5 ? 'inline-flex' : 'none';

    if (currentStep === 5) {
      const fullName = document.getElementById('reg-fullName').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const displayName = document.getElementById('reg-displayName').value.trim() || 'Fellow NITA Student';
      const datesCount = regCalendar.getSelectedDates().length;
      const selectedConn = document.querySelector('input[name="connectionType"]:checked');
      document.getElementById('reg-summary-preview').innerHTML = `
        <strong>Private (Never Shared Automatically):</strong> ${escapeHtml(fullName)}, ${escapeHtml(email)}<br/>
        <strong>Partner-Facing Label:</strong> ${escapeHtml(displayName)}<br/>
        <strong>Connection Preference:</strong> ${escapeHtml(selectedConn ? selectedConn.value : 'Not specified (Optional)')}<br/>
        <strong>Available Dates Selected:</strong> ${datesCount} day(s)
      `;
    }
    showRegError('');
  }

  function validateStep1() {
    const fullNameEl = document.getElementById('reg-fullName');
    const ageEl = document.getElementById('reg-age');
    const weightEl = document.getElementById('reg-weightKg');
    const emailEl = document.getElementById('reg-email');
    const passwordEl = document.getElementById('reg-password');

    const fullName = fullNameEl.value.trim();
    const age = Number(ageEl.value);
    const weightKg = Number(weightEl.value);
    const email = emailEl.value.trim();
    const password = passwordEl ? passwordEl.value : '';

    if (fullName.length < 2) return { msg: 'Please enter your Full Name.', field: fullNameEl };
    if (!Number.isInteger(age) || age < 18 || age > 99) return { msg: 'You must be at least 18 years old (valid age 18–99).', field: ageEl };

    if (heightUnit === 'cm') {
      const cmEl = document.getElementById('reg-heightCm');
      const cm = Number(cmEl.value);
      if (!Number.isFinite(cm) || cm < 120 || cm > 230) {
        return { msg: 'Please enter a valid height in centimetres (120–230 cm).', field: cmEl };
      }
    } else {
      const ftEl = document.getElementById('reg-heightFeet');
      const inchEl = document.getElementById('reg-heightInches');
      const ft = Number(ftEl.value);
      const inch = Number(inchEl.value || 0);
      if (!Number.isFinite(ft) || ft < 4 || ft > 7) {
        return { msg: 'Please enter a valid height in feet (4–7 ft).', field: ftEl };
      }
      if (!Number.isFinite(inch) || inch < 0 || inch > 11) {
        return { msg: 'Please enter valid inches (0–11 in).', field: inchEl };
      }
    }

    if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 250) {
      return { msg: 'Please enter a valid weight in kilograms (30–250 kg).', field: weightEl };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return { msg: 'Please enter a valid email address (Gmail, Outlook, Yahoo, etc.).', field: emailEl };
    }
    if (passwordEl && password.length < 6) {
      return { msg: 'Please create an account password (at least 6 characters).', field: passwordEl };
    }
    return null;
  }

  document.getElementById('wizard-next-btn').addEventListener('click', () => {
    if (currentStep === 1) {
      const err = validateStep1();
      if (err) {
        showRegError(err.msg, err.field);
        return;
      }
    }
    if (currentStep < 5) {
      currentStep += 1;
      updateWizardUI();
    }
  });

  document.getElementById('wizard-prev-btn').addEventListener('click', () => {
    if (currentStep > 1) {
      currentStep -= 1;
      updateWizardUI();
    }
  });

  document.getElementById('wizard-submit-btn').addEventListener('click', async () => {
    if (!document.getElementById('consent-age-terms').checked) {
      showRegError('Please confirm that you are at least 18 years old and agree to the privacy policy and terms.');
      return;
    }

    const submitBtn = document.getElementById('wizard-submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    const selectedConn = document.querySelector('input[name="connectionType"]:checked');
    const password = document.getElementById('reg-password')?.value || '';
    const shareAvatarEl = document.getElementById('share-profilePicture');
    const payload = {
      fullName: document.getElementById('reg-fullName').value.trim(),
      age: Number(document.getElementById('reg-age').value),
      heightUnit,
      heightCm: Number(document.getElementById('reg-heightCm').value),
      heightFeet: Number(document.getElementById('reg-heightFeet').value),
      heightInches: Number(document.getElementById('reg-heightInches').value || 0),
      weightKg: Number(document.getElementById('reg-weightKg').value),
      email: document.getElementById('reg-email').value.trim(),
      phone: document.getElementById('reg-phone').value.trim(),
      instagramPrivate: document.getElementById('reg-ig-private').value.trim(),
      displayName: document.getElementById('reg-displayName').value.trim(),
      instagramPublic: document.getElementById('reg-ig-public').value.trim(),
      shortIntro: document.getElementById('reg-shortIntro').value.trim(),
      aboutMeLetter: document.getElementById('reg-aboutMe').value.trim(),
      hobbies: document.getElementById('reg-hobbies').value.trim(),
      conversationStarters: document.getElementById('reg-starters').value.trim(),
      connectionType: selectedConn ? selectedConn.value : '',
      shareDisplayName: document.getElementById('share-displayName').checked,
      shareAboutMe: document.getElementById('share-aboutMe').checked,
      shareShortIntro: document.getElementById('share-shortIntro').checked,
      shareHobbies: document.getElementById('share-hobbies').checked,
      shareStarters: document.getElementById('share-starters').checked,
      shareConnectionType: true,
      shareInstagram: document.getElementById('share-instagram').checked,
      shareProfilePicture: shareAvatarEl ? shareAvatarEl.checked : false,
      consentAgeTerms: document.getElementById('consent-age-terms').checked,
      consentShareIntro: document.getElementById('consent-share-intro').checked,
      availableDates: regCalendar.getSelectedDates()
    };

    try {
      const sbClient = window.EkTaraSupabase ? await window.EkTaraSupabase.getClient() : null;
      if (sbClient) {
        const regResult = await window.EkTaraSupabase.registerStudent(payload, password);
        document.getElementById('reg-wizard-body').style.display = 'none';
        document.getElementById('reg-success-screen').style.display = 'block';
        const codeEl = document.getElementById('success-access-code');
        const copyBtn = document.getElementById('copy-access-code-btn');
        if (regResult.needsEmailConfirmation) {
          codeEl.textContent = 'CHECK EMAIL TO CONFIRM';
          copyBtn.style.display = 'none';
          const box = codeEl.closest('.access-code-box');
          if (box) {
            box.querySelector('p').innerHTML = `We sent a confirmation link to <strong>${escapeHtml(regResult.email)}</strong>. Click it to verify your email, then sign in via <strong>My Profile</strong> with your password!`;
          }
        } else {
          codeEl.textContent = 'AUTHENTICATED ✓';
          copyBtn.style.display = 'none';
          const box = codeEl.closest('.access-code-box');
          if (box) {
            box.querySelector('p').innerHTML = 'Your Supabase account is active! Open <strong>My Profile</strong> anytime to upload a profile picture, discover campus intros, or message mutual matches in real time.';
          }
        }
        return;
      }

      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        showRegError(data.error || 'Could not complete registration. Please check your inputs.');
        return;
      }

      document.getElementById('reg-wizard-body').style.display = 'none';
      document.getElementById('reg-success-screen').style.display = 'block';
      document.getElementById('success-access-code').textContent = data.accessCode;
    } catch (err) {
      showRegError(err?.message || 'Network error while submitting registration. Please try again.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Complete Registration ❤️';
    }
  });

  document.getElementById('copy-access-code-btn').addEventListener('click', async () => {
    const code = document.getElementById('success-access-code').textContent;
    try {
      await navigator.clipboard.writeText(code);
      document.getElementById('copy-access-code-btn').textContent = 'Copied! ✓';
    } catch {
      document.getElementById('copy-access-code-btn').textContent = code;
    }
  });

  function openRegistrationWizard() {
    currentStep = 1;
    document.getElementById('reg-wizard-body').style.display = 'block';
    document.getElementById('reg-success-screen').style.display = 'none';
    updateWizardUI();
    openModal('registration-modal');
  }

  ['open-register-nav', 'open-register-hero', 'open-register-bottom', 'open-register-mobile'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', openRegistrationWizard);
  });

  document.getElementById('close-reg-modal').addEventListener('click', () => closeModal('registration-modal'));
  document.getElementById('success-back-home').addEventListener('click', () => {
    closeModal('registration-modal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // --- Student Self-Service Portal (Supabase Auth + Legacy Fallback) ---
  let portalCalendar = null;
  let currentPortalBundle = null;
  let activeChatConnId = null;
  let portalAuthMode = 'password'; // 'password' | 'code'
  let realtimeBoundStudentId = null;

  async function isSupabaseReady() {
    if (!window.EkTaraSupabase) return false;
    try {
      const client = await window.EkTaraSupabase.getClient();
      return Boolean(client);
    } catch {
      return false;
    }
  }

  function showPortalError(msg) {
    const el = document.getElementById('portal-error');
    if (!msg) {
      el.classList.remove('visible');
      el.textContent = '';
    } else {
      el.textContent = msg;
      el.classList.add('visible');
    }
  }

  function showPortalNotice(msg) {
    const el = document.getElementById('portal-notice');
    if (!msg) {
      el.style.display = 'none';
    } else {
      el.textContent = msg;
      el.style.display = 'block';
    }
  }

  async function renderAvatarPreviews(profilePicturePath) {
    const smEl = document.getElementById('portal-avatar-preview-sm');
    const lgEl = document.getElementById('portal-avatar-preview-lg');
    if (!profilePicturePath || !(await isSupabaseReady())) {
      if (smEl) smEl.style.display = 'none';
      if (lgEl) lgEl.style.display = 'none';
      return;
    }
    const url = await window.EkTaraSupabase.getSignedProfilePictureUrl(profilePicturePath);
    if (url) {
      if (smEl) {
        smEl.src = url;
        smEl.style.display = 'block';
      }
      if (lgEl) {
        lgEl.src = url;
        lgEl.style.display = 'block';
      }
    }
  }

  function updateNotifBadge(notifications) {
    const badge = document.getElementById('portal-notif-badge');
    if (!badge) return;
    const unread = (notifications || []).filter((n) => !n.is_read).length;
    if (unread > 0) {
      badge.textContent = String(unread);
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  function renderNotificationsPane(notifications) {
    const pane = document.getElementById('portal-tab-notifications');
    if (!pane) return;
    updateNotifBadge(notifications);

    if (!notifications || notifications.length === 0) {
      pane.innerHTML = `
        <div class="privacy-callout">
          No notifications yet. When someone matches with you, sends a message, or confirms a date, updates will appear here in real time.
        </div>
      `;
      return;
    }

    pane.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <span style="font-size:0.86rem;color:var(--dark-rose-muted);">Live campus updates</span>
        <button type="button" class="btn-secondary-clean" id="portal-mark-notifs-read" style="padding:6px 12px;font-size:0.8rem;">Mark All Read</button>
      </div>
      ${notifications.map((n) => `
        <div class="notif-item ${n.is_read ? '' : 'unread'}">
          <strong>${escapeHtml(n.title)}</strong>
          ${n.body ? `<p style="margin:4px 0 0;color:var(--dark-rose-muted);font-size:0.84rem;">${escapeHtml(n.body)}</p>` : ''}
          <span style="display:block;margin-top:4px;font-size:0.75rem;color:var(--dark-rose-muted);">${new Date(n.created_at).toLocaleString()}</span>
        </div>
      `).join('')}
    `;

    const markBtn = document.getElementById('portal-mark-notifs-read');
    if (markBtn && currentPortalBundle?.student) {
      markBtn.addEventListener('click', async () => {
        await window.EkTaraSupabase.markAllNotificationsRead(currentPortalBundle.student.id);
        const fresh = await window.EkTaraSupabase.getNotifications(currentPortalBundle.student.id);
        currentPortalBundle.notifications = fresh;
        renderNotificationsPane(fresh);
      });
    }
  }

  async function loadDiscoverPane() {
    const pane = document.getElementById('portal-tab-discover');
    if (!pane) return;
    if (!(await isSupabaseReady()) || !currentPortalBundle?.user || !currentPortalBundle?.student) {
      pane.innerHTML = `
        <div class="privacy-callout">
          Sign in with your Supabase email &amp; password (or magic link) to discover fellow NIT Agartala introductions and send likes.
        </div>
      `;
      return;
    }

    if (currentPortalBundle.student.status !== 'active') {
      pane.innerHTML = `
        <div class="privacy-callout">
          Your profile is currently paused ("${escapeHtml(currentPortalBundle.student.status)}"). Resume your profile in <strong>Withdraw / Delete Data</strong> to discover and connect.
        </div>
      `;
      return;
    }

    pane.innerHTML = '<p style="color:var(--dark-rose-muted);font-size:0.9rem;">Loading consented student introductions...</p>';
    try {
      const cards = await window.EkTaraSupabase.getDiscoveryCards(currentPortalBundle.student.id);
      if (!cards || cards.length === 0) {
        pane.innerHTML = `
          <div class="privacy-callout">
            You've seen all currently available consented profiles! Check back soon as more NIT Agartala students join.
          </div>
        `;
        return;
      }

      pane.innerHTML = cards.map((card) => {
        const dates = Array.isArray(card.available_dates) ? card.available_dates : [];
        return `
          <div class="discover-card" data-discover-id="${card.student_id}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <h4 style="margin:0;">${escapeHtml(card.display_name || 'Fellow NITA Student')}</h4>
              ${card.connection_type ? `<span class="wizard-pill">${escapeHtml(card.connection_type)}</span>` : ''}
            </div>
            ${card.short_intro ? `<p style="margin:6px 0;font-weight:600;font-size:0.9rem;">${escapeHtml(card.short_intro)}</p>` : ''}
            ${card.about_me_letter ? `<p style="margin:6px 0;white-space:pre-line;font-size:0.88rem;color:var(--dark-rose-muted);">${escapeHtml(card.about_me_letter)}</p>` : ''}
            ${card.hobbies ? `<p style="margin:4px 0;font-size:0.85rem;"><strong>Hobbies:</strong> ${escapeHtml(card.hobbies)}</p>` : ''}
            ${card.conversation_starters ? `<p style="margin:4px 0;font-size:0.85rem;"><strong>Conversation Starters:</strong> ${escapeHtml(card.conversation_starters)}</p>` : ''}
            ${dates.length ? `<p style="margin:6px 0 0;font-size:0.8rem;color:var(--rose-deep);">Free dates: ${dates.slice(0, 6).map(escapeHtml).join(', ')}${dates.length > 6 ? '…' : ''}</p>` : ''}
            <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
              <button type="button" class="btn-editorial" data-like-btn="${card.student_id}" data-like-status="liked" style="padding:8px 16px;font-size:0.84rem;">Interested ❤️ </button>
              <button type="button" class="btn-secondary-clean" data-like-btn="${card.student_id}" data-like-status="passed" style="padding:8px 14px;font-size:0.84rem;">Pass</button>
            </div>
          </div>
        `;
      }).join('');

      pane.querySelectorAll('[data-like-btn]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const targetId = Number(btn.dataset.likeBtn);
          const status = btn.dataset.likeStatus;
          btn.disabled = true;
          try {
            const res = await window.EkTaraSupabase.sendLike(currentPortalBundle.student.id, targetId, status);
            const cardEl = pane.querySelector(`[data-discover-id="${targetId}"]`);
            if (cardEl) cardEl.remove();
            if (res.matched) {
              showPortalNotice("It's a mutual EK TARA match! Check Matches & Chat to say hello.");
              await refreshPortal();
            } else if (status === 'liked') {
              showPortalNotice('Interest sent privately! Your name is only shared if they feel the same.');
            }
            if (!pane.querySelector('.discover-card')) {
              await loadDiscoverPane();
            }
          } catch (err) {
            showPortalError(err.message || 'Could not save choice.');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      pane.innerHTML = `<div class="form-error-banner visible">${escapeHtml(err.message || 'Could not load profiles.')}</div>`;
    }
  }

  async function renderChatThread(conn) {
    const mount = document.getElementById(`chat-thread-${conn.id}`);
    if (!mount || !(await isSupabaseReady()) || !currentPortalBundle?.student) return;
    const myId = currentPortalBundle.student.id;
    const messages = await window.EkTaraSupabase.getMessages(conn.id);
    await window.EkTaraSupabase.markMessagesRead(conn.id, myId);

    const listEl = mount.querySelector('.chat-messages');
    if (!listEl) return;
    if (!messages.length) {
      listEl.innerHTML = '<div style="font-size:0.82rem;color:var(--dark-rose-muted);text-align:center;padding:12px;">Mutual match! Send the first message below ✨</div>';
    } else {
      listEl.innerHTML = messages.map((m) => `
        <div class="chat-bubble ${m.sender_student_id === myId ? 'mine' : 'theirs'}">
          <div>${escapeHtml(m.body)}</div>
          <span class="chat-meta">${new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      `).join('');
      listEl.scrollTop = listEl.scrollHeight;
    }
  }

  async function renderPortalData(data) {
    currentPortalBundle = data;
    const { student, connections, notifications } = data;
    document.getElementById('portal-login-view').style.display = 'none';
    document.getElementById('portal-authed-view').style.display = 'block';
    document.getElementById('portal-student-name').textContent = `${student.fullName} (${student.email})`;
    document.getElementById('portal-student-status').textContent = student.status;

    renderAvatarPreviews(student.profilePicturePath);
    renderNotificationsPane(notifications || []);

    if (!portalCalendar) {
      portalCalendar = new window.EkTaraCalendar(document.getElementById('portal-calendar-mount'), {
        initialDates: student.availableDates
      });
    } else {
      portalCalendar.setSelectedDates(student.availableDates);
    }

    document.getElementById('p-displayName').value = student.displayName || '';
    document.getElementById('p-igPublic').value = student.instagramPublic || '';
    document.getElementById('p-shortIntro').value = student.shortIntro || '';
    document.getElementById('p-aboutMe').value = student.aboutMeLetter || '';
    document.getElementById('p-hobbies').value = student.hobbies || '';
    document.getElementById('p-starters').value = student.conversationStarters || '';
    document.getElementById('p-connectionType').value = student.connectionType || '';
    document.getElementById('p-consentShare').checked = student.sharingPreferences.consentShareIntro;
    document.getElementById('p-shareDisplay').checked = student.sharingPreferences.shareDisplayName;
    document.getElementById('p-shareAbout').checked = student.sharingPreferences.shareAboutMe;
    document.getElementById('p-shareShort').checked = student.sharingPreferences.shareShortIntro;
    document.getElementById('p-shareHobbies').checked = student.sharingPreferences.shareHobbies;
    document.getElementById('p-shareStarters').checked = student.sharingPreferences.shareStarters;
    document.getElementById('p-shareIg').checked = student.sharingPreferences.shareInstagram;
    const shareAvatarVal = Boolean(student.sharingPreferences.shareProfilePicture);
    const shareAvatarEl = document.getElementById('p-shareAvatar');
    const shareAvatarQuick = document.getElementById('p-shareAvatar-quick');
    if (shareAvatarEl) shareAvatarEl.checked = shareAvatarVal;
    if (shareAvatarQuick) shareAvatarQuick.checked = shareAvatarVal;

    // Bind Realtime once per signed-in student
    if (data.user && realtimeBoundStudentId !== student.id && (await isSupabaseReady())) {
      realtimeBoundStudentId = student.id;
      window.EkTaraSupabase.subscribeRealtime(student.id, {
        onNotification: async () => {
          const freshNotifs = await window.EkTaraSupabase.getNotifications(student.id);
          if (currentPortalBundle) currentPortalBundle.notifications = freshNotifs;
          renderNotificationsPane(freshNotifs);
        },
        onConnection: async () => {
          await refreshPortal();
        },
        onMessage: async (msg) => {
          if (activeChatConnId && msg.connection_id === activeChatConnId) {
            const targetConn = (currentPortalBundle?.connections || []).find((c) => c.id === activeChatConnId);
            if (targetConn) await renderChatThread(targetConn);
          }
        }
      });
    }

    const connPane = document.getElementById('portal-tab-connections');
    const canUseChat = Boolean(data.user) && (await isSupabaseReady());
    if (!connections || connections.length === 0) {
      connPane.innerHTML = `
        <div class="privacy-callout">
          No mutual matches or connection proposals yet. Explore <strong>Discover &amp; Likes</strong> or wait for our student coordinators to propose a compatible match based on your availability.
        </div>
      `;
    } else {
      connPane.innerHTML = connections.map((c) => {
        const intro = c.partnerIntro || {};
        const introDetails = intro.hasConsentedIntro
          ? `
            ${intro.shortIntro ? `<p style="margin:6px 0;"><strong>Intro:</strong> ${escapeHtml(intro.shortIntro)}</p>` : ''}
            ${intro.aboutMeLetter ? `<p style="margin:6px 0;white-space:pre-line;"><strong>Note:</strong> ${escapeHtml(intro.aboutMeLetter)}</p>` : ''}
            ${intro.hobbies ? `<p style="margin:6px 0;"><strong>Hobbies:</strong> ${escapeHtml(intro.hobbies)}</p>` : ''}
            ${intro.conversationStarters ? `<p style="margin:6px 0;"><strong>Starters:</strong> ${escapeHtml(intro.conversationStarters)}</p>` : ''}
            ${intro.connectionType ? `<p style="margin:6px 0;"><strong>Looking for:</strong> ${escapeHtml(intro.connectionType)}</p>` : ''}
            ${intro.instagramPublic ? `<p style="margin:6px 0;"><strong>Shared Instagram (Mutual Match):</strong> ${escapeHtml(intro.instagramPublic)}</p>` : ''}
          `
          : `<p style="margin:6px 0;color:var(--dark-rose-muted);">${escapeHtml(intro.message || 'Private introduction.')}</p>`;

        const responseButtons = c.myResponse === 'pending' && c.status !== 'declined' && c.status !== 'cancelled'
          ? `
            <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
              <button type="button" class="btn-editorial" data-conn-respond="${c.id}" data-decision="accepted" style="padding:9px 16px;font-size:0.86rem;">I'm Interested ❤️ </button>
              <button type="button" class="btn-secondary-clean" data-conn-respond="${c.id}" data-decision="declined" style="padding:9px 16px;font-size:0.86rem;">No Thanks</button>
            </div>
          `
          : `<p style="margin:8px 0 0;font-size:0.85rem;"><strong>Your Response:</strong> ${escapeHtml(c.myResponse)} &bull; <strong>Match Status:</strong> ${escapeHtml(c.status.replace(/_/g, ' '))}</p>`;

        const dateBlock = c.proposedDate
          ? `
            <div class="privacy-callout" style="margin-top:10px;">
              <strong>Proposed Date Arrangement:</strong> ${escapeHtml(c.proposedDate)} at ${escapeHtml(c.proposedTime)} &mdash; ${escapeHtml(c.proposedSpot)}<br/>
              ${!c.myDateConfirmed && c.status === 'date_proposed'
                ? `<button type="button" class="btn-editorial" data-confirm-date="${c.id}" style="margin-top:8px;padding:8px 16px;font-size:0.84rem;">Confirm This Date Arrangement ✓</button>`
                : `<span>${c.myDateConfirmed ? 'You confirmed ✓' : ''} ${c.partnerDateConfirmed ? '&bull; Partner confirmed ✓' : '&bull; Waiting for partner confirmation'}</span>`}
            </div>
          `
          : '';

        const chatSection = (canUseChat && c.bothAccepted && c.status !== 'cancelled' && c.status !== 'declined')
          ? `
            <div style="margin-top:10px;">
              <button type="button" class="btn-secondary-clean" data-toggle-chat="${c.id}" style="padding:7px 14px;font-size:0.82rem;">
                ${activeChatConnId === c.id ? 'Hide Private Chat' : 'Open Private Chat 💬'}
              </button>
              <div class="chat-panel" id="chat-thread-${c.id}" style="display:${activeChatConnId === c.id ? 'block' : 'none'};margin-top:10px;">
                <div class="chat-messages"></div>
                <form class="chat-input-row" data-chat-form="${c.id}" data-partner-id="${c.partnerStudentId || ''}">
                  <input class="input-control" type="text" maxlength="1500" placeholder="Write a kind message..." required />
                  <button type="submit" class="btn-editorial" style="padding:8px 16px;font-size:0.82rem;">Send</button>
                </form>
              </div>
            </div>
          `
          : '';

        return `
          <div class="connection-invite-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:10px;">
                ${intro.profilePictureUrl ? `<img src="${intro.profilePictureUrl}" alt="Match photo" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:1.5px solid var(--rose);" />` : ''}
                <h4 style="margin:0;">Potential Connection: ${escapeHtml(intro.displayName || 'Fellow NITA Student')}</h4>
              </div>
              <span class="wizard-pill">${escapeHtml(c.status.replace(/_/g, ' '))}</span>
            </div>
            ${c.mutualDates.length ? `<div style="font-size:0.83rem;color:var(--rose-deep);margin-top:4px;">Mutual Free Dates: ${c.mutualDates.map(escapeHtml).join(', ')}</div>` : ''}
            ${introDetails}
            ${responseButtons}
            ${dateBlock}
            ${chatSection}
          </div>
        `;
      }).join('');

      connPane.querySelectorAll('[data-conn-respond]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const decision = btn.dataset.decision;
          const connId = Number(btn.dataset.connRespond);
          if (currentPortalBundle?.user && (await isSupabaseReady())) {
            await window.EkTaraSupabase.respondToConnection(connId, currentPortalBundle.student.id, decision);
            await refreshPortal();
            showPortalNotice('Your response has been saved.');
            return;
          }
          const res = await fetch(`/api/student/connections/${connId}/respond`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision })
          });
          if (res.ok) {
            await refreshPortal();
            showPortalNotice('Your response has been saved.');
          }
        });
      });

      connPane.querySelectorAll('[data-confirm-date]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const connId = Number(btn.dataset.confirmDate);
          if (currentPortalBundle?.user && (await isSupabaseReady())) {
            await window.EkTaraSupabase.confirmConnectionDate(connId, currentPortalBundle.student.id);
            await refreshPortal();
            showPortalNotice('Date arrangement confirmed!');
            return;
          }
          const res = await fetch(`/api/student/connections/${connId}/confirm-date`, { method: 'POST' });
          if (res.ok) {
            await refreshPortal();
            showPortalNotice('Date arrangement confirmed!');
          }
        });
      });

      connPane.querySelectorAll('[data-toggle-chat]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const connId = Number(btn.dataset.toggleChat);
          activeChatConnId = activeChatConnId === connId ? null : connId;
          const panel = document.getElementById(`chat-thread-${connId}`);
          if (panel) {
            panel.style.display = activeChatConnId === connId ? 'block' : 'none';
            btn.textContent = activeChatConnId === connId ? 'Hide Private Chat' : 'Open Private Chat 💬';
            if (activeChatConnId === connId) {
              const target = connections.find((item) => item.id === connId);
              if (target) await renderChatThread(target);
            }
          }
        });
      });

      connPane.querySelectorAll('[data-chat-form]').forEach((form) => {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const connId = Number(form.dataset.chatForm);
          const partnerId = Number(form.dataset.partnerId);
          const input = form.querySelector('input');
          const text = input.value.trim();
          if (!text || !partnerId) return;
          try {
            await window.EkTaraSupabase.sendMessage(connId, currentPortalBundle.student.id, partnerId, text);
            input.value = '';
            const target = connections.find((item) => item.id === connId);
            if (target) await renderChatThread(target);
          } catch (err) {
            showPortalError(err.message || 'Could not send message.');
          }
        });
      });

      if (activeChatConnId) {
        const openConn = connections.find((c) => c.id === activeChatConnId);
        if (openConn) await renderChatThread(openConn);
      }
    }
  }

  async function refreshPortal() {
    if (await isSupabaseReady()) {
      try {
        const bundle = await window.EkTaraSupabase.getCurrentStudentBundle();
        if (bundle && bundle.student) {
          await renderPortalData(bundle);
          return true;
        }
      } catch (err) {
        console.warn('Supabase portal session check:', err.message);
      }
    }

    const res = await fetch('/api/student/me');
    if (res.ok) {
      const data = await res.json();
      await renderPortalData(data);
      return true;
    }
    return false;
  }

  async function openPortalModal() {
    showPortalError('');
    showPortalNotice('');
    const authed = await refreshPortal();
    if (!authed) {
      document.getElementById('portal-login-view').style.display = 'block';
      document.getElementById('portal-authed-view').style.display = 'none';
    }
    openModal('portal-modal');
  }

  ['open-portal-nav', 'open-portal-mobile', 'open-portal-footer'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', openPortalModal);
  });
  document.getElementById('close-portal-modal').addEventListener('click', () => closeModal('portal-modal'));

  const toggleAuthBtn = document.getElementById('portal-toggle-auth-mode');
  if (toggleAuthBtn) {
    toggleAuthBtn.addEventListener('click', () => {
      portalAuthMode = portalAuthMode === 'password' ? 'code' : 'password';
      document.getElementById('portal-password-group').style.display = portalAuthMode === 'password' ? 'flex' : 'none';
      document.getElementById('portal-code-group').style.display = portalAuthMode === 'code' ? 'flex' : 'none';
      document.getElementById('portal-magic-btn').style.display = portalAuthMode === 'password' ? 'inline-flex' : 'none';
      toggleAuthBtn.textContent = portalAuthMode === 'password' ? 'Use Private Access Code instead' : 'Use Email & Password instead';
    });
  }

  document.querySelectorAll('[data-portal-tab]').forEach((tab) => {
    tab.addEventListener('click', async () => {
      document.querySelectorAll('[data-portal-tab]').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.portalTab;
      document.querySelectorAll('.portal-pane').forEach((pane) => {
        pane.style.display = pane.id === `portal-tab-${target}` ? 'block' : 'none';
      });
      if (target === 'discover') {
        await loadDiscoverPane();
      }
    });
  });

  document.getElementById('portal-login-btn').addEventListener('click', async () => {
    showPortalError('');
    showPortalNotice('');
    const email = document.getElementById('portal-email').value.trim();
    if (!email) {
      showPortalError('Please enter your registered email address.');
      return;
    }

    if (portalAuthMode === 'password' && (await isSupabaseReady())) {
      const password = document.getElementById('portal-password').value;
      if (!password) {
        showPortalError('Please enter your password or click "Send Magic Login Link".');
        return;
      }
      try {
        await window.EkTaraSupabase.signInWithPassword(email, password);
        const ok = await refreshPortal();
        if (!ok) {
          showPortalError('Signed in, but no student registration profile was found for this email yet.');
        }
        return;
      } catch (err) {
        showPortalError(err.message || 'Invalid email or password.');
        return;
      }
    }

    const accessCode = document.getElementById('portal-code').value.trim();
    const res = await fetch('/api/student/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, accessCode })
    });
    const data = await res.json();
    if (!res.ok) {
      showPortalError(data.error || 'Could not sign in.');
      return;
    }
    await renderPortalData(data);
  });

  const magicBtn = document.getElementById('portal-magic-btn');
  if (magicBtn) {
    magicBtn.addEventListener('click', async () => {
      showPortalError('');
      showPortalNotice('');
      const email = document.getElementById('portal-email').value.trim();
      if (!email) {
        showPortalError('Enter your registered email first to receive a magic link.');
        return;
      }
      try {
        await window.EkTaraSupabase.sendMagicLink(email);
        showPortalNotice(`Magic login link sent to ${email}! Open the link in your inbox to sign in.`);
      } catch (err) {
        showPortalError(err.message || 'Could not send magic login link.');
      }
    });
  }

  document.getElementById('portal-logout-btn').addEventListener('click', async () => {
    if (await isSupabaseReady()) {
      await window.EkTaraSupabase.signOut();
    }
    await fetch('/api/student/logout', { method: 'POST' });
    currentPortalBundle = null;
    realtimeBoundStudentId = null;
    activeChatConnId = null;
    document.getElementById('portal-login-view').style.display = 'block';
    document.getElementById('portal-authed-view').style.display = 'none';
  });

  const uploadAvatarBtn = document.getElementById('portal-upload-avatar-btn');
  if (uploadAvatarBtn) {
    uploadAvatarBtn.addEventListener('click', async () => {
      showPortalError('');
      const file = document.getElementById('portal-avatar-file')?.files?.[0];
      if (!file) {
        showPortalError('Please choose an image file (PNG, JPG, or WebP) first.');
        return;
      }
      if (!currentPortalBundle?.user || !currentPortalBundle?.student) {
        showPortalError('Sign in with your Supabase email & password to upload a private profile picture.');
        return;
      }
      uploadAvatarBtn.disabled = true;
      try {
        const res = await window.EkTaraSupabase.uploadProfilePicture(file, currentPortalBundle.student.id);
        currentPortalBundle.student.profilePicturePath = res.filePath;
        await renderAvatarPreviews(res.filePath);
        showPortalNotice('Profile picture uploaded securely to private storage!');
      } catch (err) {
        showPortalError(err.message || 'Could not upload profile picture.');
      } finally {
        uploadAvatarBtn.disabled = false;
      }
    });
  }

  const quickShareAvatar = document.getElementById('p-shareAvatar-quick');
  const fullShareAvatar = document.getElementById('p-shareAvatar');
  if (quickShareAvatar && fullShareAvatar) {
    quickShareAvatar.addEventListener('change', async () => {
      fullShareAvatar.checked = quickShareAvatar.checked;
      if (currentPortalBundle?.user && currentPortalBundle?.student) {
        await window.EkTaraSupabase.updateIntroduction(currentPortalBundle.student.id, {
          ...currentPortalBundle.student,
          ...currentPortalBundle.student.sharingPreferences,
          shareProfilePicture: quickShareAvatar.checked
        });
        showPortalNotice('Profile picture sharing preference updated!');
      }
    });
  }

  document.getElementById('portal-save-dates-btn').addEventListener('click', async () => {
    if (!portalCalendar) return;
    const dates = portalCalendar.getSelectedDates();
    if (currentPortalBundle?.user && (await isSupabaseReady())) {
      try {
        await window.EkTaraSupabase.updateAvailability(currentPortalBundle.student.id, dates);
        currentPortalBundle.student.availableDates = dates;
        showPortalNotice('Your available dates have been updated!');
      } catch (err) {
        showPortalError(err.message || 'Could not update dates.');
      }
      return;
    }
    const res = await fetch('/api/student/availability', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ availableDates: dates })
    });
    if (res.ok) showPortalNotice('Your available dates have been updated!');
  });

  document.getElementById('portal-save-intro-btn').addEventListener('click', async () => {
    const payload = {
      displayName: document.getElementById('p-displayName').value.trim(),
      instagramPublic: document.getElementById('p-igPublic').value.trim(),
      shortIntro: document.getElementById('p-shortIntro').value.trim(),
      aboutMeLetter: document.getElementById('p-aboutMe').value.trim(),
      hobbies: document.getElementById('p-hobbies').value.trim(),
      conversationStarters: document.getElementById('p-starters').value.trim(),
      connectionType: document.getElementById('p-connectionType').value,
      consentShareIntro: document.getElementById('p-consentShare').checked,
      shareDisplayName: document.getElementById('p-shareDisplay').checked,
      shareAboutMe: document.getElementById('p-shareAbout').checked,
      shareShortIntro: document.getElementById('p-shareShort').checked,
      shareHobbies: document.getElementById('p-shareHobbies').checked,
      shareStarters: document.getElementById('p-shareStarters').checked,
      shareConnectionType: true,
      shareInstagram: document.getElementById('p-shareIg').checked,
      shareProfilePicture: Boolean(document.getElementById('p-shareAvatar')?.checked)
    };
    if (currentPortalBundle?.user && (await isSupabaseReady())) {
      try {
        const updated = await window.EkTaraSupabase.updateIntroduction(currentPortalBundle.student.id, payload);
        currentPortalBundle.student = updated;
        if (quickShareAvatar) quickShareAvatar.checked = payload.shareProfilePicture;
        showPortalNotice('Introduction and privacy preferences updated!');
      } catch (err) {
        showPortalError(err.message || 'Could not save introduction.');
      }
      return;
    }
    const res = await fetch('/api/student/introduction', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) showPortalNotice('Introduction and privacy preferences updated!');
  });

  document.getElementById('portal-withdraw-btn').addEventListener('click', async () => {
    if (currentPortalBundle?.user && (await isSupabaseReady())) {
      const nextStatus = await window.EkTaraSupabase.toggleWithdraw(currentPortalBundle.student.id, currentPortalBundle.student.status);
      currentPortalBundle.student.status = nextStatus;
      document.getElementById('portal-student-status').textContent = nextStatus;
      showPortalNotice(`Your profile status is now "${nextStatus}".`);
      return;
    }
    const res = await fetch('/api/student/withdraw', { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      document.getElementById('portal-student-status').textContent = data.status;
      showPortalNotice(`Your profile status is now "${data.status}".`);
    }
  });

  document.getElementById('portal-delete-btn').addEventListener('click', async () => {
    if (!window.confirm('Are you sure you want to permanently delete your EK TARA registration and all personal data? This cannot be undone.')) {
      return;
    }
    if (currentPortalBundle?.user && (await isSupabaseReady())) {
      try {
        await window.EkTaraSupabase.deleteMyStudentAccount(currentPortalBundle.student.id, currentPortalBundle.user.id);
        currentPortalBundle = null;
        realtimeBoundStudentId = null;
        document.getElementById('portal-login-view').style.display = 'block';
        document.getElementById('portal-authed-view').style.display = 'none';
        showPortalNotice('Your registration and all stored data have been permanently deleted.');
      } catch (err) {
        showPortalError(err.message || 'Could not delete account.');
      }
      return;
    }
    const res = await fetch('/api/student/account', { method: 'DELETE' });
    if (res.ok) {
      document.getElementById('portal-login-view').style.display = 'block';
      document.getElementById('portal-authed-view').style.display = 'none';
      showPortalNotice('Your registration and all stored data have been permanently deleted.');
    }
  });

  // Auto-restore Supabase session if present (e.g. after magic link / email confirmation redirect)
  (async () => {
    if (await isSupabaseReady()) {
      const bundle = await window.EkTaraSupabase.getCurrentStudentBundle();
      if (bundle && bundle.student) {
        await renderPortalData(bundle);
      }
    }
  })();

  // --- Story Submission Modal ---
  document.getElementById('open-story-modal').addEventListener('click', () => {
    document.getElementById('story-error').classList.remove('visible');
    document.getElementById('story-success').style.display = 'none';
    openModal('story-modal');
  });
  document.getElementById('close-story-modal').addEventListener('click', () => closeModal('story-modal'));

  document.getElementById('story-anon').addEventListener('change', (e) => {
    document.getElementById('story-name-group').style.display = e.target.checked ? 'none' : 'flex';
  });

  document.getElementById('story-submit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('story-error');
    const okEl = document.getElementById('story-success');
    errEl.classList.remove('visible');
    okEl.style.display = 'none';

    const isAnonymous = document.getElementById('story-anon').checked;
    const authorName = document.getElementById('story-author').value.trim();
    const storyText = document.getElementById('story-text').value.trim();
    const permissionGranted = document.getElementById('story-permission').checked;
    const photoFile = document.getElementById('story-photo').files[0];

    if (await isSupabaseReady()) {
      try {
        await window.EkTaraSupabase.submitStory({ isAnonymous, authorName, storyText, permissionGranted, photoFile });
        okEl.textContent = 'Thank you for sharing your story! Our student team will review it with your explicit permission before publishing.';
        okEl.style.display = 'block';
        e.target.reset();
        document.getElementById('story-name-group').style.display = 'flex';
      } catch (err) {
        errEl.textContent = err.message || 'Could not submit story.';
        errEl.classList.add('visible');
      }
      return;
    }

    const fd = new FormData();
    fd.append('isAnonymous', isAnonymous ? 'true' : 'false');
    fd.append('authorName', authorName);
    fd.append('storyText', storyText);
    fd.append('permissionGranted', permissionGranted ? 'true' : 'false');
    if (photoFile) fd.append('photo', photoFile);

    const res = await fetch('/api/stories', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) {
      errEl.textContent = data.error || 'Could not submit story.';
      errEl.classList.add('visible');
      return;
    }
    okEl.textContent = data.message;
    okEl.style.display = 'block';
    e.target.reset();
    document.getElementById('story-name-group').style.display = 'flex';
  });

  // --- Utility Modals (About, Privacy, Terms, Contact, Feedback, Delete Data) ---
  function openUtilityHtml(html) {
    document.getElementById('utility-content').innerHTML = html;
    openModal('utility-modal');
  }
  document.getElementById('close-utility-modal').addEventListener('click', () => closeModal('utility-modal'));

  const INFO_PAGES = {
    about: `
      <h2 class="form-section-title" id="utility-title">About EK TARA ✦</h2>
      <p class="form-section-sub">Made by NIT Agartala students, for NIT Agartala students.</p>
      <p><strong>EK TARA (एक तारा)</strong> means <em>one special star</em> — a person who makes your world a little brighter. Built as a thoughtful, privacy-first campus connection platform, EK TARA helps NIT Agartala students express who they truly are and arrange mutually agreed campus dates without awkwardness or public exposure.</p>
      <div class="privacy-callout">EK TARA is an independent student-led initiative and is not officially affiliated with or endorsed by NIT Agartala.</div>
    `,
    privacy: `
      <h2 class="form-section-title" id="utility-title">Privacy Policy 🔒</h2>
      <ul style="padding-left:18px;font-size:0.93rem;color:var(--dark-rose-muted);">
        <li><strong>Private Details Stay Private:</strong> Your full name, email address, phone number, height, weight, and private contact links are never publicly displayed or automatically shown to other students.</li>
        <li><strong>Consented Introductions Only:</strong> Partner-facing notes and optional details are shared only if you explicitly approve them and both students agree to connect.</li>
        <li><strong>No Automatic Date Bookings:</strong> Dates are arranged only after mutual agreement from both students.</li>
        <li><strong>Full Control &amp; Deletion:</strong> You can pause, withdraw, or permanently delete your data anytime inside <strong>My Profile</strong> or via "Delete My Data".</li>
      </ul>
    `,
    terms: `
      <h2 class="form-section-title" id="utility-title">Terms and Conditions</h2>
      <ul style="padding-left:18px;font-size:0.93rem;color:var(--dark-rose-muted);">
        <li>You must be at least <strong>18 years old</strong> and part of the NIT Agartala student community to register.</li>
        <li>Respectful, honest, and kind conduct is mandatory in all introductions and campus meetups.</li>
        <li>EK TARA does not guarantee a match or date; all introductions and meetups happen strictly by mutual consent.</li>
        <li>Independent student-led initiative — not an official NIT Agartala institute service.</li>
      </ul>
    `
  };

  document.querySelectorAll('[data-info-modal]').forEach((btn) => {
    btn.addEventListener('click', () => openUtilityHtml(INFO_PAGES[btn.dataset.infoModal] || ''));
  });

  function openFeedbackModal(defaultKind = 'feedback') {
    openUtilityHtml(`
      <h2 class="form-section-title" id="utility-title">Contact, Feedback &amp; Safety Report 💌</h2>
      <p class="form-section-sub">Reach out to the EK TARA student team or submit a confidential safety concern.</p>
      <div class="form-error-banner" id="fb-err"></div>
      <div class="form-success-banner" id="fb-ok" style="display:none;"></div>
      <form id="fb-form">
        <div class="form-group">
          <label class="form-label" for="fb-kind">Category</label>
          <select class="select-control" id="fb-kind">
            <option value="feedback" ${defaultKind === 'feedback' ? 'selected' : ''}>General Feedback</option>
            <option value="contact" ${defaultKind === 'contact' ? 'selected' : ''}>Contact Us</option>
            <option value="safety_report" ${defaultKind === 'safety_report' ? 'selected' : ''}>Safety Concern / Report</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="fb-email">Your Email (Optional)</label>
          <input class="input-control" id="fb-email" type="email" placeholder="you@example.com" />
        </div>
        <div class="form-group">
          <label class="form-label" for="fb-subject">Subject</label>
          <input class="input-control" id="fb-subject" type="text" required placeholder="Brief subject" />
        </div>
        <div class="form-group">
          <label class="form-label" for="fb-message">Message</label>
          <textarea class="textarea-control" id="fb-message" rows="4" required placeholder="How can we help?"></textarea>
        </div>
        <button type="submit" class="btn-editorial">Send Message</button>
      </form>
    `);

    document.getElementById('fb-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('fb-err');
      const okEl = document.getElementById('fb-ok');
      errEl.classList.remove('visible');
      okEl.style.display = 'none';
      const fbPayload = {
        kind: document.getElementById('fb-kind').value,
        email: document.getElementById('fb-email').value.trim(),
        subject: document.getElementById('fb-subject').value.trim(),
        message: document.getElementById('fb-message').value.trim()
      };
      if (await isSupabaseReady()) {
        try {
          await window.EkTaraSupabase.submitFeedback(fbPayload);
          okEl.textContent = 'Thank you. Your message has been received safely by our student team.';
          okEl.style.display = 'block';
          e.target.reset();
        } catch (err) {
          errEl.textContent = err.message || 'Could not send message.';
          errEl.classList.add('visible');
        }
        return;
      }
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fbPayload)
      });
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error || 'Could not send message.';
        errEl.classList.add('visible');
        return;
      }
      okEl.textContent = data.message;
      okEl.style.display = 'block';
      e.target.reset();
    });
  }

  document.getElementById('open-feedback-modal').addEventListener('click', () => openFeedbackModal('feedback'));
  document.getElementById('open-contact-footer').addEventListener('click', () => openFeedbackModal('contact'));

  document.getElementById('open-delete-footer').addEventListener('click', () => {
    openUtilityHtml(`
      <h2 class="form-section-title" id="utility-title">Delete My Data 🗑️</h2>
      <p class="form-section-sub">You have complete control over your information.</p>
      <p style="font-size:0.92rem;color:var(--dark-rose-muted);">
        You can delete your account immediately inside <strong>My Profile</strong>, or submit a data deletion request below and our team will purge your record.
      </p>
      <div class="form-error-banner" id="del-err"></div>
      <div class="form-success-banner" id="del-ok" style="display:none;"></div>
      <form id="del-form">
        <div class="form-group">
          <label class="form-label" for="del-email">Registered Email Address</label>
          <input class="input-control" id="del-email" type="email" required placeholder="you@example.com" />
        </div>
        <div class="form-group">
          <label class="form-label" for="del-reason">Reason (Optional)</label>
          <textarea class="textarea-control" id="del-reason" rows="3" placeholder="Optional note"></textarea>
        </div>
        <button type="submit" class="btn-editorial">Submit Deletion Request</button>
      </form>
    `);

    document.getElementById('del-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('del-err');
      const okEl = document.getElementById('del-ok');
      errEl.classList.remove('visible');
      okEl.style.display = 'none';
      const delPayload = {
        email: document.getElementById('del-email').value.trim(),
        reason: document.getElementById('del-reason').value.trim()
      };
      if (await isSupabaseReady()) {
        try {
          await window.EkTaraSupabase.submitDeletionRequest(delPayload);
          okEl.textContent = 'Your data deletion request has been logged and will be processed promptly.';
          okEl.style.display = 'block';
          e.target.reset();
        } catch (err) {
          errEl.textContent = err.message || 'Could not submit request.';
          errEl.classList.add('visible');
        }
        return;
      }
      const res = await fetch('/api/deletion-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(delPayload)
      });
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error || 'Could not submit request.';
        errEl.classList.add('visible');
        return;
      }
      okEl.textContent = data.message;
      okEl.style.display = 'block';
      e.target.reset();
    });
  });

  // Close modals on backdrop click
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
})();
