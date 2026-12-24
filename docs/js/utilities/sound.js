import { settings } from '../state/saves.js';

// Browsers won't make a sound until somebody has touched something, so
// anything asked for before then waits (music) or is let go (everything else).

const SFX = new Set(`axe bat-hit bat bell bite boar-die boar-hit cavein chest choose claws club coins dark drake-die drake-hit
  fanfare fist flame goblin-die goblin-hit growl gryphon-die gryphon-hit heal hiss-die hiss-hit hiss holy hooves horn
  human-die human-hit knife lich-die lich-hit lightning mermen-die mermen-hit miss1 miss2 miss3 move naga-die naga-hit
  note ogre-die ogre-hit orc-die orc-hit potion ship shriek skeleton-die skeleton-hit splash squishy stone sword throw
  troll-die troll-hit wail wolf-die wolf-hit wose-die wose-hit yeti-die yeti-hit you-hit1 you-hit2 zombie-die zombie-hit`.split(/\s+/));

const path = file => new URL(`../../audio/${file}`, import.meta.url).href;

class SoundManager {
  constructor() {
    this.context = null;
    this.buffers = new Map();
    this.players = [];
    this.track = null; // whichever player has the tune
    this.wanted = null;
    addEventListener('visibilitychange', () => {
      if (document.hidden) this.track?.element.pause();
      else this.resume();
    });
  }

  /** Call this from inside a click, a tap or a key press. Nothing can be heard until then. */
  unlock() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.context = new Context();
      this.volume = this.context.createGain();
      this.volume.connect(this.context.destination);
      this.players = [new Player(this.context), new Player(this.context)];
      this.adjust();
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
    for (const player of this.players) if (!player.name) player.element.load(); // a tap for each of them
    if (this.wanted) this.music(this.wanted);
    this.resume();
  }

  /** How loud the music should be. */
  get level() { return settings.muted ? 0 : settings.music * 0.7; }

  /** Take up any change to the settings. */
  adjust() {
    if (this.volume) this.volume.gain.value = settings.muted ? 0 : settings.sound;
    if (!this.track) return;
    this.track.settle(this.level);
    if (this.level) this.resume();
    else this.track.element.pause();
  }

  /** Pick the tune up where it was, unless that was the end of it. */
  resume() {
    const { track } = this;
    if (!track || !this.level || document.hidden || track.element.ended || !track.element.paused) return;
    track.element.play().then(() => { if (this.track === track) track.fade(this.level, 1600); }).catch(() => {});
  }

  async play(name, { volume = 1, rate = 1, after = 0 } = {}) {
    if (!name || !SFX.has(name) || !this.context || settings.muted || !settings.sound) return;
    const { context } = this;
    const asked = context.currentTime;
    try {
      if (!this.buffers.has(name)) {
        this.buffers.set(name, fetch(path(`sfx/${name}.mp3`)).then(response => response.arrayBuffer()).then(data => context.decodeAudioData(data)));
      }
      const buffer = await this.buffers.get(name);
      if (context.currentTime - asked > 1.5) return; // too late to be worth hearing
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
      gain.gain.value = volume;
      source.connect(gain).connect(this.volume);
      source.start(context.currentTime + after);
    } catch {
      this.buffers.delete(name);
    }
  }

  /** Whichever of these there is a recording of. */
  either(...names) { return names.find(name => SFX.has(name)); }

  music(name) {
    this.wanted = name;
    if (!this.context || this.track?.name === name) return;
    this.track?.fade(0);
    this.track = null;
    if (!name) return;
    // The other player may well have this one in it still, from before the fight.
    this.players.reverse();
    this.track = this.players[0];
    this.track.hold(name);
    this.resume();
  }
}

/**
 * There are two of these, so that one tune can fade out under the next. They're
 * made once, inside the first tap, and kept, because a phone won't let a new one
 * start without a tap of its own.
 */
class Player {
  constructor(context) {
    this.name = null;
    this.element = new Audio();
    this.element.volume = 0;
    // An iPhone leaves an element's volume to the buttons on its side, and
    // says it's 1 whatever you do. There, the tune goes by way of a gain.
    if (this.element.volume !== 0) {
      this.gain = context.createGain();
      this.gain.gain.value = 0;
      context.createMediaElementSource(this.element).connect(this.gain).connect(context.destination);
    }
  }

  get volume() { return this.gain ? this.gain.gain.value : this.element.volume; }

  set volume(value) { if (this.gain) this.gain.gain.value = value; else this.element.volume = value; }

  /** Have this tune ready, from the beginning unless it was stopped partway. */
  hold(name) {
    this.settle(0);
    if (this.name === name && !this.element.ended) return;
    this.name = name;
    this.element.src = path(`music/${name}.mp3`);
    this.element.loop = !['ascension', 'defeat'].includes(name);
  }

  /** Be this loud, now. */
  settle(volume) {
    clearInterval(this.fading);
    this.volume = volume;
  }

  fade(to, over = 900) {
    clearInterval(this.fading);
    const from = this.volume;
    const start = performance.now();
    this.fading = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / over);
      this.volume = from + (to - from) * t;
      if (t < 1) return;
      clearInterval(this.fading);
      if (!to) this.element.pause();
    }, 50);
  }
}

export const sound = new SoundManager();

/** What a creature sounds like when it's hit, or dies, or gets hold of you. */
export const voice = (kind, what) => ({
  hit: sound.either(`${kind.sound}-hit`, kind.sound),
  die: sound.either(`${kind.sound}-die`, `${kind.sound}-hit`, kind.sound),
  attack: sound.either(kind.hit, kind.sound)
}[what]);
