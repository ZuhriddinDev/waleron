import {
  OPER707_CHAPTERS,
  OPER707_MISSIONS,
  loadOper707Progress,
  resetOper707Campaign,
  markOper707Played,
  completeOper707Mission,
  getOper707StatsSummary,
  isOper707MissionId,
  getOper707PartNum,
  normalizeOper707Id,
  formatOper707Id,
} from './oper707Campaign.js';

export {
  OPER707_CHAPTERS,
  OPER707_MISSIONS,
  loadOper707Progress,
  resetOper707Campaign,
  getOper707StatsSummary,
  isOper707MissionId,
  getOper707PartNum,
  normalizeOper707Id,
  formatOper707Id,
};

const STORAGE_KEY = 'waleron_uzb_progress';

export const PROLOGUE_MISSION = {
  id: 0,
  title: 'Chirchiq Poligoni (Tayyorgarlik)',
  region: 'Toshkent viloyati, Chirchiq maxsus poligoni',
  time: '09:00',
  theme: 'bootcamp',
  desc: 'Maxsus kuchlar poligonida AK-74 otish maydoni, granata chuquri va vaqtga qarshi taktik yo\'lak sinovi.',
  playable: true,
};

export const CHAPTERS = [
  {
    id: 1,
    code: '01-BOB',
    title: 'SARHADDAGI SIGNAL',
    subtitle: 'Sariosiyo tog\' tizmalari · Avgust 2000',
    missions: [
      {
        id: 1,
        title: 'Shtab va Tungi Dara',
        region: 'Surxondaryo, Sariosiyo darasi',
        time: '03:40',
        theme: 'night-canyon',
        desc: 'Dala shtabida tezkor brifing oling, Mi-8 vertolyotida tungi daraga tushing va Mi-24 raketa zarbasi ko\'magida aloqa bunkeri ustidan nazorat o\'rnating.',
        playable: true,
      },
      {
        id: 2,
        title: 'Chashma Pistirmasi',
        region: 'Chashma daryosi kechuvi',
        time: '05:30',
        theme: 'dawn-river',
        desc: 'Tonggi tuman ichida Chashma daryosi ko\'prigidagi pistirmani yorib o\'ting va qoyadagi dushman merganlarini yo\'q qiling.',
        playable: true,
      },
      {
        id: 3,
        title: 'Sukut',
        region: 'Chegara oldi tog\' qishlog\'i',
        time: '01:15',
        theme: 'nvg-stealth',
        desc: 'Tungi ko\'rish moslamasi (NVG) va glushitelli AK-74 yordamida shovqin chiqarmay dushman shtabidan maxfiy harbiy xaritani qo\'lga kiriting.',
        playable: true,
      },
      {
        id: 4,
        title: "Snayper Cho'qqisi",
        region: 'Balandlik-2400 tizmasi',
        time: '11:00',
        theme: 'high-ridge',
        desc: 'SVD Dragunov optikasi orqali 6 ta taktik sektorda pastki daradan o\'tayotgan maxsus guruhni uzoq masofadan himoya qiling.',
        playable: true,
      },
      {
        id: 5,
        title: 'Aloqa Tuguni',
        region: 'Strategik chegara cho\'qqisi',
        time: '04:45',
        theme: 'comm-tower',
        desc: 'OPER 707 (Tarpeda, Kapitan Ali, Siroj): 4-Chegara Postini tozalang, 50 kishilik yirik hujumni qaytaring va Aloqa Minorasini tong otguncha saqlab qoling.',
        playable: true,
      },
    ],
  },
  {
    id: 2,
    code: '02-BOB',
    title: 'TEMIR QALQON',
    subtitle: 'Havo-quruqlik zarba amaliyotlari',
    missions: [
      { id: 6, title: 'Osmon Qoplonlari', region: 'Uzun tog\' darasi', time: '06:20', theme: 'heli-strike', desc: 'Tog\' darasidagi mustahkamlangan dushman marralariga Mi-24 zarba vertolyotlari ko\'magida hal qiluvchi hujum.', playable: false },
      { id: 7, title: 'Zenit Mudofaasi', region: 'Shamolli dovon', time: '09:10', theme: 'aa-ridge', desc: 'Vertolyotlarimiz havo yo\'lagini to\'sib turgan ZU-23 zenit nuqtalarini yashirincha zararsizlantiring.', playable: false },
      { id: 8, title: 'Karvon Himoyasi', region: 'Janubiy serpantin yo\'li', time: '14:40', theme: 'convoy', desc: 'Tog\' dovonidan o\'tayotgan harbiy o\'q-dori va ta\'minot karvonini pistirmadan himoya qiling.', playable: false },
      { id: 9, title: 'Aviatsiya Nishoni', region: 'Qoya orti omborlari', time: '17:50', theme: 'airstrike', desc: 'Lazer nishon ko\'rsatkich yordamida dushman qurol omborlarini front aviatsiyasiga belgilab bering.', playable: false },
      { id: 10, title: 'Yaralangan Safdosh', region: 'Qurshovdagi vodiy', time: '19:15', theme: 'medevac', desc: 'Qurshovda qolgan razvedka guruhini shiddatli jang bilan evakuatsiya nuqtasiga olib chiqing.', playable: false },
    ],
  },
  {
    id: 3,
    code: '03-BOB',
    title: 'QORLI DOVON',
    subtitle: 'Yuqori tog\'lik qishki marralar',
    missions: [
      { id: 11, title: 'Qorli Izlar', region: 'Muzlik dovoni (3100m)', time: '07:00', theme: 'snow-pass', desc: 'Baland qorli dovon orqali chekinayotgan qurolli guruh izidan borib, yo\'lni to\'sing.', playable: false },
      { id: 12, title: "G'orlar Labirinti", region: 'Tosh darasi g\'orlari', time: '12:30', theme: 'caves', desc: 'Qoya ichidagi yashirin o\'q-dori va aloqa g\'orlarini ketma-ket shturm bilan tozalang.', playable: false },
      { id: 13, title: 'RPG Nuqtalari', region: 'Tor tosh darvoza', time: '15:20', theme: 'rpg-gorge', desc: 'Zirhli texnika yo\'lini to\'sib turgan granatomyotchilar marralarini yo\'q qiling.', playable: false },
      { id: 14, title: "Artilleriya Yomg'iri", region: 'Shimoliy qirra', time: '18:05', theme: 'artillery', desc: 'Artilleriya zarbasidan so\'ng qolgan asosiy tayanch nuqtasiga yakuniy shturm uyushtiring.', playable: false },
      { id: 15, title: "Sariosiyo G'alabasi", region: 'Chegara cho\'qqisi', time: '06:00', theme: 'victory-peak', desc: 'Davlat sarhadini to\'liq ozod qilish va bayroq o\'rnatish bo\'yicha hal qiluvchi operatsiya.', playable: false },
    ],
  },
  {
    id: 4,
    code: '04-BOB',
    title: 'ZAMONAVIY QALQON',
    subtitle: 'Yangi davr maxsus operatsiyalari',
    missions: [
      { id: 16, title: 'Maxsus Tayyorgarlik', region: 'Markaziy taktik poligon', time: '10:00', theme: 'modern-base', desc: 'Zamonaviy taktik shaharcha poligonida tezkor CQB shturm sinovidan o\'ting.', playable: false },
      { id: 17, title: "Cho'l Chegarasi", region: 'Janubiy cho\'l hududi', time: '16:30', theme: 'desert-storm', desc: 'Qum bo\'roni sharoitida chegara buzuvchilarining zirhli guruhini to\'xtating.', playable: false },
      { id: 18, title: 'Dron va Razvedka', region: 'Sanoat zonasi', time: '23:40', theme: 'night-ops', desc: 'Tungi razvedka ma\'lumotlari asosida yashirin qo\'mondonlik punktini zararsizlantiring.', playable: false },
      { id: 19, title: 'Garovdagilar', region: 'Chegara terminali', time: '02:15', theme: 'hostage', desc: 'Bino ichidagi tinch fuqarolarni soniyalar ichida aniq shturm bilan qutqaring.', playable: false },
      { id: 20, title: 'Qahramonlar Xotirasi', region: 'Yakuniy maxsus sektor', time: '05:45', theme: 'memorial', desc: 'Yakuniy maxsus operatsiya va Vatan sarhadlari himoyachilari xotirasiga ehtirom.', playable: false },
    ],
  },
];

