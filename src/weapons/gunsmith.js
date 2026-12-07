import * as THREE from 'three';

/**
 * WALERON — UNIVERSAL 3D QUROL USTAXONASI (GUNSMITH 2.0)
 *  - Barcha 8 ta asosiy qurol uchun 5 ta modifikatsiya bo'limi:
 *    1) Optika (Optics)
 *    2) Stvol uchi (Muzzle & Barrel)
 *    3) Taktik modul va Tutqich (Underbarrel & Laser)
 *    4) Magazin va O'q turi (Magazine & Ammo)
 *    5) Kamuflyaj va Qoplama (Camo & Finish)
 *  - O'zgartirishlar ham 3D Ustaxona stendida, ham 1-shaxs o'yin ichida (shu jumladan GLB modellarda!)
 *    real 3D detallar (glushitel, kollimator, 4x optika, taktik lazer nuri, tutqich, kamuflyaj) va
 *    real ballistik ko'rsatkichlar (zarar, tepki, aniqlik, magazin sig'imi, zirhteshuvchanlik) sifatida ishlaydi.
 */

const GUNSMITH_STORAGE_KEY = 'waleron_gunsmith_v1';

export const WEAPON_CLASSES = [
  { id: 'assault', label: 'HUJUM MILTIQLARI', short: 'HUJUM' },
  { id: 'smg',     label: 'PISTOLET-PULEMYOT', short: 'SMG' },
  { id: 'sniper',  label: 'MERGAN MILTIQLARI', short: 'MERGAN' },
  { id: 'lmg',     label: 'PULEMYOTLAR',       short: 'PULEMYOT' },
  { id: 'shotgun', label: 'DROBOVIKLAR',       short: 'DROBOVIK' },
  { id: 'pistol',  label: 'PISTOLETLAR',       short: 'PISTOLET' },
  { id: 'special', label: 'MAXSUS QUROLLAR',   short: 'MAXSUS' },
];

export const WEAPON_CLASS_MAP = {
  ak74: 'assault',
  akm: 'assault',
  m4: 'assault',
  sr3m: 'assault',
  aksu: 'assault',
  vityaz: 'smg',
  svd: 'sniper',
  orsis: 'sniper',
  pkp: 'lmg',
  pkm: 'lmg',
  shotgun: 'shotgun',
  pm: 'pistol',
  rpg: 'special',
};

export function getWeaponThumbSVG(weaponId) {
  const cls = WEAPON_CLASS_MAP[weaponId] || 'assault';
  if (cls === 'pistol') {
    return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M32 14 H86 V22 H60 L54 36 H42 L46 22 H32 Z" fill="currentColor" opacity="0.88"/><rect x="52" y="22" width="12" height="5" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>`;
  }
  if (cls === 'sniper') {
    return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M6 20 H26 L34 17 H74 L76 19 H114 V22 H76 L72 25 H52 L48 31 H42 L44 24 H24 L12 29 H6 Z" fill="currentColor" opacity="0.9"/><rect x="42" y="10" width="24" height="5" rx="1" fill="#dc2626"/><path d="M46 15 V17 M62 15 V17" stroke="currentColor" stroke-width="1.8"/></svg>`;
  }
  if (cls === 'lmg') {
    return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M8 18 H28 L34 15 H84 V18 H112 V22 H84 L80 25 H62 V35 H46 V25 H30 L14 29 H8 Z" fill="currentColor" opacity="0.9"/><path d="M88 23 L96 36 M84 23 L78 36" stroke="currentColor" stroke-width="2"/><rect x="48" y="25" width="12" height="9" fill="#dc2626" opacity="0.72"/></svg>`;
  }
  if (cls === 'shotgun') {
    return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M10 22 L28 18 H108 V21 H64 V25 H40 L20 31 H10 Z" fill="currentColor" opacity="0.9"/><rect x="66" y="22" width="22" height="5" rx="1" fill="#dc2626" opacity="0.8"/></svg>`;
  }
  if (cls === 'special') {
    return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M10 21 H88 L100 15 L112 22 L100 29 L88 24 H10 Z" fill="currentColor" opacity="0.92"/><path d="M10 17 L18 21 L10 26 Z" fill="#dc2626"/><rect x="42" y="24" width="6" height="10" fill="currentColor"/><rect x="62" y="24" width="6" height="9" fill="currentColor"/></svg>`;
  }
  if (cls === 'smg') {
    return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M20 18 H38 L44 15 H82 V18 H98 V22 H82 L76 25 H62 L66 36 H58 L54 25 H40 L36 33 H28 L32 23 H20 Z" fill="currentColor" opacity="0.9"/><rect x="52" y="11" width="14" height="3.5" fill="#dc2626"/></svg>`;
  }
  // Assault rifle
  return `<svg viewBox="0 0 120 44" fill="none" aria-hidden="true"><path d="M10 19 H30 L38 16 H82 V18 H108 V21 H82 L76 24 H64 L69 36 H60 L55 24 H42 L38 33 H31 L35 23 H22 L10 27 Z" fill="currentColor" opacity="0.9"/><rect x="48" y="11" width="16" height="4" fill="#dc2626" opacity="0.85"/></svg>`;
}

export function getAttachmentIconSVG(catId, optId) {
  if (catId === 'optic') {
    return `<svg viewBox="0 0 36 24" fill="none"><circle cx="18" cy="12" r="8" stroke="currentColor" stroke-width="1.6"/><path d="M18 2 V6 M18 18 V22 M8 12 H12 M24 12 H28" stroke="currentColor" stroke-width="1.4"/><circle cx="18" cy="12" r="2" fill="${optId === 'iron' ? '#94a3b8' : '#ef4444'}"/></svg>`;
  }
  if (catId === 'muzzle') {
    return `<svg viewBox="0 0 36 24" fill="none"><rect x="4" y="9" width="10" height="6" fill="currentColor" opacity="0.65"/><rect x="14" y="7" width="18" height="10" rx="1.5" stroke="currentColor" stroke-width="1.6"/><path d="M19 7 V17 M24 7 V17" stroke="#ef4444" stroke-width="1.2"/></svg>`;
  }
  if (catId === 'underbarrel') {
    return `<svg viewBox="0 0 36 24" fill="none"><rect x="4" y="6" width="28" height="4" fill="currentColor" opacity="0.75"/><path d="M14 10 H21 L19 20 H15 Z" fill="currentColor"/><circle cx="28" cy="12" r="2.2" fill="${optId.includes('green') ? '#22c55e' : optId.includes('red') ? '#ef4444' : '#94a3b8'}"/></svg>`;
  }
  if (catId === 'mag') {
    return `<svg viewBox="0 0 36 24" fill="none"><path d="M12 4 H22 L25 20 H14 Z" stroke="currentColor" stroke-width="1.6" fill="rgba(255,255,255,0.06)"/><path d="M15 8 H20 M16 12 H21 M16 16 H22" stroke="#ef4444" stroke-width="1.4"/></svg>`;
  }
  return `<svg viewBox="0 0 36 24" fill="none"><rect x="5" y="5" width="26" height="14" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M5 13 L13 7 L21 15 L31 9" stroke="#ef4444" stroke-width="1.5"/></svg>`;
}

