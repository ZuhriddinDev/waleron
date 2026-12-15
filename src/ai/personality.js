import { StateMachine, State } from 'yuka';

const clamp = n => Math.min(1, Math.max(0, n));
class Mood extends State {
  constructor(pace) { super(); this.pace = pace; }
  enter(m) { m.pace = this.pace; }
}
const moods = { calm: new Mood(1), anxious: new Mood(0.8), tired: new Mood(0.55), resting: new Mood(0) };

export class Personality {
  constructor() {
    this.courage = 0.25 + Math.random() * 0.7;
    this.stamina = 0.7 + Math.random() * 0.6;
    this.social = Math.random();
    this.fear = this.fatigue = this.rest = 0;
    this.morale = 0.8;
    this.memory = [];
    this.fsm = new StateMachine(this);
    for (const key in moods) this.fsm.add(key, moods[key]);
    this.change('calm');
  }
  change(key) {
    if (this.mood === key) return;
    this.mood = key;
    this.fsm.changeTo(key);
  }
  remember(event) {
    if (this.memory.at(-1) === event) return;
    if (this.memory.length === 6) this.memory.shift();
    this.memory.push(event);
  }
  update(actor, dt, weather) {
    const hurt = actor.wounded || actor.hp < this.hp;
    this.hp = actor.hp;
    if (hurt && !this.hurt) {
      this.remember('hurt');
      this.fear = clamp(this.fear + 0.9 - this.courage * 0.45);
    }
    this.hurt = hurt;
    if (weather !== 'clear') this.remember(weather);
    const stressed = weather === 'dust' || actor.suppressedTimer > 0;
    this.fear = clamp(this.fear + dt * (stressed ? (1 - this.courage) * 0.21 : -0.045));
    const moving = actor.vel && actor.vel.x ** 2 + actor.vel.z ** 2 > 0.4;
    this.fatigue = clamp(this.fatigue + dt * (moving ? 0.023 / this.stamina : -0.065));
    const support = this.memory.includes('support') ? 0.12 : 0;
    this.morale = clamp(0.6 + this.courage * 0.35 + support - this.fear * 0.6 - this.fatigue * 0.25);
    this.rest = Math.max(0, this.rest - dt);
    if (actor.state === 'PATROL' && this.fatigue > 0.82 && !this.rest) this.rest = 4;
    this.change(this.rest && actor.state === 'PATROL' ? 'resting' :
      this.morale < 0.48 ? 'anxious' : this.fatigue > 0.64 ? 'tired' : 'calm');
  }
}

export class Conversation {
  constructor() { this.wait = 12; }
  update(dt, members, weather, hud, player) {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 3;
    const nearby = members.filter(m => m.mind && !m.wounded && m.pos.distanceToSquared(player.pos) < 225);
    if (this.reply) {
      if (nearby.includes(this.reply.actor)) hud.showToast(this.reply.actor.name + ' — ' + this.reply.line);
      this.reply = null;
      this.wait = 36;
      return;
    }
    if (nearby.length < 2) return;
    const a = nearby[Math.floor(Math.random() * nearby.length)];
    const b = nearby.find(m => m !== a);
    const m = a.mind;
    const topic = m.mood === 'anxious' ? 'fear' : m.fatigue > 0.6 ? 'tired' :
      weather !== 'clear' ? weather : m.memory.includes('rain') ? 'wet' : 'home';
    if (m.lastTopic === topic || Math.random() > 0.4 + m.social) return;
    const [line, answer] = {
      rain: ["Yomg‘ir kuchayib ketdi.", "Ha, kiyimim jiqqa ho‘l bo‘ldi."],
      wet: ["Yomg‘ir tindi, nihoyat.", "Oyoq osti hali sirpanchiq."],
      dust: ["Ko‘zimga qum kirib ketdi.", "Menda ham. Shamol bosilsa edi."],
      fear: ["Yuragim hali ham tez uryapti.", "Yoningdaman, do‘stim. Chuqur nafas ol."],
      tired: ["Oyoqlarim toladi.", "Menda ham. Bir oz sabr qil."],
      home: ["Uyga qaytsang, avval nima qilasan?", "Onamni quchoqlayman."]
    }[topic];
    m.lastTopic = topic;
    m.remember('support');
    hud.showToast(a.name + ' — ' + line);
    this.reply = {actor:b, line:answer};
  }
}
