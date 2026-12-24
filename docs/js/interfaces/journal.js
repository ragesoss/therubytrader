import { portrait, theWindow } from './interface.js';
import { h, swap, rich } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey } from '../state/state.js';
import { known, versusUsual } from '../state/ledger.js';
import { GOODS, GOOD_KEYS, MONEY, count } from '../concepts/goods.js';
import { SKILLS, SKILL_NOTES, MAX_SKILL, practiceFor } from '../concepts/skills.js';
import { FOES, FOE_KEYS, isBoss } from '../concepts/foes.js';
import { WONDERS, WONDER_KEYS, cutOpenGoose, leads } from '../concepts/wonders.js';
import { COMPANIONS } from '../concepts/companions.js';
import { LADDERS, KIT } from '../concepts/gear.js';
import { RUBIES_NEEDED, suspects, describeClue } from '../concepts/quests/ascend.js';
import { describe } from '../concepts/errands.js';
import { partWith } from '../actions/town_actions.js';
import { capitalize, commaList, number, plural, inWords } from '../utilities/words.js';

const PAGES = { you: 'You', prices: 'Prices', news: 'News', errands: 'Errands', foes: 'Foes', wonders: 'Wonders' };

let lastPage = 'you';

/** Everything you've written down. */
export class Journal {
  constructor(page) {
    this.page = page || lastPage;
    this.finished = new Promise(resolve => { this.finish = resolve; });
  }

  get kind() { return 'journal'; }