export const GUNSMITH_WEAPONS = [
  {
    id: 'ak74',
    name: 'AK-74',
    fullName: 'AK-74M 5.45MM',
    role: 'HUJUM MILTIG‘I',
    caliber: '5.45×39MM',
    desc: 'Ishonchli va muvozanatli avtomat. O‘rta masofada barqaror tepki va yuqori universallik.',
    baseStats: { damage: 54, accuracy: 68, control: 70, mobility: 72, mag: 30 },
    mounts: {
      optic: [0, 0.068, -0.09],
      muzzle: [0, 0.004, -0.73],
      underbarrel: [0, -0.028, -0.28],
      mag: [0, -0.145, -0.155],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'akm',
    name: 'AKM 7.62',
    fullName: 'AKM 7.62MM MODERN',
    role: 'OG‘IR AVTOMAT',
    caliber: '7.62×39MM',
    desc: 'Og‘ir 7.62mm kalibrli zarbdor miltiq. Yuqori to‘xtatuvchi kuch, biroq tepkisi kuchliroq.',
    baseStats: { damage: 68, accuracy: 62, control: 58, mobility: 66, mag: 30 },
    mounts: {
      optic: [0, 0.068, -0.09],
      muzzle: [0, 0.004, -0.71],
      underbarrel: [0, -0.028, -0.275],
      mag: [0, -0.148, -0.16],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'm4',
    name: 'M4A1',
    fullName: 'M4A1 SOPMOD KARBIN',
    role: 'TAKTIK KARBIN',
    caliber: '5.56×45MM',
    desc: 'Yuqori o‘t ochish tezligi, Picatinny rels tizimi va yumshoq boshqaruvga ega maxsus karbin.',
    baseStats: { damage: 50, accuracy: 76, control: 78, mobility: 76, mag: 30 },
    mounts: {
      optic: [0, 0.076, -0.05],
      muzzle: [0, 0.012, -0.63],
      underbarrel: [0, -0.024, -0.27],
      mag: [0, -0.148, -0.115],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'svd',
    name: 'SVD',
    fullName: 'SVD DRAGUNOV MERGAN',
    role: 'MERGAN MILTIG‘I',
    caliber: '7.62×54R',
    desc: 'Uzoq masofadan nishonni bitta aniq zarba bilan yo‘q qiluvchi yarim-avtomat mergan miltig‘i.',
    baseStats: { damage: 92, accuracy: 94, control: 56, mobility: 52, mag: 10 },
    mounts: {
      optic: [0, 0.082, -0.06],
      muzzle: [0, 0.008, -0.88],
      underbarrel: [0, -0.024, -0.34],
      mag: [0, -0.105, -0.12],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'sr3m',
    name: 'SR-3M VIKHR',
    fullName: 'SR-3M VIKHR (OPER 707)',
    role: 'MAXSUS TOVUSHSIZ',
    caliber: '9×39MM SP-6',
    desc: 'OPER 707 maxsus bo‘linmasining integratsiyalashgan glushitelli va zirhteshuvchi 9×39mm SP-6 o‘qli ixcham avtomati.',
    baseStats: { damage: 62, accuracy: 78, control: 82, mobility: 84, mag: 30 },
    mounts: {
      optic: [0, 0.072, -0.06],
      muzzle: [0, 0.006, -0.68],
      underbarrel: [0, -0.026, -0.25],
      mag: [0, -0.140, -0.12],
    },
    allowedCats: ['optic', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'vityaz',
    name: 'PP-19 VITYAZ',
    fullName: 'PP-19-01 VITYAZ-SN (OPER 707)',
    role: 'TAKTIK SMG',
    caliber: '9×19MM 7N21',
    desc: 'OPER 707 tezkor shturm guruhi uchun mo‘ljallangan yuqori tezlikdagi va chaqqon taktik pistolet-pulemyot.',
    baseStats: { damage: 46, accuracy: 74, control: 86, mobility: 90, mag: 30 },
    mounts: {
      optic: [0, 0.072, -0.05],
      muzzle: [0, 0.006, -0.56],
      underbarrel: [0, -0.024, -0.24],
      mag: [0, -0.135, -0.11],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'pkp',
    name: 'PKP PECHENEG',
    fullName: 'PKP PECHENEG (OPER 707)',
    role: 'MAXSUS PULEMYOT',
    caliber: '7.62×54R',
    desc: 'OPER 707 og‘ir madad quroli. Majburiy havo sovitish stvoli tufayli uzoq masofaga yuqori aniqlikda o‘t ochadi.',
    baseStats: { damage: 72, accuracy: 68, control: 62, mobility: 46, mag: 100 },
    mounts: {
      optic: [0, 0.078, -0.06],
      muzzle: [0, 0.010, -0.84],
      underbarrel: [0, -0.032, -0.32],
      mag: [0, -0.155, -0.12],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'pkm',
    name: 'PKM',
    fullName: 'PKM 7.62 PULEMYOT',
    role: 'QO‘L PULEMYOTI',
    caliber: '7.62×54R LENTA',
    desc: '100 o‘qli lenta korobkasiga ega qudratli pulemyot. Dushman guruhini bosib tashlash va zirhli nishonlar uchun.',
    baseStats: { damage: 66, accuracy: 58, control: 52, mobility: 44, mag: 100 },
    mounts: {
      optic: [0, 0.076, -0.06],
      muzzle: [0, 0.010, -0.82],
      underbarrel: [0, -0.032, -0.32],
      mag: [0, -0.155, -0.12],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'aksu',
    name: 'AKS-74U',
    fullName: 'AKS-74U QISQA AVTOMAT',
    role: 'TROFEY / SHTURM',
    caliber: '5.45×39MM',
    desc: 'Dushman shturm guruhlaridan olingan ixcham va chaqqon avtomat. Yaqin masofada yuqori otish sur’atiga ega.',
    baseStats: { damage: 50, accuracy: 60, control: 68, mobility: 86, mag: 30 },
    mounts: {
      optic: [0, 0.068, -0.08],
      muzzle: [0, 0.004, -0.54],
      underbarrel: [0, -0.026, -0.22],
      mag: [0, -0.142, -0.13],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'orsis',
    name: 'ORSIS T-5000',
    fullName: 'ORSIS T-5000M .338 MERGAN',
    role: 'OG‘IR MERGAN',
    caliber: '.338 LAPUA MAGNUM',
    desc: 'O‘ta kuchli .338 kalibrli taktik snayper miltig‘i. Zirhli nishon va elita dushmanni bitta o‘qda qulatadi.',
    baseStats: { damage: 98, accuracy: 97, control: 50, mobility: 46, mag: 5 },
    mounts: {
      optic: [0, 0.084, -0.06],
      muzzle: [0, 0.008, -0.92],
      underbarrel: [0, -0.024, -0.36],
      mag: [0, -0.105, -0.12],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'shotgun',
    name: 'M590',
    fullName: 'M590A1 12-KALIBR',
    role: 'TAKTIK DROBOVIK',
    caliber: '12-KALIBR',
    desc: 'Yaqin jang va xonalarni tozalashda tengsiz 8 ta sochma o‘qli taktik pompali drobovik.',
    baseStats: { damage: 88, accuracy: 42, control: 50, mobility: 70, mag: 8 },
    mounts: {
      optic: [0, 0.056, -0.04],
      muzzle: [0, 0.022, -0.69],
      underbarrel: [0, -0.018, -0.38],
      mag: [0, -0.010, -0.52],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'pm',
    name: 'PL-15 LEBEDEV',
    fullName: 'PL-15 LEBEDEV TAKTIK',
    role: 'PISTOLET',
    caliber: '9×19MM',
    desc: 'Zamonaviy ergonomik harbiy pistolet. Favqulodda vaziyatda bir lahzada sug‘urib olinadi.',
    baseStats: { damage: 46, accuracy: 68, control: 78, mobility: 94, mag: 14 },
    mounts: {
      optic: [0, 0.048, -0.01],
      muzzle: [0, 0.026, -0.155],
      underbarrel: [0, -0.008, -0.105],
      mag: [0, -0.105, 0.025],
    },
    allowedCats: ['optic', 'muzzle', 'underbarrel', 'mag', 'camo'],
  },
  {
    id: 'rpg',
    name: 'RPG-7',
    fullName: 'RPG-7V GRANATOMYOT',
    role: 'ZIRHGA QARSHI',
    caliber: '40MM PG-7V',
    desc: 'BTR-80, tank, vertolyot va mustahkamlangan nuqtalarni portlatuvchi reaktiv granatomyot.',
    baseStats: { damage: 100, accuracy: 72, control: 40, mobility: 38, mag: 1 },
    mounts: {
      optic: [0, 0.082, -0.08],
      muzzle: [0, 0.01, -0.62],
      underbarrel: [0, -0.035, -0.22],
      mag: [0, 0.01, -0.65],
    },
    allowedCats: ['optic', 'mag', 'camo'],
  },
];

export const GUNSMITH_CATEGORIES = [
  { id: 'optic', label: 'OPTIKA', sub: 'NISHON TIZIMI', camFocus: { zOff: -0.05, yOff: 0.04, zoom: 0.76 } },
  { id: 'muzzle', label: 'STVOL UCHI', sub: 'GLUSHITEL VA KOMPENSATOR', camFocus: { zOff: -0.42, yOff: 0.01, zoom: 0.78 } },
  { id: 'underbarrel', label: 'LAZER / TUTQICH', sub: 'TAKTIK MODULLAR', camFocus: { zOff: -0.22, yOff: -0.02, zoom: 0.80 } },
  { id: 'mag', label: 'O‘Q VA MAGAZIN', sub: 'SIG‘IM VA KALIBR KUCHI', camFocus: { zOff: -0.10, yOff: -0.07, zoom: 0.84 } },
  { id: 'camo', label: 'KAMUFLYAJ', sub: 'HARBIY QOPLAMA', camFocus: { zOff: -0.14, yOff: 0.0, zoom: 1.02 } },
];

export const GUNSMITH_OPTIONS = {
  optic: [
    {
      id: 'iron',
      name: 'ZAVOD NISHONI',
      badge: 'STANDART',
      desc: 'Qurolning zavod mexanik nishoni (SVD uchun standart PSO-1 4x optika). Tez ko‘tariladi.',
      pros: ['Tezkor nishonga olish'],
      cons: [],
      statDelta: { damage: 0, accuracy: 0, control: 0, mobility: 0 },
    },
    {
      id: 'reddot',
      name: 'KOBRA RED-DOT',
      badge: '1.25× KOLLIMATOR',
      desc: 'Aniq qizil lazer nuqtali kollimator. Yaqin va o‘rta masofada nishonni yashirmaydi.',
      pros: ['+14% ADS tezligi', '+10 Aniqlik (yorqin qizil nuqta)'],
      cons: [],
      statDelta: { damage: 0, accuracy: 10, control: 3, mobility: 4 },
    },
    {
      id: 'holo',
      name: 'EOTECH GOLOGRAFIK',
      badge: '1.5× HOLO',
      desc: 'Keng ko‘rish oynasi va halqali taktik retikula. Avtomatik o‘t ochishda yuqori barqarorlik.',
      pros: ['+14 Aniqlik', '+8 Tepki nazorati'],
      cons: ['-2 Harakatchanlik'],
      statDelta: { damage: 0, accuracy: 14, control: 8, mobility: -2 },
    },
    {
      id: 'acog',
      name: 'TAKTIK 4× OPTIKA',
      badge: '4.0× PRITSEL',
      desc: 'Uzoq masofali 4 karra kattalashtiruvchi harbiy optika (SVDda 8× yuqori mergan linzasi!).',
      pros: ['+24 Uzoq masofa aniqligi', '4× / 8× Optik yaqinlashtirish'],
      cons: ['-6 Yaqin jang harakatchanligi'],
      statDelta: { damage: 0, accuracy: 24, control: 6, mobility: -6 },
      excludeWeapons: ['pm'],
    },
  ],

  muzzle: [
    {
      id: 'standard',
      name: 'ZAVOD UCHLIGI',
      badge: 'STANDART',
      desc: 'Qurolning zavod stvol tormozi va standart ovoz balandligi.',
      pros: ['Muvozanatli og‘irlik'],
      cons: [],
      statDelta: { damage: 0, accuracy: 0, control: 0, mobility: 0 },
    },
    {
      id: 'suppressor',
      name: 'PBS-4 GLUSHITEL',
      badge: 'TOVUSHSIZ',
      desc: 'Tovush va olov chaqnashini bosuvchi maxsus glushitel. Dushmanlar uzoqdan eshitmaydi!',
      pros: ['Tovushsiz o‘t ochish (Stealth 7m)', 'Chaqnashsiz stvol', '+8 Nazorat'],
      cons: ['-4 Harakatchanlik'],
      statDelta: { damage: 2, accuracy: 6, control: 8, mobility: -4 },
    },
    {
      id: 'compensator',
      name: 'DTK-2 KOMPENSATOR',
      badge: 'TEPKIGA QARSHI',
      desc: 'Ikki kamerali gaz yo‘naltiruvchi tormoz-kompensator. Tepaga va yonga sakrashni keskin kamaytiradi.',
      pros: ['-30% Vertikal va yon tepki', '+16 Nazorat'],
      cons: ['Baland o‘q ovozi'],
      statDelta: { damage: 0, accuracy: 6, control: 16, mobility: -2 },
    },
    {
      id: 'heavy_barrel',
      name: 'OG‘IR MERGAN STVOLI',
      badge: '+14% ZARAR',
      desc: 'Qalin devorli uzaytirilgan xromli stvol. O‘q boshlang‘ich tezligi va zarba kuchini oshiradi.',
      pros: ['+14% Zarar kuchi', '+30% O‘q tezligi va masofa'],
      cons: ['-6 Harakatchanlik'],
      statDelta: { damage: 11, accuracy: 12, control: 4, mobility: -6 },
    },
  ],

  underbarrel: [
    {
      id: 'none',
      name: 'O‘RNATILMAGAN',
      badge: 'STANDART',
      desc: 'Qo‘shimcha ostki modulsiz yengil zavod tirsagi.',
      pros: ['Maksimal yengillik'],
      cons: [],
      statDelta: { damage: 0, accuracy: 0, control: 0, mobility: 0 },
    },
    {
      id: 'tac_grip',
      name: 'VERTIKAL TUTQICH',
      badge: 'BARQARORLIK',
      desc: 'Ergonomik old vertikal dasta. Uzluksiz o‘t ochishda stvolni nishonda mahkam ushlaydi.',
      pros: ['-24% Tepki sakrashi', '-30% Qurol chayqalishi'],
      cons: ['-2 Harakatchanlik'],
      statDelta: { damage: 0, accuracy: 6, control: 15, mobility: -2 },
      excludeWeapons: ['pm'],
    },
    {
      id: 'green_laser',
      name: 'AN/PEQ YASHIL LAZER',
      badge: '3D LAZER NURI',
      desc: 'Ko‘zga ko‘rinuvchi haqiqiy 3D yashil taktik lazer. Nishonga olmay (hip-fire) o‘ta aniq otish imkonini beradi!',
      pros: ['3D Yashil Lazer nuri', '-42% Hip-fire tarqalishi'],
      cons: [],
      statDelta: { damage: 0, accuracy: 13, control: 5, mobility: 4 },
    },
    {
      id: 'red_laser',
      name: 'PERST-4 QIZIL LAZER',
      badge: 'TEZKOR LAZER',
      desc: 'Ixcham qizil lazer bloki. Nishonga olish tezligini va yaqin jang aniqligini oshiradi.',
      pros: ['3D Qizil Lazer nuri', '+18% ADS tezligi', '-28% Tarqalish'],
      cons: [],
      statDelta: { damage: 0, accuracy: 9, control: 3, mobility: 8 },
    },
  ],

  mag: [
    {
      id: 'std_mag',
      name: 'STANDART O‘Q-DORI',
      badge: 'FMJ STANDART',
      desc: 'Zavod sig‘imidagi ishonchli magazin va standart po‘lat o‘zakli patronlar.',
      pros: ['Muvozanatli o‘qlash'],
      cons: [],
      statDelta: { damage: 0, accuracy: 0, control: 0, mobility: 0 },
      magMul: 1.0,
    },
    {
      id: 'ext_mag',
      name: 'KENGAYTIRILGAN MAGAZIN',
      badge: '+50% O‘Q SIG‘IMI',
      desc: 'Yuqori sig‘imli taktik magazin (AK/M4: 45 o‘q, SVD: 15 o‘q, PKM: 150 o‘q, RPG: +3 raketa).',
      pros: ['+50% Magazin va zaxira o‘qlar'],
      cons: ['-5 Harakatchanlik', 'Biroz sekinroq o‘qlash'],
      statDelta: { damage: 0, accuracy: 0, control: 2, mobility: -5 },
      magMul: 1.5,
    },
    {
      id: 'fast_mag',
      name: 'QO‘SHALOQ TEZKOR MAGAZIN',
      badge: '-32% O‘QLASH VAQTI',
      desc: 'Taktik qisqich bilan biriktirilgan tezkor magazinlar. Jang qiziganda chaqqon o‘qlash!',
      pros: ['+32% Tezkor o‘qlash (Fast Reload)', '+6 Chaqqonlik'],
      cons: [],
      statDelta: { damage: 0, accuracy: 0, control: 2, mobility: 8 },
      magMul: 1.0,
    },
    {
      id: 'ap_rounds',
      name: '7N22 ZIRHTESHUVCHI (AP)',
      badge: '+18% ZARAR · ZIRH',
      desc: 'Volfram o‘zakli zirhteshuvchi patronlar (RPG uchun Tandem-Kumulyativ kallak). Zirh va panani teshadi!',
      pros: ['+18% Zarar kuchi', 'Zirh va yog‘och/g‘isht panani teshish'],
      cons: ['+8% Tepki kuchi'],
      statDelta: { damage: 15, accuracy: 2, control: -5, mobility: 0 },
      magMul: 1.0,
    },
  ],

  camo: [
    {
      id: 'factory',
      name: 'ZAVOD QORA PO‘LAT',
      badge: 'ORIGINAL',
      swatch: ['#1f242c', '#5b3921'],
      desc: 'Zavod qurol po‘lati va original harbiy yog‘och/polimer qoplamasi.',
      tint: null,
    },
    {
      id: 'desert_tan',
      name: 'SAHRO BO‘RONI (FDE)',
      badge: 'CHO‘L / TOG‘',
      swatch: ['#b59a6e', '#6f5c3e'],
      desc: 'Qum-sarg‘ish Flat Dark Earth taktik keramika qoplamasi (Cerakote).',
      tint: { color: 0xb59a6e, metalMul: 0.65, roughAdd: 0.14, blend: 0.72 },
    },
    {
      id: 'olive_spec',
      name: 'MAXSUS ZAYTUN (SPEC-OPS)',
      badge: 'HARBIY YASHIL',
      swatch: ['#435739', '#253120'],
      desc: 'Tog‘ va o‘rmon amaliyotlari uchun jिलo bermaydigan zaytun-yashil qoplama.',
      tint: { color: 0x455a3b, metalMul: 0.62, roughAdd: 0.12, blend: 0.72 },
    },
    {
      id: 'arctic_wolf',
      name: 'QOR BO‘RISI (ARCTIC)',
      badge: 'QISHKI ELITA',
      swatch: ['#dce4ec', '#64748b'],
      desc: 'Baland qorli dovonlar uchun oq-kumush muzlatilgan taktik kamuflyaj.',
      tint: { color: 0xd8e1ea, metalMul: 0.58, roughAdd: 0.10, blend: 0.76 },
    },
    {
      id: 'carbon_crimson',
      name: 'WALERON QIZIL ELITA',
      badge: 'MAXSUS SERIYA',
      swatch: ['#991b1b', '#11161f'],
      desc: 'Qora titan korpus va to‘q qizil anodlangan WALERON elita seriyasi.',
      tint: { color: 0x8f1d24, metalMul: 1.08, roughAdd: -0.06, blend: 0.64 },
    },
    {
      id: 'gold_veteran',
      name: 'FAXRIY BRONZA-OLTIN',
      badge: 'VETERAN',
      swatch: ['#d4a238', '#5c4112'],
      desc: 'Sayqallangan harbiy oltin-bronza qoplamasi. Yuqori metall jilosi.',
      tint: { color: 0xd4a238, metalMul: 1.25, roughAdd: -0.14, blend: 0.78 },
    },
  ],
};

export function createDefaultWeaponConfig() {
  return {
    optic: 'iron',
    muzzle: 'standard',
    underbarrel: 'none',
    mag: 'std_mag',
    camo: 'factory',
  };
}

export function createDefaultGunsmithState() {
  const configs = {};
  for (const w of GUNSMITH_WEAPONS) {
    configs[w.id] = createDefaultWeaponConfig();
  }
  return {
    primarySlot: 'ak74',
    secondarySlot: 'svd',
    configs,
  };
}

class GunsmithManager {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
  }

  load() {
    const def = createDefaultGunsmithState();
    try {
      const raw = localStorage.getItem(GUNSMITH_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      const mergedConfigs = { ...def.configs };
      if (parsed?.configs && typeof parsed.configs === 'object') {
        for (const w of GUNSMITH_WEAPONS) {
          mergedConfigs[w.id] = {
            ...createDefaultWeaponConfig(),
            ...(parsed.configs[w.id] || {}),
          };
        }
      }
      const validIds = new Set(GUNSMITH_WEAPONS.map((w) => w.id));
      const pSlot = validIds.has(parsed?.primarySlot) ? parsed.primarySlot : def.primarySlot;
      let sSlot = validIds.has(parsed?.secondarySlot) ? parsed.secondarySlot : def.secondarySlot;
      if (sSlot === pSlot) sSlot = pSlot === 'ak74' ? 'svd' : 'ak74';
      return {
        primarySlot: pSlot,
        secondarySlot: sSlot,
        configs: mergedConfigs,
      };
    } catch {
      return def;
    }
  }

  save() {
    try {
      localStorage.setItem(GUNSMITH_STORAGE_KEY, JSON.stringify(this.state));
    } catch {}
    for (const fn of this.listeners) fn(this.state);
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getWeaponMeta(weaponId) {
    const normId = weaponId === 'sniper' ? 'orsis' : weaponId;
    return GUNSMITH_WEAPONS.find((w) => w.id === normId) || GUNSMITH_WEAPONS[0];
  }

  getConfig(weaponId) {
    const normId = weaponId === 'sniper' ? 'orsis' : weaponId;
    if (!this.state.configs[normId]) {
      this.state.configs[normId] = createDefaultWeaponConfig();
    }
    return this.state.configs[normId];
  }

  setAttachment(weaponId, category, optionId) {
    const cfg = this.getConfig(weaponId);
    cfg[category] = optionId;
    this.save();
  }

  resetWeapon(weaponId) {
    const normId = weaponId === 'sniper' ? 'orsis' : weaponId;
    this.state.configs[normId] = createDefaultWeaponConfig();
    this.save();
  }

  setLoadoutSlot(slotNum, weaponId) {
    if (slotNum === 1) {
      if (this.state.secondarySlot === weaponId) {
        this.state.secondarySlot = this.state.primarySlot;
      }
      this.state.primarySlot = weaponId;
    } else {
      if (this.state.primarySlot === weaponId) {
        this.state.primarySlot = this.state.secondarySlot;
      }
      this.state.secondarySlot = weaponId;
    }
    this.save();
  }

  getOptionsForWeapon(weaponId, category) {
    const meta = this.getWeaponMeta(weaponId);
    if (!meta.allowedCats.includes(category)) return [];
    const list = GUNSMITH_OPTIONS[category] || [];
    return list.filter((opt) => !opt.excludeWeapons?.includes(meta.id));
  }

  /**
   * UI uchun qurolning zavod ko'rsatkichlari va modifikatsiyalangan yakuniy ko'rsatkichlarini hisoblaydi.
   */
  computeWeaponStats(weaponId) {
    const meta = this.getWeaponMeta(weaponId);
    const cfg = this.getConfig(meta.id);
    const base = { ...meta.baseStats };
    const final = { ...meta.baseStats };

    for (const cat of ['optic', 'muzzle', 'underbarrel', 'mag']) {
      if (!meta.allowedCats.includes(cat)) continue;
      const opt = (GUNSMITH_OPTIONS[cat] || []).find((o) => o.id === cfg[cat]);
      if (!opt) continue;
      if (opt.statDelta) {
        final.damage = Math.max(10, Math.min(100, final.damage + (opt.statDelta.damage || 0)));
        final.accuracy = Math.max(10, Math.min(100, final.accuracy + (opt.statDelta.accuracy || 0)));
        final.control = Math.max(10, Math.min(100, final.control + (opt.statDelta.control || 0)));
        final.mobility = Math.max(10, Math.min(100, final.mobility + (opt.statDelta.mobility || 0)));
      }
      if (opt.magMul && opt.magMul !== 1) {
        final.mag = meta.id === 'rpg' ? 1 : Math.round(base.mag * opt.magMul);
      }
    }
    return { base, final };
  }

  /**
   * O'yin ichidagi haqiqiy qurol xususiyatlariga (damage, recoil, spread, magMax, reloadTime, ADS FOV, glushitel, lazer)
   * o'yinchining Ustaxonadagi barcha modifikatsiyalarini tatbiq etadi!
   */
  applyToWeaponSpec(spec, forceStealth = false) {
    if (!spec) return spec;
    const normId = spec.id === 'sniper' ? 'orsis' : spec.id;
    const meta = this.getWeaponMeta(normId);
    const cfg = this.getConfig(normId);
    const isNativeSniper = normId === 'svd' || normId === 'orsis';

    const tags = [];
    spec.gunsmithConfig = { ...cfg };
    spec.opticType = meta.allowedCats.includes('optic') ? cfg.optic : 'iron';
    spec.laserColor = null;
    spec.apRounds = normId === 'sr3m'; // SR-3M SP-6 zavoddan zirhteshuvchi!
    spec.adsSpeedMul = 1.0;

    // 1. OPTIKA
    if (meta.allowedCats.includes('optic')) {
      if (cfg.optic === 'reddot') {
        if (isNativeSniper) {
          spec.scoped = false;
          spec.adsFov = 46;
        } else {
          spec.adsFov = 50;
        }
        spec.adsSpread *= 0.78;
        spec.adsSpeedMul *= 1.14;
        tags.push('KOBRA');
      } else if (cfg.optic === 'holo') {
        if (isNativeSniper) {
          spec.scoped = false;
          spec.adsFov = 42;
        } else {
          spec.adsFov = 45;
        }
        spec.adsSpread *= 0.68;
        spec.recoilUp *= 0.92;
        tags.push('HOLO');
      } else if (cfg.optic === 'acog') {
        if (isNativeSniper) {
          spec.scoped = true;
          spec.adsFov = normId === 'orsis' ? 12 : 14; // 8x-10x Yuqori Mergan Optikasi
          spec.adsSpread *= 0.55;
          tags.push('8× OPTIKA');
        } else {
          spec.scoped = true;
          spec.adsFov = 28; // 4x Taktik Optika
          spec.adsSpread *= 0.48;
          spec.adsSpeedMul *= 0.90;
          tags.push('4× OPTIKA');
        }
      }
    }

    // 2. STVOL UCHI
    if (meta.allowedCats.includes('muzzle')) {
      if (cfg.muzzle === 'suppressor' || forceStealth) {
        spec.suppressed = true;
        spec.recoilUp *= 0.88;
        spec.recoilSide *= 0.90;
        tags.push('PBS-4');
      } else if (cfg.muzzle === 'compensator') {
        spec.recoilUp *= 0.70;
        spec.recoilSide *= 0.68;
        tags.push('DTK-2');
      } else if (cfg.muzzle === 'heavy_barrel') {
        spec.damage = Math.round(spec.damage * 1.14);
        spec.adsSpread *= 0.75;
        spec.tracerSpeed = Math.round((spec.tracerSpeed || 340) * 1.30);
        tags.push('OG‘IR STVOL');
      }
    } else if (forceStealth && (normId === 'ak74' || normId === 'pm')) {
      spec.suppressed = true;
    }

    // 3. LAZER VA TUTQICH
    if (meta.allowedCats.includes('underbarrel')) {
      if (cfg.underbarrel === 'tac_grip') {
        spec.recoilUp *= 0.76;
        spec.recoilSide *= 0.78;
      } else if (cfg.underbarrel === 'green_laser') {
        spec.hipSpread *= 0.58;
        spec.laserColor = 0x22c55e;
      } else if (cfg.underbarrel === 'red_laser') {
        spec.hipSpread *= 0.72;
        spec.adsSpeedMul *= 1.18;
        spec.laserColor = 0xef4444;
      }
    }

    // 4. MAGAZIN VA O'Q-DORI
    if (meta.allowedCats.includes('mag')) {
      if (cfg.mag === 'ext_mag') {
        if (normId === 'rpg') {
          spec.reserve = Math.min(9, spec.reserve + 3);
          spec.reserveMax += 3;
        } else {
          const newMax = Math.round(spec.magMax * 1.5);
          spec.magMax = newMax;
          spec.mag = newMax;
          spec.reserve = Math.round(spec.reserve * 1.35);
          spec.reserveMax = Math.round(spec.reserveMax * 1.35);
          spec.reloadTime *= 1.08;
        }
      } else if (cfg.mag === 'fast_mag') {
        spec.reloadTime *= 0.68;
      } else if (cfg.mag === 'ap_rounds') {
        spec.damage = Math.round(spec.damage * 1.18);
        spec.recoilUp *= 1.07;
        spec.apRounds = true;
        spec.tracerColor = 0xff9f43;
        tags.push('AP');
      }
    }

    if (tags.length > 0) {
      const baseName = meta.name;
      spec.name = `${baseName} [${tags.slice(0, 2).join('·')}]`;
    }
    return spec;
  }
}

export const gunsmith = new GunsmithManager();

// ============================================================================
// 3D MODULLAR QURUVCHISI (Barcha GLB va Protsedural Qurollar Uchun Universal!)
// ============================================================================
let _attMaterials = null;
function getAttachmentMaterials() {
  if (_attMaterials) return _attMaterials;
  _attMaterials = {
    anodized: new THREE.MeshStandardMaterial({ color: 0x181c22, metalness: 0.86, roughness: 0.30 }),
    gunSteel: new THREE.MeshStandardMaterial({ color: 0x2b323c, metalness: 0.90, roughness: 0.25 }),
    mattePoly: new THREE.MeshStandardMaterial({ color: 0x20252b, metalness: 0.16, roughness: 0.68 }),
    tanPoly: new THREE.MeshStandardMaterial({ color: 0x8b7759, metalness: 0.18, roughness: 0.62 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd4a238, metalness: 0.92, roughness: 0.22 }),
    lensBlue: new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
    lensRuby: new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
    redGlow: new THREE.MeshBasicMaterial({ color: 0xff2e2e }),
    greenGlow: new THREE.MeshBasicMaterial({ color: 0x22ff66 }),
    greenBeam: new THREE.MeshBasicMaterial({
      color: 0x22ff66, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
    redBeam: new THREE.MeshBasicMaterial({
      color: 0xff2e2e, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  };
  return _attMaterials;
}

function buildOpticMesh3D(opticId) {
  const m = getAttachmentMaterials();
  const g = new THREE.Group();

  // Universal Picatinny adapter kronshteyni
  const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.010, 0.086), m.anodized);
  railBase.position.set(0, -0.004, 0);
  g.add(railBase);

  if (opticId === 'reddot' || opticId === 'holo') {
    const holo = opticId === 'holo';
    const width = holo ? 0.041 : 0.030;
    const height = holo ? 0.034 : 0.027;
    const depth = holo ? 0.046 : 0.034;
    const frame = new THREE.BoxGeometry(0.003, height, depth);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(frame, m.anodized);
      pillar.position.set(side * (width - 0.003) / 2, height / 2, 0);
      g.add(pillar);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(width, 0.003, depth), m.anodized);
    bridge.position.y = height;
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.006, height - 0.002), m.lensBlue);
    lens.position.set(0, height / 2, -depth / 3);
    g.add(bridge, lens);
    g.userData.sightOffset = height / 2;
  } else if (opticId === 'acog') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.145, 14), m.anodized);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.020, -0.01);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.017, 0.045, 14), m.gunSteel);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.020, -0.088);
    const ocular = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.034, 14), m.mattePoly);
    ocular.rotation.x = Math.PI / 2;
    ocular.position.set(0, 0.020, 0.068);
    const topFiber = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.075, 8), m.redGlow);
    topFiber.rotation.x = Math.PI / 2;
    topFiber.position.set(0, 0.039, -0.015);
    const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.020, 14), m.lensRuby);
    frontLens.position.set(0, 0.020, -0.111);
    frontLens.rotation.y = Math.PI;
    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 10), m.gunSteel);
    turretTop.position.set(0, 0.038, 0.022);
    g.add(tube, bell, ocular, topFiber, frontLens, turretTop);
    g.userData.sightOffset = 0.020;
  }
  return g;
}

