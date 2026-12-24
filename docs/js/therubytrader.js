import { theWindow } from './interfaces/window.js';
import { Start } from './interfaces/start.js';
import { WhatIsYourName, WhatIsYourStrongestSkill, WhichIsle } from './interfaces/new_game.js';
import { Loading } from './interfaces/loading.js';
import { InTown } from './interfaces/in_town.js';
import { AtMarket } from './interfaces/at_market.js';
import { AtOutfitter } from './interfaces/outfitter.js';
import { NoticeBoard } from './interfaces/notice_board.js';
import { Conversation } from './interfaces/conversation.js';
import { Encounter } from './interfaces/encounter.js';
import { InDungeon } from './interfaces/in_dungeon.js';
import { Overworld, OnTheRoad, mapView } from './interfaces/overworld.js';
import { TheEnd } from './interfaces/the_end.js';
import { Ascension, YouHaveAscended } from './interfaces/ascension.js';
import { guestScene, masterScene, gateScene, watchScene } from './interfaces/people.js';
import { raise } from './state/background.js';
import { journey, luck, setJourney, setWorld } from './state/state.js';
import { load, save } from './state/saves.js';
import { beginJourney, reviveDungeons } from './state/journey.js';
import { wakeUp, layToRest, enterTheHall } from './state/endings.js';
import { FOES, meet } from './concepts/foes.js';
import { leaveQuest } from './concepts/wonders.js';
import { Fight } from './actions/encounter_actions.js';
import { Delve } from './actions/dungeon_actions.js';
import { Leg, placeNow } from './actions/travel_actions.js';
import { arrive, searchChance } from './actions/town_actions.js';
import { setNames } from './utilities/dom.js';
import { plural } from './utilities/words.js';

// ---- Getting started ----

/** @returns what to say first, or null for somebody who's been here before */
async function chooseYourFate() {
  let trouble = null;
  for (;;) {
    setJourney(null);
    theWindow.hud.forget();
    const fate = await theWindow.show(new Start(trouble));
    trouble = null;
    try {
      const started = fate.load ? await resume(fate.load) : await begin(fate.mode);
      if (started) return started.greeting;
    } catch (error) {
      console.error(error);
      trouble = 'You can\'t find the isle in this fog. Your connection may have dropped. Nothing is lost, so try again in a moment.';
    }
  }
}

async function begin(mode) {
  let who;
  let strongest;
  let isle;
  for (let step = 0; step < 3;) {
    if (step === 0) {
      who = await theWindow.show(new WhatIsYourName(who));
      if (!who) return null;
      step = 1;
    } else if (step === 1) {
      strongest = await theWindow.show(new WhatIsYourStrongestSkill(who));
      step = strongest ? 2 : 0;
    } else {
      isle = await theWindow.show(new WhichIsle(isle?.name || new URLSearchParams(location.search).get('isle')));
      step = isle ? 3 : 1;
    }
  }
  const loading = new Loading('The isle is asleep. Any minute now…');
  theWindow.show(loading);
  beginJourney({ ...who, strongest, mode, world: isle });
  await makeReady(loading);
  await theWindow.show(new Conversation({
    portrait: 'hermit', scene: 'grassland', heading: `Welcome to the world, ${journey.adventurer.name}!`,
    text: 'Somewhere on this isle there\'s a gate, and on the far side of it nobody dies. It opens for a hundred rubies. Everybody in Flossvale knows that, the way they know that the moon is a long way up. Nobody in Flossvale has ever owned a ruby. You have a hundred copper, your grandmother\'s kitchen knife, and an idea.'
  }, { goOn: 'Set out into the world' }));
  arrive(journey.towns.Flossvale);
  return { greeting: journey.adventurer.status };
}

async function resume(id) {
  if (!load(id)) return null;
  reviveDungeons();
  const loading = new Loading('The isle rises out of the sea…');
  theWindow.show(loading);
  await new Promise(resolve => setTimeout(resolve, 60));
  setWorld(await raise(journey.isle));
  await makeReady(loading);
  return { greeting: null };
}

async function makeReady(loading) {
  setNames([...Object.keys(journey.towns), ...Object.keys(journey.dungeons)]);
  await mapView(text => loading.report(text));
  // You'll want these before long, wherever you are by then.
  Promise.all([import('./interfaces/journal.js'), import('./interfaces/menu.js')]).catch(() => {});
}

// ---- In town ----

async function inTown(town, { greeting = null, arriving = false } = {}) {
  for (;;) {
    const { go, quest } = await theWindow.show(new InTown(town, { greeting, arriving }));
    greeting = null;
    arriving = false;
    switch (go) {
      case 'market': {
        const next = await theWindow.show(new AtMarket(town));
        if (next.quest) await adventure(next.quest, town);
        break;
      }
      case 'quest': await adventure(quest, town); break;
      case 'outfitter': await theWindow.show(new AtOutfitter(town)); break;
      case 'board': await theWindow.show(new NoticeBoard(town)); break;
      case 'guest': await talkTo(guestScene(town)); break;
      case 'master': await talkTo(masterScene(town)); break;
      case 'gate': case 'ascend': {
        const answer = go === 'ascend' ? { ascend: true } : await talkTo(gateScene());
        if (answer.ascend) return 'ascend';
        break;
      }
      case 'travel': {
        const plan = await theWindow.show(new Overworld(await mapView()));
        if (plan) return plan.way;
        break;
      }
      default:
    }
  }
}

