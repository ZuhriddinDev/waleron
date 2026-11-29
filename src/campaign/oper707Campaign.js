const OPER707_STORAGE_KEY = 'waleron_oper707_progress';

// Test va sinov uchun Prolog + barcha 12 ta asosiy bob qulfdan ochiq
export const DEV_UNLOCK_ALL_OPER707 = import.meta.env?.DEV === true && import.meta.env.VITE_UNLOCK_OPER707 === 'true';

export function formatOper707Id(partNum) {
  const num = Number(partNum);
  if (num === 0) return 'oper707_prologue';
  const n = Math.max(1, Math.min(12, num || 1));
  return `oper707_${String(n).padStart(2, '0')}`;
}

export function getOper707PartNum(id) {
  if (id === 'oper707_prologue' || id === 'oper707_00' || id === 100 || id === '100') return 0;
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
 * WALERON — Alohida Kinematik Prolog + 12 Bobli Yagona Asosiy Kampaniya Ro'yxati.
 * Prolog 1-bob hisoblanmaydi (partNum = 0, PROLOG). Asosiy kampaniya 01..12 boblardan iborat.
 */
export const OPER707_CHAPTERS = [
  {
    id: 0,
    code: 'PROLOG',
    title: 'SARIOSIYO YO‘LI',
    subtitle: 'Iyun–Avgust 2000 · Harbiy tayyorgarlik va Sariosiyo tog‘ jangi',
    missions: [
      {
        id: 'oper707_prologue',
        legacyId: 100,
        partNum: 0,
        briefing: 'Harbiy tayyorgarlikdan o‘ting va Sariosiyo hamda Uzun voqealarida safdoshlaringiz bilan oldinga siljing.',
        isPrologue: true,
        title: 'Sariosiyo yo‘li',
        region: 'Surxondaryo, Sariosiyo va Uzun · Yoz 2000',
        time: '06:00',
        theme: 'bootcamp',
        previewId: 100,
        playable: true,
      },
    ],
  },
  {
    id: 1,
    code: 'I-QISM',
    title: 'CHEGARA VA ARGIDON',
    subtitle: 'Sariosiyo chegarasi, Chimyon va maxfiy o‘rmon majmuasi',
    missions: [
      {
        id: 'oper707_01',
        legacyId: 101,
        partNum: 1,
        briefing: 'Shtabda topshiriq oling, vertolyotda chegaraga tushing va razvedka ma’lumotlarini qo‘lga kiriting.',
        title: 'Noma’lum askar',
        region: 'Harbiy kazarma va chegara posti',
        time: '07:30',
        theme: 'morning-canyon',
        previewId: 101,
        playable: true,
      },
      {
        id: 'oper707_02',
        legacyId: 102,
        partNum: 2,
        briefing: 'Mustahkamlangan chegara postini to‘liq tozalang va hududni nazoratga oling.',
        title: 'Chegara posti',
        region: 'Chuqur chegara istehkomi',
        time: '10:45',
        theme: 'heli-strike',
        previewId: 102,
        playable: true,
      },
      {
        id: 'oper707_03',
        legacyId: 103,
        partNum: 3,
        briefing: 'Yashirin boshpanaga shovqinsiz yaqinlashing, vaziyatni aniqlang va dalillarni qo‘lga kiriting.',
        title: 'Chimyon: Maxfiy xat',
        region: 'Chimyon qorli tog‘lari',
        time: '16:20',
        theme: 'snow-pass',
        previewId: 103,
        playable: true,
      },
      {
        id: 'oper707_04',
        legacyId: 104,
        partNum: 4,
        briefing: 'O‘rmon orqali bazaga suqilib kiring, yer osti bunkeridan ARGIDONni oling va qochib chiqing.',
        title: 'ARGIDON',
        region: 'Yashirin o‘rmon harbiy bazasi va bunker',
        time: '22:15',
        theme: 'night-ops',
        previewId: 104,
        playable: true,
      },
    ],
  },
  {
    id: 2,
    code: 'II-QISM',
    title: 'KOD 707 VA AEROPORT',
    subtitle: 'Zirhli qochish, OPER 707 mashg‘uloti va Aeroport operatsiyasi',
    missions: [
      {
        id: 'oper707_05',
        legacyId: 105,
        partNum: 5,
        briefing: 'BTRda ta’qibchilarni yorib o‘ting, bazada dushmanni tor-mor eting va ARGIDONni Mayor Akromga topshiring.',
        title: 'O‘rmondan qochish',
        region: 'O‘rmon-tog‘ trassasi va Harbiy baza',
        time: '06:15',
        theme: 'convoy',
        previewId: 105,
        playable: true,
      },
      {
        id: 'oper707_06',
        legacyId: 106,
        partNum: 6,
        briefing: 'Barcha jangovar tayyorgarlik bosqichlarini bajaring va doimiy shaylikni saqlang.',
        title: 'OPER 707 tayyorgarligi',
        region: 'OPER 707 maxsus o‘quv bazasi',
        time: '11:00',
        theme: 'modern-base',
        previewId: 106,
        playable: true,
      },
      {
        id: 'oper707_07',
        legacyId: 107,
        partNum: 7,
        briefing: 'Fuqarolarni himoya qilgan holda terrorchilarni yo‘q qiling va Terminal eshigiga yetib boring.',
        title: 'Aeroport hujumi',
        region: 'Xalqaro aeroport tashqi hududi',
        time: '14:40',
        theme: 'urban-day',
        previewId: 107,
        playable: true,
      },
      {
        id: 'oper707_08',
        legacyId: 108,
        partNum: 8,
        briefing: 'Terrorchilarni yo‘q qiling, fuqarolarni ozod eting va 3 ta bombani zararsizlantiring.',
        title: 'Terminal ichida',
        region: 'Aeroport yo‘lovchi terminali',
        time: '15:15',
        theme: 'hostage',
        previewId: 108,
        playable: true,
      },
    ],
  },
  {
    id: 3,
    code: 'III-QISM',
    title: 'AZAM KARTEL IZIDAN',
    subtitle: 'Kompaniya shturmi, tog‘ qishlog‘i va so‘nggi operatsiya',
    missions: [
      {
        id: 'oper707_09',
        legacyId: 109,
        partNum: 9,
        briefing: 'Vertolyotda tushing, Kompaniyani tekshiring va Azam Kartelni tiriklayin ushlang.',
        title: 'Azam Kartel',
        region: 'Shahar chekkasidagi yirik Kompaniya',
        time: '19:30',
        theme: 'night-ops',
        previewId: 109,
        playable: true,
      },
      {
        id: 'oper707_10',
        legacyId: 110,
        partNum: 10,
        briefing: 'Bino ichidagi sobiq harbiy jangchilarni yengib, Azam Kartelning yashirin manzilini aniqlang.',
        title: 'Kompaniya',
        region: 'Kompaniya markaziy binosi (CQB)',
        time: '21:10',
        theme: 'bunker',
        previewId: 110,
        playable: true,
      },
      {
        id: 'oper707_11',
        legacyId: 111,
        partNum: 11,
        briefing: 'Qishloq bo‘ylab izlarni tekshiring, qurolli guruhlarni yenging va Azam Kartel qarorgohini toping.',
        title: 'Tog‘ qishlog‘i',
        region: 'Chekka qoyali tog‘ qishlog‘i',
        time: '17:50',
        theme: 'sunset-canyon',
        previewId: 111,
        playable: true,
      },
      {
        id: 'oper707_12',
        legacyId: 112,
        partNum: 12,
        briefing: 'Qarorgohga bostirib kiring, barcha qarshilikni sindiring va Azam Kartelga chek qo‘ying.',
        title: 'So‘nggi operatsiya',
        region: 'Azam Kartel tog‘ qarorgohi',
        time: '05:45',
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
        unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : 0,
        completed: {},
        lastPlayedId: 'oper707_prologue',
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
    const normLast = isOper707MissionId(rawLast) ? normalizeOper707Id(rawLast) : 'oper707_prologue';

    return {
      unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : Math.max(0, Math.min(12, Number.isNaN(up) ? 0 : up)),
      completed: migratedCompleted,
      lastPlayedId: normLast,
    };
  } catch {
    return {
      unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : 0,
      completed: {},
      lastPlayedId: 'oper707_prologue',
    };
  }
}

export function saveOper707Progress(prog) {
  if (DEV_UNLOCK_ALL_OPER707) return;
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
  const rawPart = getOper707PartNum(missionId);
  const partNum = rawPart === null ? 1 : rawPart;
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
  let continuePart = 0;
  const lastPart = getOper707PartNum(prog.lastPlayedId);
  if (lastPart !== null && lastPart >= 0 && lastPart <= prog.unlockedPart) {
    continuePart = lastPart;
  }
  return {
    completedCount,
    unlockedCount: prog.unlockedPart,
    totalCount: 12,
    percent: Math.round((completedCount / 12) * 100),
    hasHistory: completedCount > 0 || lastPart > 0 || !!prog.completed['oper707_prologue'],
    continueId: formatOper707Id(continuePart),
  };
}