function buildMuzzleMesh3D(muzzleId, isPistol = false) {
  const m = getAttachmentMaterials();
  const g = new THREE.Group();
  const s = isPistol ? 0.68 : 1.0;

  if (muzzleId === 'suppressor') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * s, 0.016 * s, 0.032 * s, 12), m.gunSteel);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, -0.012 * s);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.023 * s, 0.023 * s, 0.195 * s, 16), m.anodized);
    can.rotation.x = Math.PI / 2;
    can.position.set(0, 0, -0.115 * s);
    for (let i = 0; i < 3; i++) {
      const groove = new THREE.Mesh(new THREE.CylinderGeometry(0.0242 * s, 0.0242 * s, 0.010 * s, 16), m.mattePoly);
      groove.rotation.x = Math.PI / 2;
      groove.position.set(0, 0, (-0.055 - i * 0.048) * s);
      g.add(groove);
    }
    g.add(collar, can);
    g.userData.tipDeltaZ = -0.215 * s;
  } else if (muzzleId === 'compensator') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0165 * s, 0.015 * s, 0.072 * s, 12), m.gunSteel);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0, -0.034 * s);
    const port1 = new THREE.Mesh(new THREE.BoxGeometry(0.035 * s, 0.012 * s, 0.014 * s), m.anodized);
    port1.position.set(0, 0, -0.024 * s);
    const port2 = port1.clone();
    port2.position.set(0, 0, -0.048 * s);
    g.add(body, port1, port2);
    g.userData.tipDeltaZ = -0.072 * s;
  } else if (muzzleId === 'heavy_barrel') {
    const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.0115 * s, 0.0125 * s, 0.135 * s, 12), m.gunSteel);
    ext.rotation.x = Math.PI / 2;
    ext.position.set(0, 0, -0.065 * s);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * s, 0.016 * s, 0.055 * s, 10), m.anodized);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0, -0.022 * s);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * s, 0.014 * s, 0.028 * s, 12), m.anodized);
    crown.rotation.x = Math.PI / 2;
    crown.position.set(0, 0, -0.138 * s);
    g.add(ext, shroud, crown);
    g.userData.tipDeltaZ = -0.152 * s;
  }
  return g;
}

