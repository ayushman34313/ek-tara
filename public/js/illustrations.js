/**
 * Custom Romantic & Modern Startup SVG Illustrations for EK TARA
 * - Hero: Signature 3-card tilted layered showcase stack inspired by the reference design,
 *   rendered in Blush Pink, Pastel Pink, Rose Pink, White & Light Lavender.
 * - Steps & Campus Date Ideas: Clean, warm, dreamy vector art.
 */

window.EkTaraIllustrations = {
  getLeftStudentArt() {
    return `
      <svg viewBox="0 0 280 280" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="leftFadeMask" x1="0" y1="0" x2="0" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="white" stop-opacity="1"/>
            <stop offset="76%" stop-color="white" stop-opacity="1"/>
            <stop offset="100%" stop-color="white" stop-opacity="0"/>
          </linearGradient>
          <mask id="leftSoftEdge">
            <rect width="280" height="280" fill="url(#leftFadeMask)"/>
          </mask>
        </defs>
        <g mask="url(#leftSoftEdge)">
          <!-- Soft Sparkle & Motion Lines -->
          <path d="M54 50L40 38M46 64L28 60M68 42L64 26" stroke="#f43f8e" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M78 24L82 34L92 38L82 42L78 52L74 42L64 38L74 34L78 24Z" fill="#ec4899"/>
          <!-- Pastel Mint/Cream Hoodie Torso (Soft Editorial Shading, No Hard Bottom Stroke) -->
          <path d="M12 276C22 192 56 154 108 154C152 154 176 192 184 276H12Z" fill="#e9f7c9"/>
          <path d="M12 276C22 192 56 154 108 154C152 154 176 192 184 276" stroke="#7d4a5e" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M68 156C82 184 122 184 136 156" fill="#d7efaa" stroke="#7d4a5e" stroke-width="1.4"/>
          <path d="M60 162C54 178 64 198 86 200" stroke="#7d4a5e" stroke-width="1.5" stroke-linecap="round"/>
          <!-- Neck & Head -->
          <path d="M94 134V162C94 168 114 168 114 162V134H94Z" fill="#a8634b"/>
          <ellipse cx="108" cy="96" rx="35" ry="41" fill="#bd7359"/>
          <!-- Hair -->
          <path d="M71 89C69 56 94 40 123 44C144 47 152 63 148 82C135 67 114 65 95 73C85 77 79 85 71 89Z" fill="#3a1c2a"/>
          <path d="M71 89C67 104 71 116 79 122C81 108 85 95 89 85Z" fill="#3a1c2a"/>
          <!-- Ear & Hand Touching Hair -->
          <ellipse cx="76" cy="101" rx="6" ry="8" fill="#bd7359"/>
          <!-- Eyes, Brows, Blush, Smile -->
          <path d="M114 84C119 81 126 82 130 85" stroke="#3a1c2a" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="124" cy="94" r="3.2" fill="#3a1c2a"/>
          <ellipse cx="116" cy="105" rx="8" ry="4.5" fill="#f472b6" opacity="0.45"/>
          <path d="M118 115C124 119 131 117 135 112" stroke="#3a1c2a" stroke-width="2.4" stroke-linecap="round"/>
          <!-- Arm & Hand Holding Phone -->
          <path d="M128 220L168 176" stroke="#e9f7c9" stroke-width="28" stroke-linecap="round"/>
          <path d="M132 216L164 180" stroke="#7d4a5e" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="172" cy="172" r="11" fill="#bd7359"/>
          <rect x="168" y="130" width="18" height="39" rx="5" transform="rotate(24 168 130)" fill="#361926"/>
          <rect x="171" y="134" width="12" height="26" rx="3" transform="rotate(24 171 134)" fill="#ffe4ef"/>
          <!-- Dashed Love Arc -->
          <path d="M192 188C220 206 240 214 264 218" stroke="#ec4899" stroke-width="1.8" stroke-dasharray="5 5" stroke-linecap="round" opacity="0.65"/>
        </g>
      </svg>
    `;
  },

  getRightStudentArt() {
    return `
      <svg viewBox="0 0 280 280" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="rightFadeMask" x1="0" y1="0" x2="0" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="white" stop-opacity="1"/>
            <stop offset="76%" stop-color="white" stop-opacity="1"/>
            <stop offset="100%" stop-color="white" stop-opacity="0"/>
          </linearGradient>
          <mask id="rightSoftEdge">
            <rect width="280" height="280" fill="url(#rightFadeMask)"/>
          </mask>
        </defs>
        <g mask="url(#rightSoftEdge)">
          <!-- Floating Hearts -->
          <path d="M62 66C62 66 51 58 51 51.5C51 47.5 54 44.5 57.5 44.5C59.8 44.5 61.2 45.8 62 47.2C62.8 45.8 64.2 44.5 66.5 44.5C70 44.5 73 47.5 73 51.5C73 58 62 66 62 66Z" fill="#ec4899"/>
          <path d="M226 56C226 56 214 47 214 40C214 35.5 217.5 32.5 221.5 32.5C223.8 32.5 225.2 33.8 226 35.2C226.8 33.8 228.2 32.5 230.5 32.5C234.5 32.5 238 35.5 238 40C238 47 226 56 226 56Z" fill="#f472b6"/>
          <path d="M84 54C108 42 130 44 148 56" stroke="#f472b6" stroke-width="1.8" stroke-dasharray="5 5" stroke-linecap="round" opacity="0.65"/>
          <!-- Long Flowing Hair Back -->
          <path d="M174 56C210 58 236 88 238 150C240 186 218 204 196 198L162 178L174 56Z" fill="#411e2f"/>
          <!-- Pastel Pink Top -->
          <path d="M106 276C112 190 138 156 178 156C218 156 242 192 248 276H106Z" fill="#ffc2dc"/>
          <path d="M106 276C112 190 138 156 178 156C218 156 242 192 248 276" stroke="#854560" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M154 200C164 192 174 206 164 214M196 212C206 204 216 218 206 226" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
          <!-- Neck & Face -->
          <path d="M162 132V162C162 168 182 168 182 162V132H162Z" fill="#e5a083"/>
          <ellipse cx="166" cy="95" rx="34" ry="39" fill="#ebb094"/>
          <!-- Hair Front & Hoop Earring -->
          <path d="M130 85C134 54 159 44 186 50C202 54 211 70 207 89C192 73 165 69 130 85Z" fill="#411e2f"/>
          <circle cx="195" cy="109" r="8" stroke="#fff0f6" stroke-width="2.6" fill="none"/>
          <!-- Eye, Brow, Blush, Smile -->
          <path d="M144 85C149 82 156 83 160 86" stroke="#361926" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="150" cy="95" r="3.1" fill="#361926"/>
          <ellipse cx="158" cy="105" rx="7.5" ry="4.5" fill="#f472b6" opacity="0.45"/>
          <path d="M141 112C146 116 154 115 158 110" stroke="#361926" stroke-width="2.3" stroke-linecap="round"/>
          <!-- Arm & Hand Holding Phone -->
          <path d="M148 218L102 176" stroke="#ebb094" stroke-width="19" stroke-linecap="round"/>
          <rect x="80" y="136" width="18" height="39" rx="5" transform="rotate(-22 80 136)" fill="#361926"/>
          <rect x="84" y="140" width="12" height="26" rx="3" transform="rotate(-22 84 140)" fill="#ffe4ef"/>
        </g>
      </svg>
    `;
  },

  getCampusPanoramaArt() {
    return `
      <svg viewBox="0 0 1200 190" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="panoHill" x1="0" y1="120" x2="0" y2="190" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e5b8ff" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#d59bf6" stop-opacity="0.75"/>
          </linearGradient>
        </defs>
        <!-- Soft Distant Campus Silhouettes -->
        <path d="M0 156C160 128 320 144 480 138C680 130 880 124 1200 148V190H0V156Z" fill="#f3d5ff" opacity="0.55"/>
        <!-- Left Campus Wing -->
        <g opacity="0.88">
          <rect x="92" y="76" width="210" height="84" rx="4" fill="#fff2fa" stroke="#c892df" stroke-width="1.6"/>
          <path d="M84 76L197 56L310 76H84Z" fill="#f7c8e6" stroke="#c892df" stroke-width="1.5"/>
          <rect x="112" y="92" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="142" y="92" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="172" y="92" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="202" y="92" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="232" y="92" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="262" y="92" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="112" y="124" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="142" y="124" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="172" y="124" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="202" y="124" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="232" y="124" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="262" y="124" width="18" height="24" rx="2" fill="#e9c4f9"/>
        </g>
        <!-- Center Iconic Academic Tower & Knowledge Park -->
        <g opacity="0.92">
          <rect x="430" y="64" width="110" height="96" rx="4" fill="#fff6fc" stroke="#c184dc" stroke-width="1.6"/>
          <path d="M424 64L485 44L546 64H424Z" fill="#f3b6df" stroke="#c184dc" stroke-width="1.5"/>
          <rect x="450" y="80" width="16" height="20" rx="2" fill="#e3b6f7"/><rect x="477" y="80" width="16" height="20" rx="2" fill="#e3b6f7"/><rect x="504" y="80" width="16" height="20" rx="2" fill="#e3b6f7"/>
          <rect x="450" y="110" width="16" height="20" rx="2" fill="#e3b6f7"/><rect x="477" y="110" width="16" height="20" rx="2" fill="#e3b6f7"/><rect x="504" y="110" width="16" height="20" rx="2" fill="#e3b6f7"/>

          <rect x="540" y="86" width="220" height="74" rx="4" fill="#ffffff" stroke="#c184dc" stroke-width="1.6"/>
          <rect x="558" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/><rect x="586" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/>
          <rect x="614" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/><rect x="642" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/>
          <rect x="670" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/><rect x="698" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/>
          <rect x="726" y="102" width="18" height="22" rx="2" fill="#ebd2fa"/>
        </g>
        <!-- Right Campus Wing -->
        <g opacity="0.88">
          <rect x="850" y="68" width="230" height="92" rx="4" fill="#fff2fa" stroke="#c892df" stroke-width="1.6"/>
          <path d="M842 68L965 48L1088 68H842Z" fill="#f7c8e6" stroke="#c892df" stroke-width="1.5"/>
          <rect x="872" y="86" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="904" y="86" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="936" y="86" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="968" y="86" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="1000" y="86" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="1032" y="86" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="872" y="118" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="904" y="118" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="936" y="118" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="968" y="118" width="18" height="24" rx="2" fill="#e9c4f9"/>
          <rect x="1000" y="118" width="18" height="24" rx="2" fill="#e9c4f9"/><rect x="1032" y="118" width="18" height="24" rx="2" fill="#e9c4f9"/>
        </g>
        <!-- Campus Trees & Foliage -->
        <g fill="#bd7ee0" opacity="0.72">
          <circle cx="38" cy="146" r="24"/><circle cx="72" cy="154" r="18"/><circle cx="112" cy="158" r="14"/>
          <circle cx="344" cy="152" r="18"/><circle cx="378" cy="146" r="22"/><circle cx="408" cy="156" r="16"/>
          <circle cx="786" cy="152" r="20"/><circle cx="818" cy="144" r="24"/>
          <circle cx="1116" cy="148" r="22"/><circle cx="1156" cy="142" r="26"/><circle cx="1188" cy="154" r="18"/>
        </g>
        <!-- Foreground Soft Lavender Ground -->
        <path d="M0 162C220 148 480 166 740 156C960 148 1100 154 1200 162V190H0V162Z" fill="url(#panoHill)"/>
      </svg>
    `;
  },

  getStepArt(type) {
    const arts = {
      register: `
        <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
          <rect x="12" y="10" width="40" height="44" rx="10" fill="#ffffff" stroke="#ec4899" stroke-width="2.4"/>
          <circle cx="32" cy="24" r="7" fill="#ffd6e7" stroke="#d63f6d" stroke-width="2"/>
          <path d="M21 44C23 37 27 34 32 34C37 34 41 37 43 44" stroke="#d63f6d" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M46 14L48 18L52 20L48 22L46 26L44 22L40 20L44 18L46 14Z" fill="#a855f7"/>
        </svg>`,
      express: `
        <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
          <rect x="10" y="16" width="44" height="32" rx="9" fill="#ffffff" stroke="#ec4899" stroke-width="2.4"/>
          <path d="M12 19L32 35L52 19" stroke="#d63f6d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M32 42C32 42 25 37 25 32.5C25 30 27 28 29.3 28C30.7 28 31.6 28.8 32 29.7C32.4 28.8 33.3 28 34.7 28C37 28 39 30 39 32.5C39 37 32 42 32 42Z" fill="#ec4899"/>
        </svg>`,
      dates: `
        <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
          <rect x="11" y="14" width="42" height="38" rx="10" fill="#ffffff" stroke="#a855f7" stroke-width="2.4"/>
          <path d="M11 25H53" stroke="#a855f7" stroke-width="2.2"/>
          <path d="M22 10V18M42 10V18" stroke="#ec4899" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="24" cy="34" r="4" fill="#ffd6e7"/>
          <circle cx="34" cy="34" r="4" fill="#ec4899"/>
          <circle cx="42" cy="43" r="4" fill="#ec4899"/>
        </svg>`,
      connect: `
        <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
          <circle cx="32" cy="32" r="22" fill="#ffffff" stroke="#ec4899" stroke-width="2.2"/>
          <path d="M32 44C32 44 19 35.5 19 26.5C19 22 22.5 19 26.5 19C29 19 31 20.4 32 22.3C33 20.4 35 19 37.5 19C41.5 19 45 22 45 26.5C45 35.5 32 44 32 44Z" fill="#ec4899"/>
          <path d="M47 11L49 16L54 18L49 20L47 25L45 20L40 18L45 16L47 11Z" fill="#a855f7"/>
        </svg>`
    };
    return arts[type] || arts.register;
  },

  getDateIdeaArt(type) {
    const icons = {
      coffee: `
        <svg viewBox="0 0 180 120" width="150" height="100" fill="none">
          <circle cx="90" cy="60" r="52" fill="#FFFFFF" opacity="0.8"/>
          <path d="M54 54H116V84C116 96 105 104 92 104H78C65 104 54 96 54 84V54Z" fill="#FFC4D8" stroke="#5b2c44" stroke-width="2.2"/>
          <path d="M116 62H125C132 62 136 67 136 74C136 81 132 86 125 86H116" stroke="#5b2c44" stroke-width="2.2"/>
          <path d="M72 42C72 34 79 34 79 26M92 42C92 34 99 34 99 26" stroke="#EA5B84" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M85 71C85 71 76 65 76 60C76 57 78.5 55 81 55C83 55 84.3 56.2 85 57.5C85.7 56.2 87 55 89 55C91.5 55 94 57 94 60C94 65 85 71 85 71Z" fill="#FFFFFF"/>
        </svg>`,
      walk: `
        <svg viewBox="0 0 180 120" width="150" height="100" fill="none">
          <circle cx="90" cy="60" r="52" fill="#FFFFFF" opacity="0.8"/>
          <path d="M36 96C66 80 114 80 144 96" stroke="#5b2c44" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="62" cy="46" r="14" fill="#FFD1E3" stroke="#5b2c44" stroke-width="2"/>
          <path d="M118 88V52M118 66L106 58M118 60L130 52" stroke="#5b2c44" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="118" cy="44" r="14" fill="#E4D7FF" stroke="#5b2c44" stroke-width="2"/>
          <path d="M86 38L89 45L96 48L89 51L86 58L83 51L76 48L83 45L86 38Z" fill="#EA5B84"/>
        </svg>`,
      conversation: `
        <svg viewBox="0 0 180 120" width="150" height="100" fill="none">
          <circle cx="90" cy="60" r="52" fill="#FFFFFF" opacity="0.8"/>
          <rect x="44" y="34" width="60" height="38" rx="12" fill="#FFFFFF" stroke="#5b2c44" stroke-width="2.2"/>
          <rect x="78" y="58" width="58" height="36" rx="12" fill="#FFC4D8" stroke="#5b2c44" stroke-width="2.2"/>
          <circle cx="64" cy="53" r="3" fill="#EA5B84"/><circle cx="74" cy="53" r="3" fill="#EA5B84"/><circle cx="84" cy="53" r="3" fill="#EA5B84"/>
          <path d="M107 84C107 84 99 78 99 73C99 70 101.5 68 104 68C105.5 68 106.5 69 107 70C107.5 69 108.5 68 110 68C112.5 68 115 70 115 73C115 78 107 84 107 84Z" fill="#FFFFFF"/>
        </svg>`,
      food: `
        <svg viewBox="0 0 180 120" width="150" height="100" fill="none">
          <circle cx="90" cy="60" r="52" fill="#FFFFFF" opacity="0.8"/>
          <ellipse cx="90" cy="84" rx="44" ry="12" fill="#FFFFFF" stroke="#5b2c44" stroke-width="2.2"/>
          <path d="M58 78C58 58 72 44 90 44C108 44 122 58 122 78H58Z" fill="#FFE0EC" stroke="#5b2c44" stroke-width="2.2"/>
          <circle cx="90" cy="38" r="7" fill="#EA5B84" stroke="#5b2c44" stroke-width="1.8"/>
        </svg>`,
      sunset: `
        <svg viewBox="0 0 180 120" width="150" height="100" fill="none">
          <circle cx="90" cy="60" r="52" fill="#FFFFFF" opacity="0.8"/>
          <circle cx="90" cy="66" r="24" fill="#FFC4D8" stroke="#5b2c44" stroke-width="2.2"/>
          <path d="M40 84H140" stroke="#5b2c44" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M52 94H128" stroke="#EA5B84" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M90 24L93 32L101 35L93 38L90 46L87 38L79 35L87 32L90 24Z" fill="#EA5B84"/>
        </svg>`,
      explore: `
        <svg viewBox="0 0 180 120" width="150" height="100" fill="none">
          <circle cx="90" cy="60" r="52" fill="#FFFFFF" opacity="0.8"/>
          <path d="M90 26C74 26 62 38 62 54C62 74 90 98 90 98C90 98 118 74 118 54C118 38 106 26 90 26Z" fill="#FFC4D8" stroke="#5b2c44" stroke-width="2.2"/>
          <circle cx="90" cy="54" r="10" fill="#FFFFFF" stroke="#5b2c44" stroke-width="2"/>
        </svg>`
    };
    return icons[type] || icons.coffee;
  }
};
