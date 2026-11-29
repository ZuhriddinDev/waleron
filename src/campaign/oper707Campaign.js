const OPER707_STORAGE_KEY = 'waleron_oper707_progress';

// Test va sinov uchun barcha 12 ta asosiy missiya qulfdan ochiq
export const DEV_UNLOCK_ALL_OPER707 = true;

export function formatOper707Id(partNum) {
  const n = Math.max(1, Math.min(12, Number(partNum) || 1));
  return `oper707_${String(n).padStart(2, '0')}`;
}

export function getOper707PartNum(id) {
  if (typeof id === 'string' && id.startsWith('oper707_')) {
    const n = Number(id.slice(8));
    if (n >= 1 && n <= 12) return n;
  }
  const num = Number(id);
  if (num >= 101 && num <= 112) return num - 100;
  return null;
}

export function isOper707MissionId(id) {
  return getOper707PartNum(id) !== null;
}

export function normalizeOper707Id(id) {
  const part = getOper707PartNum(id);
  return part !== null ? formatOper707Id(part) : id;
}

/**
 * WALERON — Yagona 12 Qismli Asosiy Kampaniya Ro'yxati.
 * Har bir karta faqat qisqa, ta'sirchan nom va o'ziga xos kinematografik artwork bilan ko'rsatiladi.
 */
export const OPER707_CHAPTERS = [
  {
    id: 1,
    code: 'I-BOB',
    title: 'SARHAD VA SHAHAR',
    subtitle: 'Sariosiyo va markaziy shahar operatsiyalari',
    missions: [
      {
        id: 'oper707_01',
        legacyId: 101,
        partNum: 1,
        title: 'Sariosiyo urushi',
        region: 'Sariosiyo tog‘ darasi',
        time: '08:30',
        theme: 'morning-canyon',
        previewId: 101,
        playable: true,
      },
      {
        id: 'oper707_02',
        legacyId: 102,
        partNum: 2,
        title: 'So‘nggi signal',
        region: 'Janubiy chegara garnizoni',
        time: '10:45',
        theme: 'heli-strike',
        previewId: 102,
        playable: true,
      },
      {
        id: 'oper707_03',
        legacyId: 103,
        partNum: 3,
        title: 'Qamal ostidagi shahar',
        region: 'Markaziy prospekt · Vazirlik',
        time: '15:20',
        theme: 'urban-day',
        previewId: 103,
        playable: true,
      },
      {
        id: 'oper707_04',
        legacyId: 104,
        partNum: 4,
        title: 'Chegara ortidagi tahdid',
        region: 'Ma’muriy kvartal · Tungi reyd',
        time: '22:15',
        theme: 'night-ops',
        previewId: 104,
        playable: true,
      },
    ],
  },
  {
    id: 2,
    code: 'II-BOB',
    title: 'OLOV VA QOR',
    subtitle: 'Tog‘ qal’asi, Chimyon va Forish poligoni',
    missions: [
      {
        id: 'oper707_05',
        legacyId: 105,
        partNum: 5,
        title: "Tog‘dagi qal'a",
        region: 'Baland dovon istehkomi',
        time: '11:30',
        theme: 'mist-fortress',
        previewId: 105,
        playable: true,
      },
      {
        id: 'oper707_06',
        legacyId: 106,
        partNum: 6,
        title: 'Olov ichidagi baza',
        region: 'Markaziy vodiy bazasi',
        time: '17:10',
        theme: 'golden-battle',
        previewId: 106,
        playable: true,
      },
      {
        id: 'oper707_07',
        legacyId: 107,
        partNum: 7,
        title: 'Chimyon',
        region: 'Chimyon tog‘ tibbiy bazasi',
        time: '09:40',
        theme: 'snow-pass',
        previewId: 107,
        playable: true,
      },
      {
        id: 'oper707_08',
        legacyId: 108,
        partNum: 8,
        title: 'Forish',
        region: 'Forish harbiy poligoni',
        time: '12:30',
        theme: 'desert-storm',
        previewId: 108,
        playable: true,
      },
    ],
  },
  {
    id: 3,
    code: 'III-BOB',
    title: 'SADOQAT VA XOTIRA',
    subtitle: 'Qutqaruv, maxfiy bunker va yakuniy jang',
    missions: [
      {
        id: 'oper707_09',
        legacyId: 109,
        partNum: 9,
        title: 'Yo‘qolgan komandir',
        region: 'Markaziy shahar shifoxonasi',
        time: '20:45',
        theme: 'rain-hospital',
        previewId: 109,
        playable: true,
      },
      {
        id: 'oper707_10',
        legacyId: 110,
        partNum: 10,
        title: 'Maxfiy bunker',
        region: 'Qoratog‘ yer osti majmuasi',
        time: '01:40',
        theme: 'bunker',
        previewId: 110,
        playable: true,
      },
      {
        id: 'oper707_11',
        legacyId: 111,
        partNum: 11,
        title: "So‘nggi va'da",
        region: 'Qizilqoya darasi',
        time: '18:15',
        theme: 'sunset-canyon',
        previewId: 111,
        playable: true,
      },
      {
        id: 'oper707_12',
        legacyId: 112,
        partNum: 12,
        title: 'Qahramonlar unutilmaydi',
        region: 'Yakuniy harbiy qarorgoh',
        time: '07:45',
        theme: 'memorial-dawn',
        previewId: 112,
        playable: true,
      },
    ],
  },
];