function buildUnderbarrelMesh3D(underId, isPistol = false) {
  const m = getAttachmentMaterials();
  const g = new THREE.Group();

  if (underId === 'tac_grip' && !isPistol) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.014, 0.046), m.anodized);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.014, 0.096, 12), m.mattePoly);
    grip.position.set(0, -0.052, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.015, 0.012, 12), m.anodized);
    cap.position.set(0, -0.102, 0);
    g.add(clamp, grip, cap);
  } else if (underId === 'green_laser' || underId === 'red_laser') {
    const isGreen = underId === 'green_laser';
    const boxW = isPistol ? 0.022 : 0.034;
    const boxH = isPistol ? 0.016 : 0.020;
    const boxD = isPistol ? 0.042 : 0.068;
    const sideX = isPistol ? 0 : 0.022;
    const peq = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), isGreen ? m.tanPoly : m.anodized);
    peq.position.set(sideX, isPistol ? -0.008 : 0.018, 0);

    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.010, 8),
      isGreen ? m.greenGlow : m.redGlow
    );
    emitter.rotation.x = Math.PI / 2;
    emitter.position.set(sideX, isPistol ? -0.008 : 0.018, -boxD * 0.52);

    // Haqiqiy ko'rinadigan 3D taktik lazer nuri (-Z oldinga 9 metr yo'nalgan ingichka nur!)
    const beamLen = 9.0;
    const beamGeo = new THREE.PlaneGeometry(0.0038, beamLen);
    beamGeo.rotateX(Math.PI / 2);
    const beam1 = new THREE.Mesh(beamGeo, isGreen ? m.greenBeam : m.redBeam);
    const beam2 = beam1.clone();
    beam2.rotation.z = Math.PI / 2;
    const beamGroup = new THREE.Group();
    beamGroup.position.set(sideX, isPistol ? -0.008 : 0.018, -boxD * 0.52 - beamLen * 0.5);
    beamGroup.add(beam1, beam2);
    beamGroup.name = 'gunsmith_laser_beam';

    g.add(peq, emitter, beamGroup);
  }
  return g;
}

