import { calm } from '../utilities/dom.js';

// A little movement in the air, to suit the scene. Never much.

const KINDS = {
  snow: { n: 70, size: [1, 3], speed: [18, 46], drift: 22, colour: '255,255,255', alpha: [0.25, 0.8] },
  embers: { n: 34, size: [1, 2.6], speed: [-52, -18], drift: 26, colour: '255,150,90', alpha: [0.2, 0.9], flicker: true },
  motes: { n: 26, size: [0.8, 2], speed: [-7, 7], drift: 14, colour: '255,236,190', alpha: [0.08, 0.4], flicker: true },
  spores: { n: 34, size: [0.8, 2.4], speed: [-10, 5], drift: 16, colour: '190,240,170', alpha: [0.1, 0.5], flicker: true },
  dust: { n: 40, size: [0.6, 1.8], speed: [2, 10], drift: 60, wind: 60, colour: '236,212,170', alpha: [0.08, 0.35] },
  spray: { n: 44, size: [0.6, 2], speed: [14, 60], drift: 30, wind: -90, colour: '214,226,255', alpha: [0.1, 0.45] },
  petals: { n: 16, size: [2, 3.6], speed: [16, 34], drift: 40, colour: '255,120,150', alpha: [0.3, 0.7] }
};

const FITTING = {
  snow: 'snow', dungeon: 'embers', marsh: 'spores', jungle: 'spores', rainforest: 'spores', forest: 'motes', taiga: 'motes',
  grassland: 'motes', river: 'motes', lake: 'motes', harvest: 'motes', shrubland: 'motes', coast: 'motes', mountain: 'motes',
  desert: 'dust', steppe: 'dust', battlefield: 'dust', ocean: 'spray', voyage: 'spray', statue: 'petals', title: 'motes'
};

export class Weather {
  constructor(canvas) {
    this.canvas = canvas;
    this.kind = null;
    this.bits = [];
    addEventListener('resize', () => this.fit());
    this.fit();
  }

  fit() {
    this.canvas.width = Math.ceil(innerWidth / 1.5);
    this.canvas.height = Math.ceil(innerHeight / 1.5);
  }

  become(scene) {
    const kind = calm() ? null : KINDS[FITTING[scene]] || null;
    if (kind === this.kind) return;
    this.kind = kind;
    const { width, height } = this.canvas;
    const share = Math.min(1, innerWidth / 1300);
    const between = ([a, b]) => a + (b - a) * Math.random();
    this.bits = kind ? Array.from({ length: Math.round(kind.n * share) }, () => ({
      x: Math.random() * width, y: Math.random() * height, r: between(kind.size), v: between(kind.speed), a: between(kind.alpha), t: Math.random() * 10
    })) : [];
    if (!kind) { this.canvas.getContext('2d').clearRect(0, 0, width, height); return; }
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(now => this.step(now)); }
  }

  step(now) {
    if (!this.kind) { this.running = false; return; }
    const elapsed = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const { width, height } = this.canvas;
    const context = this.canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    for (const bit of this.bits) {
      bit.t += elapsed;
      bit.y += bit.v * elapsed;
      bit.x += (Math.sin(bit.t * 0.7) * this.kind.drift + (this.kind.wind || 0)) * elapsed;
      if (bit.y > height + 4) bit.y = -4; else if (bit.y < -4) bit.y = height + 4;
      if (bit.x > width + 4) bit.x = -4; else if (bit.x < -4) bit.x = width + 4;
      const alpha = this.kind.flicker ? bit.a * (0.55 + 0.45 * Math.sin(bit.t * 2.3)) : bit.a;
      context.fillStyle = `rgba(${this.kind.colour},${alpha.toFixed(3)})`;
      context.beginPath();
      context.arc(bit.x, bit.y, bit.r, 0, 6.283);
      context.fill();
    }
    requestAnimationFrame(next => this.step(next));
  }
}