export const MAIN_MISSIONS = CHAPTERS.flatMap((c) =>
  c.missions.map((m) => ({ ...m, chapterId: c.id, chapterCode: c.code, chapterTitle: c.title }))
);

export const ALL_MISSIONS = [
  { ...PROLOGUE_MISSION, chapterId: 1, chapterCode: 'PROLOG', chapterTitle: 'TAYYORGARLIK' },
  ...MAIN_MISSIONS,
];

export function getMissionMeta(id) {
  if (isOper707MissionId(id)) {
    const norm = normalizeOper707Id(id);
    return OPER707_MISSIONS.find((m) => m.id === norm) || OPER707_MISSIONS[0];
  }
  const numId = Number(id);
  return ALL_MISSIONS.find((m) => m.id === numId) || MAIN_MISSIONS[0];
}

// Test rejimi: barcha mavjud operatsiyalar qulfdan ochiq
export const DEV_UNLOCK_ALL_MISSIONS = true;

export function isMissionUnlocked(id) {
  if (id === 0 || id === '0') return true;
  if (isOper707MissionId(id)) {
    const p707 = loadOper707Progress();
    return getOper707PartNum(id) <= p707.unlockedPart;
  }
  if (DEV_UNLOCK_ALL_MISSIONS) return true;
  const p = loadCampaignProgress();
  return Number(id) <= p.unlockedUpTo;
}