async function talkTo(scene) {
  const outcome = await Conversation.play({ scene: theWindow.painted, ...scene });
  if (!outcome.ascend) save();
  return outcome;
}

/** Something remarkable. It only shows itself once a visit. */
async function adventure(quest, town) {
  await talkTo(quest.begin());
  leaveQuest(quest.key, town);
  save();
}

// ---- On the road ----

/** @returns {Promise<boolean>} whether you lived to tell of it */
async function travel(way) {
  if (way.from.population) save(); // where you'll wake up, if it comes to that
  const map = await mapView();
  const leg = new Leg(way);
  let first = true;
  for (;;) {
    const stop = leg.goOn();
    const road = new OnTheRoad(map, leg);
    theWindow.show(road);
    await road.walk(stop.start, leg.gone, { first });
    first = false;
    if (stop.kind === 'arrived') break;
    if (stop.kind === 'foe') {
      if (!await onTheRoad(stop.foe, leg, stop.bounty)) return false;
      continue;
    }
    const outcome = await Conversation.play({ scene: leg.scene, ...stop.scene }, { goOn: `Continue the journey to ${leg.to.name}.` });
    if (outcome.days) leg.delay(outcome.days);
    if (outcome.fight && !await onTheRoad(meet(outcome.fight, luck), leg)) return false;
  }
  return reach(way.to, leg);
}

async function onTheRoad(foe, leg, bounty) {
  const fight = new Fight(foe);
  fight.bounty = bounty;
  const name = FOES[foe.key].disguise || FOES[foe.key].name;
  const where = `${plural(leg.left, 'league')} from ${leg.to.name}`;
  return survive(fight, where, { heading: `${where}, you encounter ${name}!`, goOn: `Continue the journey to ${leg.to.name}.`, scene: leg.scene });
}

async function survive(fight, where, staging) {
  const outcome = await theWindow.show(new Encounter(fight, staging));
  if (outcome !== 'dead') return true;
  await die(fight.foe, where);
  return false;
}

async function die(foe, where) {
  const end = new TheEnd(foe, where);
  if (journey.mode === 'hardcore') layToRest(end.epitaph); // now, or closing the window would be a way out
  const next = await theWindow.show(end);
  if (journey.over !== 'dead' && (!wakeUp() || next === 'title')) journey.over = 'left';
}

/** Get to the gates of wherever you were going. */
async function reach(place, leg) {
  if (!place.population) {
    journey.at = place.name;
    journey.path.push([place.name, journey.day]);
    return true;
  }
  if (luck.chance(searchChance(place))) {
    const outcome = await Conversation.play({ scene: leg.scene, ...watchScene(place) }, { goOn: `Go on into ${place.name}.` });
    if (outcome.fight) {
      const fight = new Fight(meet(outcome.fight, luck));
      if (!await survive(fight, `at the gate of ${place.name}`, { heading: 'You encounter a sergeant of the watch, who was hoping that you would!', goOn: `Go on into ${place.name}.`, scene: leg.scene })) return false;
    }
  }
  arrive(place);
  return true;
}

// ---- Underground ----

/** @returns {Promise<boolean>} whether you came out again */
async function atDungeon(dungeon) {
  const delve = new Delve(dungeon);
  let said = [];
  let entering = true;
  for (;;) {
    const choice = await theWindow.show(new InDungeon(delve, { said, entering }));
    entering = false;
    if (choice === 'leave') return true;
    const level = delve.level + 1;
    const { fight, said: onTheWay } = delve.descend();
    const { name } = FOES[fight.foe.key];
    const outcome = await survive(fight, `on level ${level} of ${dungeon.name}`, {
      heading: fight.boss ? `At the bottom of ${dungeon.name}, you encounter ${name}!` : `On level ${level} of ${dungeon.name}, you encounter ${name}!`,
      goOn: 'See what\'s here.', scene: 'dungeon', said: onTheWay
    });
    if (!outcome) return false;
    said = fight.over === 'won' ? delve.plunder() : [`You didn't stay to see what ${FOES[fight.foe.key].the} was sitting on.`];
  }
}

// ---- And round again ----

async function play(greeting) {
  let arriving = Boolean(greeting);
  while (!journey.over) {
    const place = placeNow();
    if (!place.population) {
      if (!await atDungeon(place)) { greeting = asleep(); arriving = false; continue; }
      const plan = await theWindow.show(new Overworld(await mapView()));
      if (plan) { if (!await travel(plan.way)) greeting = asleep(); else { greeting = null; arriving = true; } }
      continue;
    }
    const next = await inTown(place, { greeting, arriving });
    greeting = null;
    if (next === 'ascend') { await ascend(); return; }
    arriving = await travel(next);
    if (!arriving) greeting = asleep();
  }
}

const asleep = () => `You wake up in ${journey.at} with a headache. It can't have been a dream, because you remember how it ended.`;

async function ascend() {
  const map = await mapView();
  await theWindow.show(new Ascension());
  enterTheHall();
  await theWindow.show(new YouHaveAscended(map));
  const { Hall } = await import('./interfaces/hall.js');
  await theWindow.over(new Hall());
}

theWindow.open();
for (;;) {
  const greeting = await chooseYourFate();
  await play(greeting);
}
