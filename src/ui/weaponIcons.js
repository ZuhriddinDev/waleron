/**
 * WALERON (OPER 707) — Crisp White Tactical Military HUD SVG Silhouettes
 * Battlefield / Call of Duty uslubidagi yon profil (side-profile) qurol va jihoz ikonkalari.
 */

export const EQUIPMENT_SVGS = {
  frag: `<svg viewBox="0 0 28 32" fill="currentColor" aria-hidden="true">
    <path d="M12.5 2h4.2v2.4h2.5c1.4 0 2.3 1 2.3 2.3v5.1l-1.8.8V7.1c0-.5-.3-.9-.9-.9h-2.1v2.2h-4.2V2z"/>
    <circle cx="9.2" cy="5.2" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/>
    <path d="M10.2 9.4h7.8c2.6 1.5 4.2 4.6 4.2 8.2 0 4.4-2.4 8.4-5.4 9.9-.8.4-1.7.6-2.7.6s-1.9-.2-2.7-.6c-3-1.5-5.4-5.5-5.4-9.9 0-3.6 1.6-6.7 4.2-8.2z"/>
    <path d="M7.6 14.2h13M6.9 18.2h14.4M8.1 22.2h12" stroke="rgba(16,18,16,0.55)" stroke-width="1.3"/>
  </svg>`,

  smoke: `<svg viewBox="0 0 28 32" fill="currentColor" aria-hidden="true">
    <path d="M11 2.5h6v2.3h2.3c1.1 0 1.9.8 1.9 1.9v4.2l-1.5.6V6.8c0-.4-.3-.6-.7-.6H17v1.8h-6V2.5z"/>
    <circle cx="8.8" cy="5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/>
    <rect x="8.5" y="8.8" width="11" height="19.2" rx="1.6"/>
    <rect x="8.5" y="13.2" width="11" height="2.4" fill="rgba(16,18,16,0.55)"/>
    <rect x="8.5" y="21.2" width="11" height="2.4" fill="rgba(16,18,16,0.55)"/>
  </svg>`,
};