export function loadCampaignProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedUpTo: DEV_UNLOCK_ALL_MISSIONS ? 20 : 1, completed: {}, lastPlayedId: null };
    const parsed = JSON.parse(raw);
    const val = parsed.unlockedUpTo !== undefined ? Number(parsed.unlockedUpTo) : 1;
    // Kamida 1-missiya doim yangi o'yinchi uchun ochiq bo'ladi (0-prolog ham har doim ochiq)
    return {
      unlockedUpTo: DEV_UNLOCK_ALL_MISSIONS ? 20 : Math.max(1, Math.min(20, Number.isNaN(val) ? 1 : val)),
      completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
      lastPlayedId: parsed.lastPlayedId !== undefined ? parsed.lastPlayedId : null,
    };
  } catch {
    return { unlockedUpTo: DEV_UNLOCK_ALL_MISSIONS ? 20 : 1, completed: {}, lastPlayedId: null };
  }
}

export function saveCampaignProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {}
}

export function markMissionPlayed(missionId) {
  if (isOper707MissionId(missionId)) {
    markOper707Played(missionId);
    return;
  }
  const numId = Number(missionId);
  const prog = loadCampaignProgress();
  prog.lastPlayedId = numId;
  if (numId === 1 && prog.unlockedUpTo < 1) prog.unlockedUpTo = 1;
  saveCampaignProgress(prog);
}

export function completeMissionAndUnlockNext(missionId, stats = {}) {
  if (isOper707MissionId(missionId)) {
    return completeOper707Mission(missionId, stats);
  }
  const numId = Number(missionId);
  const prog = loadCampaignProgress();
  prog.completed[numId] = {
    bestTime: prog.completed[numId]?.bestTime
      ? Math.min(prog.completed[numId].bestTime, stats.timeSec || 9999)
      : (stats.timeSec || 0),
    kills: Math.max(prog.completed[numId]?.kills || 0, stats.kills || 0),
  };
  if (numId >= prog.unlockedUpTo && numId < 20) {
    prog.unlockedUpTo = numId + 1;
  }
  prog.lastPlayedId = Math.min(20, numId + 1);
  saveCampaignProgress(prog);
  return prog;
}

export function getContinueMissionId() {
  const prog = loadCampaignProgress();
  if (prog.lastPlayedId !== null && prog.lastPlayedId <= prog.unlockedUpTo) {
    const lm = getMissionMeta(prog.lastPlayedId);
    if (lm && lm.playable) return lm.id;
  }
  for (let id = prog.unlockedUpTo; id >= 1; id--) {
    const m = getMissionMeta(id);
    if (m && m.playable) return id;
  }
  return 1;
}

export function getCampaignStatsSummary() {
  const prog = loadCampaignProgress();
  let completedMain = 0;
  for (let id = 1; id <= 20; id++) {
    if (prog.completed[id]) completedMain++;
  }
  const unlockedMain = Math.max(1, Math.min(20, prog.unlockedUpTo));
  const hasHistory = completedMain > 0 || prog.lastPlayedId !== null || !!prog.completed[0];
  return {
    completedCount: completedMain,
    unlockedCount: unlockedMain,
    totalCount: 20,
    percent: Math.round((completedMain / 20) * 100),
    hasHistory,
    continueId: getContinueMissionId(),
  };
}
