import { h, calm } from '../utilities/dom.js';
import { MAP_SIZE, GRID, CELL } from '../utilities/island.js';
import { contours } from '../utilities/map_painter.js';
import { clamp, lerp } from '../utilities/noise.js';
import { isSea } from '../concepts/biome.js';

// The map, and everything that gets marked on it. It draws itself only when
// something has changed.

const SEA = '#3c3c70';
const NIGHT = '#14121f';
const YELLOW = '#ffd972';
const WHITE = '#ffffff';
const GRAY = '#cfc8dc';
const RUBY = '#ff4d6d';

export class MapView {
  constructor(world, painting) {
    this.world = world;
    this.canvas = h('canvas.map', { tabindex: '-1', 'aria-hidden': 'true' });
    this.pictures = shrink(painting);
    this.x = MAP_SIZE / 2;
    this.y = MAP_SIZE / 2;
    this.scale = 0.3;
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 };
    this.marks = [];      // places to draw, see mark()
    this.shade = null;
    this.edge = [];
    this.route = null;
    this.walker = null;
    this.widths = new Map();
    this.pointers = new Map();
    this.listen();
    this.sized = new ResizeObserver(() => this.fit());
    this.sized.observe(this.canvas);
  }

  // ---- where you're looking ----

  fit() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (this.canvas.width === Math.round(width * ratio) && this.canvas.height === Math.round(height * ratio)) return;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.big = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // everything's drawn larger in a large window
    this.widths.clear();
    this.settle();
    this.draw();
  }

  get least() { return Math.min(this.width, this.height) / MAP_SIZE * 0.92; }

  get most() { return 1.9; }

  settle() {
    this.scale = clamp(this.scale, this.least, this.most);
    const slack = 420;
    this.x = clamp(this.x, -slack, MAP_SIZE + slack);
    this.y = clamp(this.y, -slack, MAP_SIZE + slack);
  }

  /** The middle of whatever isn't covered up. */
  get middle() {
    const { left, right, top, bottom } = this.insets;
    return [left + (this.width - left - right) / 2, top + (this.height - top - bottom) / 2];
  }

  toScreen(x, y) {
    const [mx, my] = this.middle;
    return [(x - this.x) * this.scale + mx, (y - this.y) * this.scale + my];
  }

  toMap(px, py) {
    const [mx, my] = this.middle;
    return [(px - mx) / this.scale + this.x, (py - my) / this.scale + this.y];
  }

  /** Glide to a spot. */
  fly(x, y, scale = this.scale, ms = 600) {
    this.flight = null;
    scale = clamp(scale, this.least || 0.1, this.most);
    if (calm() || !ms || !this.width) { Object.assign(this, { x, y, scale }); this.settle?.(); this.draw(); return Promise.resolve(); }
    const from = { x: this.x, y: this.y, scale: this.scale };
    const start = performance.now();
    return new Promise(resolve => {
      const flight = this.flight = now => {
        if (this.flight !== flight) { resolve(); return; }
        const t = clamp((now - start) / ms, 0, 1);
        const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        this.scale = Math.exp(lerp(Math.log(from.scale), Math.log(scale), e));
        this.x = lerp(from.x, x, e);
        this.y = lerp(from.y, y, e);
        this.draw();
        if (t < 1) requestAnimationFrame(flight); else { this.flight = null; resolve(); }
      };
      requestAnimationFrame(flight);
    });
  }

  /** Fit a list of [x, y] on the screen. */
  frame(points, { ms = 600, most = 0.9, margin = 90 } = {}) {
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const { insets } = this;
    const room = [Math.max(80, this.width - insets.left - insets.right - margin * 2), Math.max(80, this.height - insets.top - insets.bottom - margin * 2)];
    const scale = Math.min(most, room[0] / Math.max(1, right - left), room[1] / Math.max(1, bottom - top));
    return this.fly((left + right) / 2, (top + bottom) / 2, scale, ms);
  }

  zoom(by, px, py) {
    this.flight = null;
    const [mx, my] = this.middle;
    const at = [px ?? mx, py ?? my];
    const [x, y] = this.toMap(...at);
    this.scale = clamp(this.scale * by, this.least, this.most);
    this.x = x - (at[0] - mx) / this.scale;
    this.y = y - (at[1] - my) / this.scale;
    this.settle();
    this.draw();
  }

  // ---- hands ----

  listen() {
    const { canvas } = this;
    const at = event => { const box = canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
    canvas.addEventListener('pointerdown', event => {
      canvas.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, at(event));
      this.flight = null;
      if (this.pointers.size === 1) { this.pressed = { moved: 0 }; this.fling = null; }
      if (this.pointers.size === 2) this.pressed = null;
    });
    canvas.addEventListener('pointermove', event => {
      const now = at(event);
      const was = this.pointers.get(event.pointerId);
      if (!was) { if (event.pointerType === 'mouse') this.hoverAt(now); return; }
      if (this.pointers.size === 1) {
        const dx = now[0] - was[0];
        const dy = now[1] - was[1];
        if (this.pressed) this.pressed.moved += Math.abs(dx) + Math.abs(dy);
        if (!this.pressed || this.pressed.moved > 5) { this.x -= dx / this.scale; this.y -= dy / this.scale; this.fling = [dx, dy, performance.now()]; this.settle(); this.draw(); }
      } else {
        const [a, b] = [...this.pointers.values()];
        const before = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        this.pointers.set(event.pointerId, now);
        const [c, d] = [...this.pointers.values()];
        const after = Math.hypot(c[0] - d[0], c[1] - d[1]);
        this.x -= ((c[0] + d[0]) / 2 - middle[0]) / this.scale;
        this.y -= ((c[1] + d[1]) / 2 - middle[1]) / this.scale;
        this.zoom(after / Math.max(1, before), (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
      }
      this.pointers.set(event.pointerId, now);
    });
    const up = event => {
      const point = this.pointers.get(event.pointerId);
      this.pointers.delete(event.pointerId);
      const still = event.type === 'pointerup' && this.pressed?.moved <= 5;
      this.tapped = still && point ? { point, within: event.pointerType === 'mouse' ? 22 : 34 } : null;
      if (!still && this.fling && performance.now() - this.fling[2] < 60 && !calm()) this.coast(this.fling);
      this.pressed = null;
    };
    // Picking waits for the click. Any sooner, and whatever the pick puts up could be there in time to be clicked itself.
    canvas.addEventListener('click', () => {
      if (!this.tapped) return;
      const { point, within } = this.tapped;
      const last = this.lastPick;
      // Twice in one spot means the same place both times, even if the map has moved on under your finger.
      const again = Boolean(last) && performance.now() - last.when < 420 && Math.hypot(point[0] - last.point[0], point[1] - last.point[1]) < 24;
      const place = again ? last.place : this.placeAt(point, within);
      this.tapped = null;
      this.lastPick = place && { place, point, when: performance.now() };
      if (place) this.onPick?.(place, again);
    });
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      this.zoom(Math.exp(-clamp(event.deltaY * (event.deltaMode ? 24 : 1), -240, 240) * 0.0016), ...at(event));
    }, { passive: false });
  }

  coast([dx, dy]) {
    const flight = this.flight = () => {
      if (this.flight !== flight) return;
      dx *= 0.93;
      dy *= 0.93;
      this.x -= dx / this.scale;
      this.y -= dy / this.scale;
      this.settle();
      this.draw();
      if (Math.abs(dx) + Math.abs(dy) > 0.4) requestAnimationFrame(flight); else this.flight = null;
    };
    requestAnimationFrame(flight);
  }

  hoverAt(point) {
    const place = this.placeAt(point, 18);
    this.canvas.style.cursor = place ? 'pointer' : '';
    if (place === this.hovered) return;
    this.hovered = place;
    this.draw();
  }

  placeAt([px, py], within) {
    let best = null;
    let least = within;
    for (const mark of this.marks) {
      const [x, y] = this.toScreen(mark.place.x, mark.place.y);
      let d = Math.hypot(x - px, y - py);
      const box = this.boxes?.get(mark.place);
      if (box && px > box[0] - 3 && px < box[2] + 3 && py > box[1] - 3 && py < box[3] + 3) d = Math.min(d, 8);
      if (d < least) { least = d; best = mark.place; }
    }
    return best;
  }

  // ---- what's on it ----

  /** @param {{place, state, size, tag?, tagKind?, alert?, suspect?, gate?, visited?}[]} marks */
  mark(marks) { this.marks = marks; this.placed = null; this.draw(); }

  select(place) { this.selected = place; this.placed = null; this.draw(); }

  /** Darken whatever's too far to get to in one go, and rule a line around the rest. */
  reachTo(reach, limit) {
    const { grid } = this.world.island;
    const field = new Float32Array(GRID * GRID);
    const known = new Uint8Array(GRID * GRID);
    for (let c = 0; c < field.length; c++) if (!isSea(grid[c])) { known[c] = 1; field[c] = reach && reach.cost[c] <= limit ? 1 : 0; }
    for (let pass = 1; pass <= 7; pass++) {
      for (let c = GRID; c < field.length - GRID; c++) {
        if (known[c]) continue;
        for (const n of [c - 1, c + 1, c - GRID, c + GRID]) if (known[n] && known[n] <= pass) { known[c] = pass + 1; field[c] = field[n]; break; }
      }
    }
    const soft = blur(blur(field));
    this.edge = contours(soft, GRID, 0.5).filter(line => line.length > 5);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = GRID;
    const context = canvas.getContext('2d');
    const image = context.createImageData(GRID, GRID);
    for (let c = 0; c < field.length; c++) {
      image.data[c * 4] = 20; image.data[c * 4 + 1] = 18; image.data[c * 4 + 2] = 31;
      image.data[c * 4 + 3] = isSea(grid[c]) ? 26 : 138 * (1 - soft[c]);
    }
    context.putImageData(image, 0, 0);
    this.shade = canvas;
    this.draw();
  }

  draw() {
    if (this.waiting || !this.width) return;
    this.waiting = true;
    requestAnimationFrame(() => { this.waiting = false; this.paint(); });
  }

  paint() {
    const { canvas, ratio, scale } = this;
    if (!canvas.isConnected) return;
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = SEA;
    context.fillRect(0, 0, this.width, this.height);
    const [left, top] = this.toScreen(0, 0);
    const side = MAP_SIZE * scale;
    // Whichever copy of the painting is nearest the right size.
    const wanted = side * ratio;
    const picture = this.pictures.find(copy => copy.width >= wanted * 0.8) || this.pictures.at(-1);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    // Draw only the part that shows.
    const k = picture.width / side;
    const sx = Math.max(0, -left);
    const sy = Math.max(0, -top);
    const ex = Math.min(side, this.width - left);
    const ey = Math.min(side, this.height - top);
    if (ex > sx && ey > sy) {
      context.drawImage(picture, sx * k, sy * k, (ex - sx) * k, (ey - sy) * k, left + sx, top + sy, ex - sx, ey - sy);
      if (this.shade) context.drawImage(this.shade, sx / side * GRID, sy / side * GRID, (ex - sx) / side * GRID, (ey - sy) / side * GRID, left + sx, top + sy, ex - sx, ey - sy);
    }
    this.drawEdge(context);
    this.drawRoute(context);
    this.drawMarks(context);
    if (this.walker) this.drawWalker(context);
  }

  drawEdge(context) {
    if (!this.edge.length || this.walker) return;
    const { grid } = this.world.island;
    context.beginPath();
    for (const line of this.edge) {
      let down = false;
      for (const [x, y] of line) {
        const dry = !isSea(grid[Math.min(GRID - 1, Math.floor(y / CELL)) * GRID + Math.min(GRID - 1, Math.floor(x / CELL))]);
        const [px, py] = this.toScreen(x, y);
        if (dry && down) context.lineTo(px, py); else if (dry) context.moveTo(px, py);
        down = dry;
      }
    }
    context.strokeStyle = 'rgba(255, 243, 214, .75)';
    context.lineWidth = 1.6;
    context.setLineDash([1, 6]);
    context.lineCap = 'round';
    context.stroke();
    context.setLineDash([]);
  }

  drawRoute(context) {
    if (!this.route) return;
    const { path, bySea } = this.route;
    const trace = () => { context.beginPath(); path.forEach(([x, y], i) => { const [px, py] = this.toScreen(x, y); if (i) context.lineTo(px, py); else context.moveTo(px, py); }); };
    context.lineJoin = 'round';
    context.lineCap = 'round';
    trace();
    context.strokeStyle = 'rgba(20, 18, 31, .75)';
    context.lineWidth = 7;
    context.stroke();
    trace();
    context.strokeStyle = bySea ? '#cfe3ff' : '#fff3d6';
    context.lineWidth = 3;
    context.setLineDash(bySea ? [3, 9] : [11, 8]);
    context.stroke();
    context.setLineDash([]);
    if (this.trail?.length > 1) {
      context.beginPath();
      this.trail.forEach(([x, y], i) => { const [px, py] = this.toScreen(x, y); if (i) context.lineTo(px, py); else context.moveTo(px, py); });
      context.strokeStyle = RUBY;
      context.lineWidth = 3.5;
      context.stroke();
    }
  }

  drawWalker(context) {
    const [px, py] = this.toScreen(...this.walker);
    context.save();
    context.translate(px, py - 3 - Math.abs(Math.sin(performance.now() / 170)) * (calm() ? 0 : 5));
    context.rotate(Math.PI / 4);
    context.shadowColor = 'rgba(255, 77, 109, .9)';
    context.shadowBlur = 18;
    context.fillStyle = '#d11f45';
    context.strokeStyle = '#fff';
    context.lineWidth = 2.4;
    context.beginPath();
    context.rect(-7.5, -7.5, 15, 15);
    context.fill();
    context.shadowBlur = 0;
    context.stroke();
    context.fillStyle = '#ff9db0';
    context.fillRect(-5, -5, 5, 5);
    context.restore();
  }

  // ---- places and their names ----

  drawMarks(context) {
    const order = { near: 1, far: 0, here: 3, beyond: 0 };
    const marks = this.marks.slice().sort((a, b) => this.rank(b) - this.rank(a));
    if (!this.placed || this.placed.scale !== this.scale || this.placed.hovered !== this.hovered) this.placeLabels(context, marks);
    this.boxes = new Map();
    for (const mark of marks.slice().sort((a, b) => order[a.state] - order[b.state] || (a.place === this.selected) - (b.place === this.selected))) this.drawMark(context, mark);
  }

  rank(mark) {
    if (mark.place === this.selected) return 1e9;
    if (mark.state === 'here') return 9e8;
    if (mark.place === this.hovered) return 8e8;
    return (mark.state === 'near' ? 1e7 : 0) + (mark.tag ? 5e7 : 0) + (mark.suspect ? 3e6 : 0) + (mark.alert ? 1e6 : 0) + (mark.dungeon ? 5e5 : 0) + mark.place.population || 0;
  }

  radius(mark) {
    if (mark.dungeon) return 7 * this.big;
    const size = mark.size === 'village' ? 3.6 : mark.size === 'town' ? 4.8 : mark.size === 'city' ? 6.2 : 7.6;
    return size * this.big * clamp(0.75 + this.scale * 0.5, 0.75, 1.3) + (mark.place === this.selected ? 1.5 : 0);
  }

  font(mark) {
    const big = mark.place === this.selected || mark.state === 'here' || mark.place === this.hovered;
    const size = (big ? 24 : mark.state === 'near' ? 20 : 17) * this.big * clamp(0.82 + this.scale * 0.3, 0.82, 1.15);
    return [`${big ? 700 : 500} ${Math.round(size)}px "Grenze Gotisch", Georgia, serif`, size];
  }

  /** Give names room, the important ones first. Those that don't fit go without until you zoom in. */
  placeLabels(context, marks) {
    const taken = marks.map(mark => { const x = mark.place.x * this.scale; const y = mark.place.y * this.scale; const r = this.radius(mark); return [x - r, y - r, x + r, y + r]; });
    const spots = new Map();
    for (const mark of marks) {
      const [font, size] = this.font(mark);
      const wide = this.measure(context, font, mark.place.name);
      const tag = mark.tag ? this.measure(context, TAG_FONT, mark.tag) + 12 : 0;
      const width = wide + (tag ? tag + 5 : 0);
      const r = this.radius(mark) + 4;
      const x = mark.place.x * this.scale;
      const y = mark.place.y * this.scale;
      const half = size * 0.44;
      const tries = [[x + r, y - half], [x - r - width, y - half], [x - width / 2, y + r - 2], [x - width / 2, y - r - half * 2]];
      const forced = mark.place === this.selected || mark.state === 'here' || mark.place === this.hovered;
      const own = marks.indexOf(mark);
      const clear = ([left, top]) => !taken.some((box, i) => i !== own && left < box[2] + 2 && left + width > box[0] - 2 && top < box[3] && top + half * 2 > box[1]);
      const spot = tries.find(clear) || (forced ? tries[0] : null);
      if (!spot) continue;
      taken.push([spot[0], spot[1], spot[0] + width, spot[1] + half * 2]);
      spots.set(mark.place, { dx: spot[0] - x, dy: spot[1] - y, width, wide, tag, half, font });
    }
    this.placed = { scale: this.scale, hovered: this.hovered, spots };
  }

  measure(context, font, text) {
    const key = `${font}/${text}`;
    if (!this.widths.has(key)) { context.font = font; this.widths.set(key, context.measureText(text).width); }
    return this.widths.get(key);
  }

  drawMark(context, mark) {
    const { place, state } = mark;
    const [x, y] = this.toScreen(place.x, place.y);
    if (x < -160 || y < -40 || x > this.width + 160 || y > this.height + 40) return;
    const selected = place === this.selected;
    const faded = state === 'far' && !selected && place !== this.hovered;
    const r = this.radius(mark);
    context.globalAlpha = faded ? 0.72 : 1;
    if (selected || state === 'here') {
      context.beginPath();
      context.arc(x, y, r + 5, 0, 7);
      context.strokeStyle = state === 'here' ? YELLOW : WHITE;
      context.lineWidth = 2;
      context.stroke();
    }
    context.lineWidth = 1.7;
    context.strokeStyle = NIGHT;
    if (mark.dungeon) {
      context.fillStyle = mark.cleared ? '#8d88a3' : '#5b4a86';
      context.beginPath();
      context.moveTo(x - r, y + r * 0.8);
      context.bezierCurveTo(x - r, y - r * 1.5, x + r, y - r * 1.5, x + r, y + r * 0.8);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = NIGHT;
      context.beginPath();
      context.ellipse(x, y + r * 0.35, r * 0.42, r * 0.62, 0, 0, 7);
      context.fill();
    } else if (mark.gate) {
      context.fillStyle = RUBY;
      context.beginPath();
      context.moveTo(x - r - 1, y + r);
      context.bezierCurveTo(x - r - 1, y - r * 2, x + r + 1, y - r * 2, x + r + 1, y + r);
      context.closePath();
      context.fill();
      context.stroke();
    } else {
      context.fillStyle = state === 'here' ? YELLOW : mark.visited ? '#f4ead2' : '#a89fbd';
      context.beginPath();
      if (mark.size === 'village') context.arc(x, y, r, 0, 7);
      else context.rect(x - r, y - r, r * 2, r * 2);
      context.fill();
      context.stroke();
      if (mark.size === 'city' || mark.size === 'metropolis') { context.fillStyle = NIGHT; context.fillRect(x - r * 0.38, y - r * 0.38, r * 0.76, r * 0.76); }
    }
    const spot = this.placed.spots.get(place);
    if (spot) {
      const left = x + spot.dx;
      const middle = y + spot.dy + spot.half;
      this.boxes.set(place, [left, middle - spot.half, left + spot.width, middle + spot.half]);
      context.font = spot.font;
      context.textBaseline = 'middle';
      context.lineJoin = 'round';
      context.strokeStyle = 'rgba(20, 18, 31, .88)';
      context.lineWidth = 4;
      context.strokeText(place.name, left, middle);
      context.fillStyle = state === 'here' ? YELLOW : selected || place === this.hovered ? WHITE : mark.dungeon ? '#d6c6ff' : state === 'near' ? '#f1ebdd' : GRAY;
      context.fillText(place.name, left, middle);
      if (spot.tag) {
        const tx = left + spot.wide + 5;
        context.fillStyle = mark.tagKind === 'cheap' ? '#bfe6c3' : mark.tagKind === 'dear' ? '#ffc2cc' : '#ece3cf';
        context.beginPath();
        context.roundRect(tx, middle - 9, spot.tag, 18, 4);
        context.fill();
        context.fillStyle = '#2a2233';
        context.font = TAG_FONT;
        context.fillText(mark.tag, tx + 6, middle + 1);
      }
    }
    if (mark.alert || mark.suspect) {
      const symbol = mark.alert ? '!' : '?';
      const ax = x - r - 3;
      const ay = y - r - 4;
      context.beginPath();
      context.arc(ax, ay, 7.5, 0, 7);
      context.fillStyle = mark.alert ? YELLOW : RUBY;
      context.fill();
      context.strokeStyle = NIGHT;
      context.lineWidth = 1.5;
      context.stroke();
      context.fillStyle = mark.alert ? NIGHT : WHITE;
      context.font = '700 12px "Alegreya Sans", sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(symbol, ax, ay + 0.5);
      context.textAlign = 'start';
    }
    context.globalAlpha = 1;
  }
}

const TAG_FONT = '700 14px "Alegreya Sans", sans-serif';

/** The painting, and smaller copies of it to draw from when it's far away. */
function shrink(painting) {
  const copies = [painting];
  while (copies.at(-1).width > 700) {
    const last = copies.at(-1);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.round(last.width / 2);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(last, 0, 0, canvas.width, canvas.height);
    copies.push(canvas);
  }
  return copies.reverse();
}

function blur(field) {
  const out = new Float32Array(field.length);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      let sum = 0;
      let n = 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const x = i + di;
          const y = j + dj;
          if (x < 0 || y < 0 || x >= GRID || y >= GRID) continue;
          sum += field[y * GRID + x];
          n++;
        }
      }
      out[j * GRID + i] = sum / n;
    }
  }
  return out;
}