function buildMagAddon3D(magId, weaponId) {
  const m = getAttachmentMaterials();
  const g = new THREE.Group();
  if (weaponId === 'rpg' || weaponId === 'shotgun') return g;

  if (magId === 'ext_mag') {
    const ext = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.058, 0.062), m.mattePoly);
    ext.rotation.x = 0.28;
    g.add(ext);
  } else if (magId === 'fast_mag') {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.064), m.anodized);
    clamp.position.set(0.012, 0.045, 0.01);
    const spare = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.115, 0.054), m.gunSteel);
    spare.position.set(0.036, 0.025, 0.01);
    spare.rotation.x = 0.22;
    g.add(clamp, spare);
  } else if (magId === 'ap_rounds') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.060), m.brass);
    stripe.position.set(0, 0.035, 0.008);
    stripe.rotation.x = 0.22;
    g.add(stripe);
  }
  return g;
}

/**
 * Qurolning 3D guruhiga (ham GLB modelga, ham protsedural modelga!) tanlangan optika, glushitel/kompensator,
 * taktik tutqich/lazer, magazin va kamuflyaj rangini toza va xavfsiz o'rnatadi.
 */
export function applyAttachments3D(weaponGroup, weaponId, customConfig = null, options = {}) {
  if (!weaponGroup) return;
  const normId = weaponId === 'sniper' ? 'orsis' : weaponId;
  const meta = gunsmith.getWeaponMeta(normId);
  const cfg = customConfig || gunsmith.getConfig(normId);
  const isPistol = normId === 'pm';
  const forceSuppressed = !!options.forceSuppressed;

  // Avvalgi gunsmith modullarini olib tashlash
  const oldRoot = weaponGroup.getObjectByName('gunsmith_attachments_root');
  if (oldRoot) {
    weaponGroup.remove(oldRoot);
  }

  // Asl protsedural glushitel ko'rinishini o'chirib, universal 3D glushitel bilan boshqaramiz
  if (weaponGroup.userData?.suppressor) {
    weaponGroup.userData.suppressor.visible = false;
  }

  // Asl stvol uchi Z pozitsiyasini saqlab qolish
  if (weaponGroup.userData?.muzzle && weaponGroup.userData.baseMuzzleZ === undefined) {
    weaponGroup.userData.baseMuzzleZ = weaponGroup.userData.muzzle.position.z;
  }
  if (weaponGroup.userData && weaponGroup.userData.baseSightY === undefined) {
    weaponGroup.userData.baseSightY = weaponGroup.userData.sightY || 0.066;
  }

  const attRoot = new THREE.Group();
  attRoot.name = 'gunsmith_attachments_root';

  const factorySight = weaponGroup.getObjectByName('factory_reflex');
  if (factorySight) factorySight.visible = !weaponGroup.userData.hasGLB && cfg.optic === 'iron';
  let sightHeight = weaponGroup.userData.baseSightY;
  weaponGroup.userData.supportGrip = null;
  let tipDeltaZ = 0;

  // 1. OPTIKA
  if (meta.allowedCats.includes('optic') && cfg.optic && cfg.optic !== 'iron') {
    const opticMesh = buildOpticMesh3D(cfg.optic);
    opticMesh.position.fromArray(meta.mounts.optic);
    // Imported receivers include their own sights. Lift the new window above them.
    if (weaponGroup.userData.hasGLB && !isPistol) {
      const riserHeight = 0.023;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.030, riserHeight, 0.054), getAttachmentMaterials().anodized);
      riser.position.copy(opticMesh.position);
      riser.position.y += riserHeight / 2;
      opticMesh.position.y += riserHeight;
      attRoot.add(riser);
    }
    attRoot.add(opticMesh);
    sightHeight = opticMesh.position.y + opticMesh.userData.sightOffset;
  }

  // 2. STVOL UCHI
  const effectiveMuzzle = forceSuppressed ? 'suppressor' : (meta.allowedCats.includes('muzzle') ? cfg.muzzle : 'standard');
  if (effectiveMuzzle && effectiveMuzzle !== 'standard') {
    const muzMesh = buildMuzzleMesh3D(effectiveMuzzle, isPistol);
    muzMesh.position.fromArray(meta.mounts.muzzle);
    attRoot.add(muzMesh);
    tipDeltaZ = muzMesh.userData.tipDeltaZ || 0;
  }

  // 3. OSTKI MODUL VA 3D LAZER
  if (meta.allowedCats.includes('underbarrel') && cfg.underbarrel && cfg.underbarrel !== 'none') {
    const underMesh = buildUnderbarrelMesh3D(cfg.underbarrel, isPistol);
    underMesh.position.fromArray(meta.mounts.underbarrel);
    attRoot.add(underMesh);
    if (cfg.underbarrel === 'tac_grip') weaponGroup.userData.supportGrip = underMesh.position;
  }

  // 4. MAGAZIN QO'SHIMCHASI
  if (meta.allowedCats.includes('mag') && cfg.mag && cfg.mag !== 'std_mag') {
    const magMesh = buildMagAddon3D(cfg.mag, normId);
    magMesh.position.fromArray(meta.mounts.mag);
    attRoot.add(magMesh);
  }

  attRoot.traverse((n) => {
    if (n.isMesh) n.frustumCulled = false;
  });
  weaponGroup.add(attRoot);

  // Muzzle va SightY ni yangilash (olov va trasserlar aynan yangi glushitel/stvol uchidan chiqadi!)
  if (weaponGroup.userData?.muzzle && weaponGroup.userData.baseMuzzleZ !== undefined) {
    weaponGroup.userData.muzzle.position.z = weaponGroup.userData.baseMuzzleZ + tipDeltaZ;
  }
  if (weaponGroup.userData && weaponGroup.userData.baseSightY !== undefined) {
    weaponGroup.userData.sightY = sightHeight;
  }

  // 5. KAMUFLYAJ VA HARBIY QOPLAMA (GLB va Protsedural materiallarni xavfsiz bo'yash!)
  const camoOpt = (GUNSMITH_OPTIONS.camo || []).find((c) => c.id === cfg.camo) || GUNSMITH_OPTIONS.camo[0];
  const tintSpec = camoOpt?.tint || null;
  const tintColor = tintSpec ? new THREE.Color(tintSpec.color) : null;

  weaponGroup.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    // Lazer nuri, pritsel linzasi yoki olov kabi emissive/basic qismlarni bo'yamaymiz
    if (node.name === 'gunsmith_laser_beam' || node.parent?.name === 'gunsmith_laser_beam') return;
    if (node.material.isMeshBasicMaterial || node.material.transparent) return;

    // Birinchi marta ko'rilganda materialni shu qurol uchun xavfsiz klonlab, asl rangini eslab qolamiz
    if (!node.userData._gsMatCloned) {
      if (Array.isArray(node.material)) {
        node.material = node.material.map((mat) => {
          const cl = mat.clone();
          cl.userData = {
            ...cl.userData,
            _gsOrigColor: cl.color ? cl.color.clone() : new THREE.Color(0xffffff),
            _gsOrigMetal: cl.metalness ?? 0.5,
            _gsOrigRough: cl.roughness ?? 0.5,
          };
          return cl;
        });
      } else {
        const cl = node.material.clone();
        cl.userData = {
          ...cl.userData,
          _gsOrigColor: cl.color ? cl.color.clone() : new THREE.Color(0xffffff),
          _gsOrigMetal: cl.metalness ?? 0.5,
          _gsOrigRough: cl.roughness ?? 0.5,
        };
        node.material = cl;
      }
      node.userData._gsMatCloned = true;
    }

    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of mats) {
      if (!mat.color || !mat.userData?._gsOrigColor) continue;
      if (!tintSpec) {
        mat.color.copy(mat.userData._gsOrigColor);
        if (mat.metalness !== undefined) mat.metalness = mat.userData._gsOrigMetal;
        if (mat.roughness !== undefined) mat.roughness = mat.userData._gsOrigRough;
      } else {
        mat.color.copy(mat.userData._gsOrigColor).lerp(tintColor, tintSpec.blend);
        if (mat.metalness !== undefined) {
          mat.metalness = Math.max(0.05, Math.min(0.98, mat.userData._gsOrigMetal * tintSpec.metalMul));
        }
        if (mat.roughness !== undefined) {
          mat.roughness = Math.max(0.08, Math.min(0.95, mat.userData._gsOrigRough + tintSpec.roughAdd));
        }
      }
    }
  });
}
