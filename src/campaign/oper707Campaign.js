const OPER707_STORAGE_KEY = 'waleron_oper707_progress';

// Test va sinov uchun Prolog + barcha 12 ta asosiy bob qulfdan ochiq
export const DEV_UNLOCK_ALL_OPER707 = true;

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
    title: 'SARIOSYO–UZUN, 2000',
    subtitle: 'Iyun–Avgust 2000 · Harbiy tayyorgarlik va tog‘ jangi',
    missions: [
      {
        id: 'oper707_prologue',
        legacyId: 100,
        partNum: 0,
        isPrologue: true,
        title: 'SARIOSIYO–UZUN, 2000',
        region: 'Surxondaryo · Sariosiyo garnizoni va Uzun darasi',
        squad: 'Chegara bo‘linmasi · Tarpeda · Siroj Po‘latov',
        briefing: '2000-yil avgust tongi. Sariosiyo garnizonidagi so‘nggi tinch saf ko‘rigi Uzun postiga tushgan favqulodda hujum bilan uziladi. BTR-80AK zirhli kolonnasi olovli tog‘ darasiga kiradi — aynan shu janglar ichida afsonaviy «OPER 707» tug‘iladi.',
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
    subtitle: 'Chegara posti, Chimyon va maxfiy o‘rmon majmuasi',
    missions: [
      {
        id: 'oper707_01',
        legacyId: 101,
        partNum: 1,
        title: 'NOMA’LUM ASKAR',
        region: 'Harbiy kazarma · Janubiy chegara posti',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Tajribaviy razvedka droni chegara yaqinida qurolli harakatni qayd etdi. Mayor Akrom topshirig‘i bilan OPER 707 vertolyotda hududga tushib razvedka va tozalash amaliyotini boshlaydi.',
        time: '07:30',
        theme: 'morning-canyon',
        previewId: 101,
        playable: true,
      },
      {
        id: 'oper707_02',
        legacyId: 102,
        partNum: 2,
        title: 'CHEGARA POSTI',
        region: 'Chuqur mustahkamlangan tog‘ istehkomi',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Qo‘lga kiritilgan ma’lumotlar chegara ortidagi yirik tayanch punktini ko‘rsatmoqda. Merganlar, RPG hisoblari va zirhli texnika himoyasidagi postni egallash zarur.',
        time: '10:45',
        theme: 'heli-strike',
        previewId: 102,
        playable: true,
      },
      {
        id: 'oper707_03',
        legacyId: 103,
        partNum: 3,
        title: 'CHIMYON: MAXFIY XAT',
        region: 'Chimyon qorli tog‘ tizmasi',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Qorli Chimyon tog‘laridagi yashirin boshpanada shubhali qurolli guruh aniqlandi. Glushitelli qurollar bilan yaqinlashib, ularning maqsadini va maxfiy hujjatlarni qo‘lga kiriting.',
        time: '16:20',
        theme: 'snow-pass',
        previewId: 103,
        playable: true,
      },
      {
        id: 'oper707_04',
        legacyId: 104,
        partNum: 4,
        title: 'ARGIDON',
        region: 'Qalin o‘rmondagi maxfiy harbiy majmua va bunker',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Shifrlangan koordinatalar o‘rmon qa’ridagi yashirin harbiy bazaga olib boradi. Yer osti tadqiqot bunkeriga suqilib kirib, o‘ta xavfli ARGIDON tizimini qo‘lga kiriting.',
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
    subtitle: 'Zirhli chiqish, tayyorgarlik va Aeroport operatsiyasi',
    missions: [
      {
        id: 'oper707_05',
        legacyId: 105,
        partNum: 5,
        title: 'O‘RMONDAN CHIQISH',
        region: 'O‘rmon-tog‘ trassasi va Tayanch baza',
        squad: 'OPER 707 · BTR-80AK ekipaji · Mayor Akrom (Baza)',
        briefing: 'Butun o‘rmon garnizoni ta’qibga tushdi. BTR-80AK zirhli mashinasida dushman to‘siqlarini yorib o‘tib, ARGIDONni Mayor Akrom bazasiga omon-eson yetkazing.',
        time: '06:15',
        theme: 'convoy',
        previewId: 105,
        playable: true,
      },
      {
        id: 'oper707_06',
        legacyId: 106,
        partNum: 6,
        title: 'OPER 707 TAYYORGARLIGI',
        region: 'OPER 707 maxsus taktik poligoni',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Guruh markaziy bazada o‘qotar, snayper, RPG, zirhli texnika va aloqa mashg‘ulotlarini o‘taydi. Kutilmaganda shtabdan favqulodda “Kod 707” trevogasi yangraydi.',
        time: '11:00',
        theme: 'modern-base',
        previewId: 106,
        playable: true,
      },
      {
        id: 'oper707_07',
        legacyId: 107,
        partNum: 7,
        title: 'AEROPORT: HUJUM',
        region: 'Xalqaro aeroport tashqi maydoni',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Qurolli terrorchilar xalqaro aeroportga hujum qildi. Tashqi maydonda qamalda qolgan tinch fuqarolarni himoya qilgan holda Terminal bosh eshigigacha yorib boring.',
        time: '14:40',
        theme: 'urban-day',
        previewId: 107,
        playable: true,
      },
      {
        id: 'oper707_08',
        legacyId: 108,
        partNum: 8,
        title: 'AEROPORT: TERMINAL',
        region: 'Xalqaro aeroport yo‘lovchi terminali',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Terminal ichida yo‘lovchilar garovga olingan va uchta portlovchi qurilma faollashtirilgan. Terrorchilarni zararsizlantirib, fuqarolarni ozod qiling va bombalarni o‘chiring.',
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
    subtitle: 'Kompaniya shturmi, tog‘li qishloq va so‘nggi operatsiya',
    missions: [
      {
        id: 'oper707_09',
        legacyId: 109,
        partNum: 9,
        title: 'AZAM KARTEL',
        region: 'Shahar chekkasidagi yirik Kompaniya hududi',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Mayor Akrom transmilliy narkotarmoq yetakchisi Azam Kartelni tiriklayin qo‘lga olish buyrug‘ini berdi. Vertolyotda Kompaniya yaqiniga tushib, dastlabki razvedkani o‘tkazing.',
        time: '19:30',
        theme: 'night-ops',
        previewId: 109,
        playable: true,
      },
      {
        id: 'oper707_10',
        legacyId: 110,
        partNum: 10,
        title: 'MAXFIY KOMPANIYA',
        region: 'Kompaniya markaziy ma’muriy binosi',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Zirhli kirish eshigini portlovchi zaryad bilan ochib bino ichiga kiring. Sobiq harbiy yollanma qo‘riqchilarni yengib, Azam Kartelning yashirin marshrutini qo‘lga kiriting.',
        time: '21:10',
        theme: 'bunker',
        previewId: 110,
        playable: true,
      },
      {
        id: 'oper707_11',
        legacyId: 111,
        partNum: 11,
        title: 'TOG‘LI QISHLOQ',
        region: 'Chekka qoyali tog‘ qishlog‘i',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Razvedka izlari olis tog‘ qishlog‘iga yetaklaydi. Qurolli qo‘riqlash guruhlarini yengib, qishloq bo‘ylab dalillarni to‘plang va Kartel qarorgohini aniqlang.',
        time: '17:50',
        theme: 'sunset-canyon',
        previewId: 111,
        playable: true,
      },
      {
        id: 'oper707_12',
        legacyId: 112,
        partNum: 12,
        title: 'SO‘NGGI OPERATSIYA',
        region: 'Qoyadagi mustahkamlangan qarorgoh',
        squad: 'OPER 707 · Kapitan Ali · Tarpeda · Siroj Po‘latov',
        briefing: 'Azam Kartel o‘zining so‘nggi qarorgohida qamalda qoldi. OPER 707 kampaniyadagi eng og‘ir va hal qiluvchi shturmga kirishadi.',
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
  try {
    localStorage.setItem(OPER707_STORAGE_KEY, JSON.stringify(prog));
  } catch {}
}

export function resetOper707Campaign() {
  const fresh = {
    unlockedPart: DEV_UNLOCK_ALL_OPER707 ? 12 : 0,
    completed: {},
    lastPlayedId: 'oper707_prologue',
  };
  saveOper707Progress(fresh);
  return fresh;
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
    hasHistory: completedCount > 0 || prog.unlockedPart > 0 || !!prog.completed['oper707_prologue'],
    continueId: formatOper707Id(continuePart),
  };
}
