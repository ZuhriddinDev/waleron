/**
 * WALERON — Rasmiy Maxfiylik siyosati, Foydalanish shartlari va Loyiha ma'lumotnomasi.
 */
export function renderPrivacyPolicyHTML() {
  return `
    <div class="screen subpage-screen anim-enter">
      <div class="subpage-container">
        <div class="subpage-header">
          <div>
            <div class="brand-kicker">WALERON · MAXFIYLIK SIYOSATI</div>
            <h1>MAXFIYLIK SIYOSATI</h1>
          </div>
          <button class="tac-btn ghost" data-action="open-settings">‹ SOZLAMALARGA QAYTISH [ESC]</button>
        </div>

        <div class="subpage-body prose-doc">
          <h3>1. Umumiy qoidalar</h3>
          <p><strong>WALERON</strong> sizning shaxsiy ma'lumotlaringiz daxlsizligini qat'iy hurmat qiladi. Ushbu o'yin to'liq lokal veb-brauzer muhitida ishlaydi va foydalanuvchidan shaxsiy ma'lumotlarni kiritishni talab qilmaydi.</p>

          <h3>2. Lokal xotira (localStorage)</h3>
          <ul>
            <li>Kampaniya bosqichlari va bajarilgan qismlar (<code>waleron_oper707_progress</code>, <code>waleron_uzb_progress</code>).</li>
            <li>Missiya o'rtasidagi nazorat nuqtalari (<code>waleron_uzb_checkpoint_v1</code>).</li>
            <li>Grafika, audio va boshqaruv sozlamalari (<code>waleron_uzb_settings</code>).</li>
          </ul>
          <p>Barcha ma'lumotlar faqat foydalanuvchining o'z qurilmasida saqlanadi va tashqi serverlarga yuborilmaydi.</p>
        </div>
      </div>
    </div>
  `;
}

export function renderTermsOfUseHTML() {
  return `
    <div class="screen subpage-screen anim-enter">
      <div class="subpage-container">
        <div class="subpage-header">
          <div>
            <div class="brand-kicker">WALERON · FOYDALANISH SHARTLARI</div>
            <h1>FOYDALANISH SHARTLARI</h1>
          </div>
          <button class="tac-btn ghost" data-action="open-settings">‹ SOZLAMALARGA QAYTISH [ESC]</button>
        </div>

        <div class="subpage-body prose-doc">
          <h3>1. Mualliflik huquqi</h3>
          <p><strong>WALERON</strong> brendi, dasturiy arxitekturasi, protsedural PBR 3D modellari, Web Audio sintezi va OPER 707 ssenariysi original ishlanma hisoblanadi.</p>

          <h3>2. Badiiy mazmun izohi</h3>
          <p>O'yindagi harbiy voqealar Vatan himoyasi, do'stlik va sadoqat g'oyasiga bag'ishlangan badiiy-taktik asardir. O'yindagi barcha dushman tuzilmalari to'qima qurolli guruh sifatida tasvirlangan bo'lib, hech bir real millat yoki elatga nisbatan adovat uyg'otishga qaratilmagan.</p>
        </div>
      </div>
    </div>
  `;
}

export function renderAboutGameHTML() {
  return `
    <div class="screen subpage-screen anim-enter">
      <div class="subpage-container">
        <div class="subpage-header">
          <div>
            <div class="brand-kicker">WALERON · RASMIY MA'LUMOT</div>
            <h1>O'YIN HAQIDA</h1>
          </div>
          <button class="tac-btn ghost" data-action="open-settings">‹ SOZLAMALARGA QAYTISH [ESC]</button>
        </div>

        <div class="subpage-body">
          <div class="about-hero-card">
            <div class="about-badge">SINGLE-PLAYER CINEMATIC MILITARY FPS</div>
            <h2>WALERON</h2>
            <p>
              <strong>WALERON</strong> — Three.js va WebGL 2.0 asosida yaratilgan kinematografik birinchi shaxs harbiy kampaniya o'yini.
              O'z ichiga 12 qismli <strong>OPER 707</strong> hikoyaviy kampaniyasini (<code>oper707_01</code> – <code>oper707_12</code>),
              T-72 va BTR-80 zirhli texnika boshqaruvini, ko'p qatlamli qurol akustikasini va yerdan 3D qurol olish tizimini oladi.
            </p>
          </div>

          <div class="about-meta-grid">
            <div class="meta-tile"><span>NOMI</span><b>WALERON</b></div>
            <div class="meta-tile"><span>JANR</span><b>Kinematografik 3D Taktik FPS</b></div>
            <div class="meta-tile"><span>ASOSIY KAMPANIYA</span><b>OPER 707 (12 Qism) + Klassik Missiyalar</b></div>
            <div class="meta-tile"><span>VERSIYA</span><b>v3.0 (AAA Overhaul)</b></div>
          </div>
        </div>
      </div>
    </div>
  `;
}