export const OPER707_MISSIONS = OPER707_CHAPTERS.flatMap((c) =>
  c.missions.map((m) => ({
    ...m,
    campaignId: 'oper707',
    chapterId: c.id,
    chapterCode: c.code,
    chapterTitle: c.title,
  }))
);

export function loadOper707Progress() {
  try {
    const raw = localStorage.getItem(OPER707_STORAGE_KEY);
    if (!raw) {
      return {
        unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : 1,
        completed: {},
        lastPlayedId: 'oper707_01',
      };
    }
    const parsed = JSON.parse(raw);
    const up = Number(parsed?.unlockedPart);

    const migratedCompleted = {};
    if (parsed?.completed && typeof parsed.completed === 'object') {
      for (const [k, v] of Object.entries(parsed.completed)) {
        migratedCompleted[normalizeOper707Id(k)] = v;
      }
    }
    const rawLast = parsed?.lastPlayedId;
    const normLast = isOper707MissionId(rawLast) ? normalizeOper707Id(rawLast) : 'oper707_01';

    return {
      unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : Math.max(1, Math.min(12, Number.isNaN(up) ? 1 : up)),
      completed: migratedCompleted,
      lastPlayedId: normLast,
    };
  } catch {
    return {
      unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : 1,
      completed: {},
      lastPlayedId: 'oper707_01',
    };
  }
}

export function saveOper707Progress(prog) {
  try {
    localStorage.setItem(OPER707_STORAGE_KEY, JSON.stringify(prog));
  } catch {}
}

export function markOper707Played(missionId) {
  const prog = loadOper707Progress();
  prog.lastPlayedId = normalizeOper707Id(missionId);
  saveOper707Progress(prog);
}

export function completeOper707Mission(missionId, stats = {}) {
  const prog = loadOper707Progress();
  const partNum = getOper707PartNum(missionId) || 1;
  const key = formatOper707Id(partNum);

  prog.completed[key] = {
    bestTime: prog.completed[key]?.bestTime
      ? Math.min(prog.completed[key].bestTime, stats.timeSec || 9999)
      : (stats.timeSec || 0),
    kills: Math.max(prog.completed[key]?.kills || 0, stats.kills || 0),
  };
  if (partNum >= prog.unlockedPart && partNum < 12) {
    prog.unlockedPart = partNum + 1;
  }
  prog.lastPlayedId = formatOper707Id(Math.min(12, partNum + 1));
  saveOper707Progress(prog);
  return prog;
}

export function getOper707StatsSummary() {
  const prog = loadOper707Progress();
  let completedCount = 0;
  for (let p = 1; p <= 12; p++) {
    if (prog.completed[formatOper707Id(p)]) completedCount++;
  }
  let continuePart = 1;
  const lastPart = getOper707PartNum(prog.lastPlayedId);
  if (lastPart && lastPart >= 1 && lastPart <= prog.unlockedPart) {
    continuePart = lastPart;
  }
  return {
    completedCount,
    unlockedCount: prog.unlockedPart,
    totalCount: 12,
    percent: Math.round((completedCount / 12) * 100),
    hasHistory: completedCount > 0 || prog.unlockedPart > 1,
    continueId: formatOper707Id(continuePart),
  };
}