  build() {
    this.tabs = h('nav.tabs', { role: 'tablist' }, Object.entries(PAGES).map(([key, name]) =>
      h('button', { type: 'button', role: 'tab', data: { page: key }, onclick: () => this.turnTo(key) }, name)));
    this.body = h('div.page', { tabindex: '0' });
    return h('section.sheet.paper.journal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Journal' },
      h('button.close', { type: 'button', 'aria-label': 'Close', onclick: () => this.back() }, '×'), this.tabs, this.body);
  }

  opened() { this.turnTo(this.page, true); }

  turnTo(page, quietly = false) {
    this.page = lastPage = page;
    for (const tab of this.tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.page === page));
    swap(this.body, this[page]());
    this.body.scrollTop = 0;
    this.body.className = `page page-${page}`;
    if (!quietly) sound.play('note', { volume: 0.4 });
  }

  // ---- the pages ----

  you() {
    const { adventurer, tally } = journey;
    const { gear, kit, companions } = adventurer;
    const carried = Object.keys(KIT).filter(key => kit[key]);
    return [
      h('div.self', {}, portrait(adventurer.look),
        h('div', {}, h('h2', {}, adventurer.name),
          h('p', {}, `${adventurer.status} All told, you're worth about ${number(adventurer.worth)}.`),
          h('p', {}, `Your blows land for ${adventurer.damageRange.join(' to ')}. You can go about ${number(adventurer.range)} leagues of easy ground between towns, and you keep ${Math.round(adventurer.sellingRate() * 100)} coppers of every hundred you sell for.`))),
      h('h3', {}, 'Skills'),
      h('ul.skills', {}, SKILLS.map(skill => {
        const own = adventurer.skills[skill];
        const best = adventurer.skill(skill);
        const helper = companions.find(key => COMPANIONS[key].skills[skill] === best);
        return h('li', {}, icon(skill), h('b', {}, `${capitalize(skill)} ${best}`),
          h('span.practice', { title: own >= MAX_SKILL ? 'As good as you\'ll get' : `${adventurer.practice[skill]} of ${practiceFor(own)} towards ${own + 1}` }, h('i', { style: { width: `${own >= MAX_SKILL ? 100 : adventurer.practice[skill] / practiceFor(own) * 100}%` } })),
          h('span', {}, SKILL_NOTES[skill], best > own && helper && ` Yours is ${own}; ${COMPANIONS[helper].name} covers for you.`));
      })),
      h('h3', {}, 'What you have'),
      h('ul.having', {},
        ['blade', 'armour', 'carrier'].map(slot => h('li', {}, icon(gear[slot]), h('span', {}, h('b', {}, capitalize(LADDERS[slot][gear[slot]].name)), `. ${LADDERS[slot][gear[slot]].about}`))),
        carried.map(key => h('li', {}, icon(key), h('span', {}, h('b', {}, plural(kit[key], KIT[key].name, KIT[key].many)), `. ${KIT[key].about}`))),
        h('li', {}, icon('pack'), h('span', {}, commaList(GOOD_KEYS.filter(good => adventurer.goods[good]).map(good => count(good, adventurer.goods[good]))) || 'Nothing to sell.'))),
      companions.length > 0 && [h('h3', {}, 'Company'), h('ul.company', {}, companions.map(key => h('li', {}, portrait(`c_${key}`),
        h('span', {}, h('b', {}, COMPANIONS[key].name), `, ${COMPANIONS[key].trade}, ${COMPANIONS[key].wage} ${MONEY} a day. ${COMPANIONS[key].quirk}`),
        this.sure(`Part ways`, 'Really?', () => { partWith(key); this.turnTo('you'); }))))],
      h('p.tally-line', {}, `Day ${journey.day}. ${commaList([
        plural(Object.values(journey.towns).filter(town => town.visits).length, 'town'), plural(tally.leagues || 0, 'league'), plural(tally.slain || 0, 'foe'),
        plural(tally.fled || 0, 'escape'), plural(tally.errands || 0, 'errand')])}.${tally.bestSale ? ` Best sale: ${count(tally.bestSale.good, tally.bestSale.n)} in ${tally.bestSale.town}, for ${number(tally.bestSale.profit)} profit.` : ''}`)
    ];
  }

  prices() {
    const sorted = this.sorting;
    const towns = Object.keys(journey.ledger);
    const newest = name => Math.max(...Object.values(journey.ledger[name]).map(entry => entry[1]));
    towns.sort((a, b) => (sorted ? (known(b, sorted)?.price ?? -1) - (known(a, sorted)?.price ?? -1) : newest(b) - newest(a) || (a < b ? -1 : 1)));
    return [
      h('p.key', {}, 'What you\'ve seen, and what you\'ve been told. ', h('span.cheap', {}, 'Cheap'), ' ', h('span.dear', {}, 'dear'), ' ', h('span.stale', {}, 'out of date'), ' ', h('span.heard', {}, 'hearsay')),
      h('div.ledger-scroll', {}, h('table.ledger-book', {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, h('button', { type: 'button', onclick: () => { this.sorting = null; this.turnTo('prices'); } }, 'Town')),
          GOOD_KEYS.map(good => h('th', { scope: 'col', 'aria-sort': sorted === good ? 'descending' : null }, h('button', { type: 'button', title: `${capitalize(good)}, usually ${number(GOODS[good].price)}. Sort by this.`, 'aria-label': good, onclick: () => { this.sorting = good; this.turnTo('prices'); } }, icon(good)))))),
        h('tbody', {}, towns.map(name => h('tr', { class: name === journey.at ? 'here' : '' }, h('th', { scope: 'row' }, name), GOOD_KEYS.map(good => {
          const entry = known(name, good);
          if (!entry) return h('td', {}, '');
          const off = versusUsual(good, entry.price);
          const kind = [off < -0.12 && 'cheap', off > 0.12 && 'dear', Math.abs(off) > 0.35 && 'very', entry.age > 21 && 'stale', entry.heard && 'heard'].filter(Boolean).join(' ');
          return h('td', { class: kind, title: `${entry.heard ? 'Heard' : 'Seen'} on day ${entry.day}` }, number(entry.price));
        }))))))
    ];
  }

  news() {
    const { clues, gateFound, gate, rumours } = journey;
    const left = suspects();
    const stories = rumours.filter(rumour => rumour.kind !== 'lore' && rumour.kind !== 'clue');
    return [
      h('h2', {}, 'The gate'),
      gateFound ? h('p', {}, rich(`The gate is in ${gate}. It opens for a hundred rubies. You have ${journey.adventurer.goods.rubies}.`))
        : clues.length ? [
          h('ul.clues', {}, clues.map(clue => h('li', { title: clue.text }, describeClue(clue), h('small', {}, ` Day ${clue.day}`)))),
          h('p', {}, rich(left.length === 1 ? `It can only be ${left[0].name}.` : left.length <= 14 ? `It could be ${commaList(left.map(town => town.name)).replace(/ and ([^ ]+)$/, ' or $1')}.` : `That still leaves ${left.length} towns.`))
        ] : h('p', {}, 'Somewhere on the isle there\'s a gate, and it opens for a hundred rubies. You don\'t know where it is. People talk, though, when they\'re given the chance.'),
      h('h2', {}, 'What you\'ve heard'),
      stories.length ? h('ul.rumours', {}, stories.map(rumour => h('li', { class: rumour.until < journey.day ? 'over' : '' }, h('small', {}, `Day ${rumour.day}, ${rumour.from}`), rich(rumour.text), rumour.until < journey.day && h('em', {}, ' (That\'ll be over by now.)')))) : h('p', {}, 'Nothing worth writing down, yet.')
    ];
  }

  errands() {
    const { errands } = journey;
    if (!errands.length) return h('p', {}, 'You haven\'t promised anybody anything. There are usually a few notices up in town, if you\'re looking for work.');
    return h('ul.promises', {}, errands.map(errand => h('li', {}, h('p', {}, rich(describe(errand)), h('small', {}, errand.done ? ' Done. Go and get paid.' : ` ${left(errand.due - journey.day)}`)),
      this.sure('Give it up', 'Really?', () => { journey.errands = errands.filter(other => other !== errand); theWindow.hud.update(); this.turnTo('errands'); }))));
  }

  foes() {
    const { experience } = journey.adventurer;
    const beaten = FOE_KEYS.filter(key => experience[key]).sort((a, b) => experience[b] - experience[a]);
    const others = FOE_KEYS.filter(key => !experience[key]);
    const mugshot = key => h('span.mugshot', { class: isBoss(key) ? 'boss' : '' }, portrait(FOES[key].art ? FOES[key].art[0] : key));
    return [
      h('p', {}, `You've beaten ${beaten.length ? inWords(beaten.length) : 'none'} of the ${FOE_KEYS.length} kinds of trouble on the isle. The first of each makes you tougher; ten of them, and you know their tricks.`),
      h('ul.bestiary', {}, beaten.map(key => h('li', {}, mugshot(key),
        h('span', {}, h('b', {}, capitalize(FOES[key].name.replace(/^(an?|the) /, ''))), h('small', {}, ` ×${number(experience[key])}`), h('p', {}, FOES[key].about))))),
      others.length > 0 && [h('h3', {}, 'Still out there'), h('div.lineup', { 'aria-hidden': 'true' }, others.map(mugshot))]
    ];
  }

  wonders() {
    const { wonders } = journey.adventurer;
    const rumoured = leads();
    const keys = WONDER_KEYS.map(key => (key === 'albatross' && wonders.albatross_cursed ? 'albatross_cursed' : key));
    return [
      h('p', {}, 'Rare and wondrous things, each of them exactly what it says it is.'),
      h('ul.wonders', {}, keys.filter(key => wonders[key]).map(key => {
        const mine = wonders[key];
        const { name, about } = WONDERS[key];
        const more = key === 'cat' ? ` ${mine.lives === 2 ? 'Both are left.' : mine.lives === 1 ? 'One is left.' : 'It has lent you both of them. It\'s just a cat now.'}` : key === 'two_rabbits' ? ` You now have ${mine.count}.` : '';
        return h('li', {}, h('span.niche', {}, icon(key)), h('span', {}, h('b', {}, name), h('p', {}, about + more),
          key === 'golden_goose' && this.sure('Look inside', 'You promised yourself', () => { swap(this.body, h('p', {}, cutOpenGoose())); sound.play('knife'); theWindow.hud.update(); })));
      })),
      h('div.lineup', { role: 'img', 'aria-label': `${inWords(keys.filter(key => !wonders[key]).length)} more to find` }, keys.filter(key => !wonders[key]).map(() => h('span.niche', {}, '?'))),
      rumoured.length > 0 && [h('h3', {}, 'Worth a visit'), h('ul.rumours', {}, rumoured.map(text => h('li', {}, rich(text))))]
    ];
  }

  /** A button that wants pressing twice. */
  sure(label, really, run) {
    let asked = false;
    const button = h('button.small-button', { type: 'button', onclick: () => {
      if (asked) { run(); return; }
      asked = true;
      button.textContent = really;
      setTimeout(() => { asked = false; button.textContent = label; }, 2600);
    } }, label);
    return button;
  }

  // ---- keys ----

  focus() { this.body.focus({ preventScroll: true }); }

  back() { this.finish(); }

  key(event) {
    const keys = Object.keys(PAGES);
    const at = keys.indexOf(this.page);
    switch (event.key) {
      case 'Escape': case 'Backspace': case 'j': case 'l': this.back(); return true;
      case 'ArrowRight': case 'd': this.turnTo(keys[(at + 1) % keys.length]); this.focus(); return true;
      case 'ArrowLeft': case 'a': this.turnTo(keys[(at + keys.length - 1) % keys.length]); this.focus(); return true;
      case 'ArrowDown': case 's': this.body.scrollBy({ top: 90 }); return true;
      case 'ArrowUp': case 'w': this.body.scrollBy({ top: -90 }); return true;
      default:
        if (keys[event.key - 1]) { this.turnTo(keys[event.key - 1]); this.focus(); return true; }
        return false;
    }
  }
}

const left = n => (n < 0 ? 'Too late.' : n === 0 ? 'That\'s today.' : n === 1 ? 'One day left.' : `${capitalize(inWords(n))} days left.`);