const WEAPON_SVGS = {
  // AK-74 / AKM / AKS-74U — Kalashnikov yon profili (egri magazin, gaz trubkasi, qo'ndoq)
  ak74: `<svg viewBox="0 0 132 42" fill="currentColor" aria-hidden="true">
    <path d="M4 16.5h22v2.4H4z"/>
    <path d="M24 14.5h3v4.4h-3z"/>
    <path d="M26 16h26v3.2H26z"/>
    <path d="M32 13.4h20v2.4H32z"/>
    <path d="M48 14.6h38v8.4H52l-4-2.2z"/>
    <path d="M62 12.2h8v2.4h-8z"/>
    <path d="M55 22.8h9.2l-3.4 13.6c-.4 1.3-1.5 1.8-2.8 1.5l-3.6-.9 2.7-11.2z"/>
    <path d="M74 22.8h6.4l3.8 11.4-4.8 1.4-4.2-9.6z"/>
    <path d="M67 22.8h7.5v3.4H67z" fill="none" stroke="currentColor" stroke-width="1.4"/>
    <path d="M86 15.8l38 3.2v9.2l-6.5.8L86 22.2z"/>
  </svg>`,

  aksu: `<svg viewBox="0 0 120 42" fill="currentColor" aria-hidden="true">
    <path d="M12 16h12v3.2H12z"/>
    <path d="M24 14h24v6.6H24z"/>
    <path d="M44 14.4h36v8.6H48l-4-2z"/>
    <path d="M52 22.8h8.8l-3.1 13.2-5.4-1.3 2.5-9.5z"/>
    <path d="M70 22.8h6l3.4 11-4.5 1.3-3.9-9.2z"/>
    <path d="M80 15.8l28 2.4v8.2l-28-4.2z"/>
    <path d="M85 18.2l18 1.6v3.2l-18-2.2z" fill="rgba(16,18,16,0.55)"/>
  </svg>`,

  // M4A1 / PP-19 Vityaz / SR-3M — Taktik karbin + kollimator pritsel
  m4: `<svg viewBox="0 0 132 42" fill="currentColor" aria-hidden="true">
    <path d="M4 16.8h22v2.4H4z"/>
    <path d="M24 14.2h28v6.8H24z"/>
    <path d="M34 21h4.6v8.5H34z"/>
    <path d="M50 14.2h34v8.8H50z"/>
    <path d="M59 8.6h14v5.2H59z"/>
    <rect x="61.5" y="10" width="9" height="2.4" fill="rgba(16,18,16,0.55)"/>
    <path d="M55 23h8.4l-2.2 13.2-6-.9z"/>
    <path d="M74 23h6.2l3.8 11.4-4.8 1.2-4-9.5z"/>
    <path d="M84 15.6h16v4.6H84z"/>
    <path d="M98 14.2h24v12.8l-7.5 1.2-16.5-5.6z"/>
  </svg>`,

  sr3m: `<svg viewBox="0 0 132 42" fill="currentColor" aria-hidden="true">
    <rect x="4" y="14.6" width="32" height="5.2" rx="1"/>
    <path d="M36 14.4h18v6.4H36z"/>
    <path d="M52 14.4h34v8.6H52z"/>
    <path d="M60 9.6h12v4.6H60z"/>
    <path d="M56 23h8.2l-1.5 13.4-6.4-.5z"/>
    <path d="M74 23h6l3.6 11-4.6 1.2-4-9.2z"/>
    <path d="M86 15.8h32v3.2l-32 4z"/>
    <path d="M114 15.8h6v10.2h-6z"/>
  </svg>`,

  // SVD Dragunov / ORSIS T-5000M — Uzun stvolli optik snayper miltig'i
  sniper: `<svg viewBox="0 0 144 42" fill="currentColor" aria-hidden="true">
    <path d="M2 16.4h38v2.2H2z"/>
    <path d="M2 15.2h7v4.6H2z"/>
    <path d="M38 15.2h26v5.4H38z"/>
    <path d="M62 14.8h34v7.8H62z"/>
    <path d="M56 8.2h34v4.6H56z"/>
    <path d="M53 7.4h6v6.2h-6zM88 7.6h6v5.8h-6z"/>
    <path d="M64 12.8h3v2.2h-3zM80 12.8h3v2.2h-3z"/>
    <path d="M68 22.6h10.5l-1.2 7.8H68z"/>
    <path d="M84 22.6h6.2l3.8 11.2-4.8 1.2-4.2-9.2z"/>
    <path d="M96 15.8l42 1.6v11.8h-8v-5.6l-34-1.4z"/>
    <rect x="108" y="19.6" width="16" height="4.8" fill="rgba(16,18,16,0.55)"/>
  </svg>`,

  // PKP Pecheneg / PKM — Og'ir pulemyot (quti magazin + soshka + ko'tarish tutqichi)
  pkp: `<svg viewBox="0 0 140 42" fill="currentColor" aria-hidden="true">
    <path d="M3 15.8h38v3H3z"/>
    <path d="M26 18.8l-7 10.2h3.2l6.2-9z"/>
    <path d="M34 11.6h24v2.2H34z"/>
    <path d="M39 14.2h48v9.2H39z"/>
    <path d="M56 23.4h16v12.8H56z"/>
    <path d="M77 23.4h6l3.6 10.6-4.8 1.2-3.8-8.8z"/>
    <path d="M87 15.6l46 2.6v11.2l-10 1-36-7.6z"/>
    <path d="M98 19.6l22 1.8v4.6l-22-3.2z" fill="rgba(16,18,16,0.55)"/>
  </svg>`,

  // M590 Drobovik — Pompa miltig'i
  shotgun: `<svg viewBox="0 0 134 42" fill="currentColor" aria-hidden="true">
    <path d="M4 15.2h44v2.6H4z"/>
    <path d="M12 18.4h36v2.6H12z"/>
    <rect x="24" y="17.8" width="22" height="5.2" rx="1"/>
    <path d="M48 14.8h34v7.6H48z"/>
    <path d="M82 15.6l44 6.2v9.6l-10 .8-34-10.2z"/>
    <path d="M76 22.4h6.5l3.2 7.2-4.8 1.2z"/>
  </svg>`,

  // RPG-7 — PG-7V reaktiv kallakli granatomyot
  rpg: `<svg viewBox="0 0 142 42" fill="currentColor" aria-hidden="true">
    <path d="M2 19.5l14-6.5h12l7 4.2v4.6l-7 4.2H16z"/>
    <rect x="34" y="16.8" width="84" height="5.4"/>
    <path d="M50 15.4h26v8.2H50z"/>
    <path d="M56 23.6h6l2.4 10.2-4.6 1-3.8-8.2z"/>
    <path d="M74 23.6h5.5l2.2 9.4-4.2 1-3.5-7.4z"/>
    <path d="M118 16.8l20-3.2v11.8l-20-3.2z"/>
  </svg>`,

  // PL-15 / PM Makarov — Zamonaviy taktik pistolet yon profili
  pm: `<svg viewBox="0 0 72 42" fill="currentColor" aria-hidden="true">
    <path d="M8 10.5h46c1.6 0 2.6 1 2.6 2.5v5.6H47l-2.6 3.2H20.5l-2-3.2H8z"/>
    <path d="M10 18.6h24v2.2H10z"/>
    <path d="M38 20.5h12.2l5.4 16.8c.4 1.3-.3 2.3-1.6 2.3H44.6c-1 0-1.8-.6-2.1-1.6l-4.5-14.2z"/>
    <path d="M29 21.4h11v6.2H31.5c-1.5 0-2.5-1.1-2.5-2.6z" fill="none" stroke="currentColor" stroke-width="1.8"/>
  </svg>`,
};

export function getWeaponSilhouetteSVG(weaponId = 'ak74') {
  switch (weaponId) {
    case 'pm':
      return WEAPON_SVGS.pm;
    case 'svd':
    case 'orsis':
    case 'sniper':
      return WEAPON_SVGS.sniper;
    case 'pkp':
    case 'pkm':
      return WEAPON_SVGS.pkp;
    case 'rpg':
      return WEAPON_SVGS.rpg;
    case 'shotgun':
      return WEAPON_SVGS.shotgun;
    case 'm4':
    case 'vityaz':
      return WEAPON_SVGS.m4;
    case 'sr3m':
      return WEAPON_SVGS.sr3m;
    case 'aksu':
      return WEAPON_SVGS.aksu;
    case 'akm':
    case 'ak74':
    default:
      return WEAPON_SVGS.ak74;
  }
}
