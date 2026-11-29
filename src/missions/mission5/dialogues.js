import { sound } from '../../audio/sound.js';

/**
 * 5-QISM: "ALOQA TUGUNI" — Barcha o'zbekcha harbiy dialoglar va ketma-ket radio uzatish navbati.
 * Qahramonlar: Mayor Akrom (Komandir), Tarpeda (O'yinchi), Kapitan Ali, Siroj Po'latov (OPER 707).
 */
export const M5_DIALOGUES = {
  briefing: [
    {
      speaker: 'Mayor Akrom',
      text: '"Diqqat, OPER 707! Chegara postimiz va strategik Aloqa Tuguni bilan barcha aloqa uzildi."',
      dur: 4.8,
      delay: 200,
    },
    {
      speaker: 'Mayor Akrom',
      text: '"Razvedka ma\'lumotiga ko\'ra, 50 nafarga yaqin qurolli jangarilar guruhi tog\' yo\'li orqali Aloqa Tuguniga hujum boshlagan."',
      dur: 5.4,
      delay: 5200,
    },
    {
      speaker: 'Tarpeda',
      text: '"Tushunarli, o\'rtoq Mayor! OPER 707 yo\'lga chiqishga shay. Aloqa Tugunini qo\'ldan bermaymiz!"',
      dur: 4.6,
      delay: 10900,
    },
  ],

  sector1Prep: [
    {
      speaker: 'Kapitan Ali',
      text: '"Tarpeda, qurol stendidan AK-74, SVD, PKM va RPG-7 ni tekshirib ol. So\'ng mashinaga chiqamiz!"',
      dur: 5.2,
      delay: 300,
    },
    {
      speaker: "Siroj Po'latov",
      text: '"Bugun qizg\'in bo\'ladi, do\'stim! PKM lentalarini g\'amlab oldim — yoningdaman, Tarpeda!"',
      dur: 4.8,
      delay: 5700,
    },
  ],

  sector2Start: [
    {
      speaker: 'Kapitan Ali',
      text: '"Mashinadan tushdik! Oldinda chegara naryadining zirhli yuk mashinasi yonib yotibdi... Ko\'zingizni to\'rt qiling!"',
      dur: 5.2,
      delay: 400,
    },
    {
      speaker: "Siroj Po'latov",
      text: '"Tepadagi daradan o\'q tovushlari eshitilyapti. Qoyalar orasida pistirma bo\'lishi aniq!"',
      dur: 4.6,
      delay: 5800,
    },
  ],

  sector2Ambush: [
    {
      speaker: "Siroj Po'latov",
      text: '"PORTLASH! PISTIRMA! Tarpeda, o\'ng va chap qoyalardan o\'t ochishyapti — panaga!"',
      dur: 4.8,
      delay: 150,
    },
    {
      speaker: 'Kapitan Ali',
      text: '"OPER 707, javob o\'ti oching! Tepadagi merganlarni SVD bilan oling, qolganlarini qisib boramiz!"',
      dur: 5.0,
      delay: 5100,
    },
  ],

  sector3Start: [
    {
      speaker: 'Kapitan Ali',
      text: '"Tog\' yo\'li tozalandi! Oldinda 4-Chegara Posti ko\'rinyapti — bino atrofida jangarilar bor!"',
      dur: 5.0,
      delay: 300,
    },
    {
      speaker: 'Mayor Akrom',
      text: '"Tarpeda, chegara postini tozalab, bino ichidagi harbiy ratsiyadan shtab bilan aloqani tikla!"',
      dur: 5.2,
      delay: 5500,
    },
  ],

  sector3Cleared: [
    {
      speaker: "Siroj Po'latov",
      text: '"Post hovlisi toza! Tarpeda, bino ichiga kirib stoldagi harbiy ratsiyani ishga tushir!"',
      dur: 4.8,
      delay: 250,
    },
  ],

  sector3RadioRestored: [
    {
      speaker: 'Tarpeda',
      text: '"Shtab, bu Tarpeda! 4-Chegara Posti tozalandi, lekin xaritada ularning asosiy kuchi Aloqa Tuguniga yurgani ko\'rinyapti!"',
      dur: 5.4,
      delay: 200,
    },
    {
      speaker: 'Mayor Akrom',
      text: '"Barakalla, Tarpeda! Diqqat: vodiy tomondan katta qurolli guruh sizlarga qarab kelyapti. Mudofaa marrasini egallang!"',
      dur: 5.6,
      delay: 5800,
    },
  ],

  sector4Wave1: [
    {
      speaker: 'Kapitan Ali',
      text: '"OPER 707, mudofaa chizig\'iga! Vodiy bo\'ylab asosiy hujum to\'lqini kelyapti — PKM va RPG-7 ni ishga sol!"',
      dur: 5.4,
      delay: 250,
    },
  ],

  sector4Wave2: [
    {
      speaker: "Siroj Po'latov",
      text: '"Ikkinchi to\'lqin! Qanotlardan aylanib o\'tishmoqchi! Bochkalar yoniga to\'planganini RPG bilan portlat, Tarpeda!"',
      dur: 5.2,
      delay: 250,
    },
    {
      speaker: 'Mayor Akrom',
      text: '"Mahkam turing, yigitlar! Sizlar chegaraning qalqonisiz — bir qadam ham orqaga yo\'q!"',
      dur: 4.8,
      delay: 5600,
    },
  ],

  sector4Wave3: [
    {
      speaker: 'Kapitan Ali',
      text: '"Uchinchi to\'lqin! Tepadagi toshlar ortida snayperlar ko\'rinyapti — oxirgi zarbani bering!"',
      dur: 5.0,
      delay: 250,
    },
  ],

  sector5Start: [
    {
      speaker: 'Mayor Akrom',
      text: '"Asosiy hujum sindirildi! Endi tezda tepalikdagi Strategik Aloqa Tuguniga ko\'tariling — minora xavf ostida!"',
      dur: 5.5,
      delay: 300,
    },
    {
      speaker: 'Kapitan Ali',
      text: '"Aloqa minorasi ko\'rinyapti! Hovlidagi guruhni yo\'q qilib, dizel generator va kommutatorni tiklaymiz!"',
      dur: 5.2,
      delay: 6000,
    },
  ],

  sector5SirojWounded: [
    {
      speaker: 'Kapitan Ali',
      text: '"SIROJ! Oskolka tegdi! Tarpeda, Siroj yaralandi — uni panaga oldim!"',
      dur: 4.4,
      delay: 150,
    },
    {
      speaker: 'Tarpeda',
      text: '"Siroj, chida birodar! Hozir yoningga o\'taman!"',
      dur: 3.6,
      delay: 4700,
    },
    {
      speaker: "Siroj Po'latov",
      text: '"Men yaxshiman, Tarpeda. Vazifani davom ettir! Aloqa Tugunini ularga topshirib qo\'yma!"',
      dur: 5.4,
      delay: 8500,
    },
  ],

  sector5GeneratorReady: [
    {
      speaker: 'Kapitan Ali',
      text: '"Hovli tozalandi! Tarpeda, dizel generatorni va Radio Markazi kommutatorini [E] bilan ishga tushir!"',
      dur: 5.2,
      delay: 250,
    },
  ],

  sector6Start: [
    {
      speaker: 'Tarpeda',
      text: '"Shtab! Aloqa Tuguni quvvati tiklandi, uzatkich ishlayapti!"',
      dur: 4.0,
      delay: 200,
    },
    {
      speaker: 'Mayor Akrom',
      text: '"Signal keldi! Tong otguncha yana bir necha daqiqa chidang — dushmanning so\'nggi guruhi minoraga tashlanmoqda!"',
      dur: 5.6,
      delay: 4400,
    },
  ],

  sector6Wave2: [
    {
      speaker: 'Kapitan Ali',
      text: '"Tog\' ortidan tong otyapti! Oxirgi guruh kelyapti, Tarpeda — minorani himoya qil!"',
      dur: 4.8,
      delay: 200,
    },
  ],
};

export class RadioQueue {
  constructor(hud) {
    this.hud = hud;
    this.timers = [];
  }

  play(sequence) {
    this.clear();
    for (const item of sequence) {
      const id = setTimeout(() => {
        if (item.mystery) sound.mysteryStatic();
        this.hud.showRadio(item.speaker, item.text, item.dur || 4.8);
      }, item.delay || 0);
      this.timers.push(id);
    }
  }

  schedule(delayMs, fn) {
    const id = setTimeout(fn, delayMs);
    this.timers.push(id);
    return id;
  }

  clear() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
