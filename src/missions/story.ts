// Act 1: Jo Rivers works off a debt to Big Clutch Garage. Act 2: a smooth talker named Lenny Vale wants a
// crew for one big job downtown, so Jo recruits a driver, a hacker and a lookout. Every name, place and line
// here is original.
// Each chapter starts at the garage, plays its lines, then runs as one of the regular mission kinds
// with fixed places in the city.
import D from '../../data/districts.json';
import { zone } from '../world/districts';
import type { VKind } from '../vehicles/classes';

export type Line = [string, string];
export interface Chapter {
  title: string; kind: 'courier' | 'fare' | 'race' | 'repo';
  pay: number;                  // taken off the debt
  stops: [number, number][];    // map points the goals snap to, in order
  time: number;                 // seconds once the clock starts (0 = no clock)
  intro: Line[]; outro: Line[];
  act: number;
  recruit?: string;             // joins the crew when the chapter is passed
  car?: VKind;                  // repo chapters: what kind of vehicle to bring back
}

const seed = (id: string) => { const s = D.seeds.find(s => s.id === id)!; return [s.x, s.y] as [number, number]; };
const mid = (id: string) => { const [x, y, w, h] = zone(id).rect; return [x + w / 2, y + h / 2] as [number, number]; };
const MARI = 'Mari', JO = 'Jo', DASH = 'Dash', PATCH = 'Patch', RAY = 'Ray', LENNY = 'Lenny';

export const CHAPTERS: Chapter[] = ([
  {
    title: 'Wheels Up', kind: 'courier', pay: 800, stops: [seed('l5p')], time: 150,
    intro: [
      [MARI, "Jo. You put my tow truck in a ditch on the Connector. That's five grand you owe me."],
      [JO, 'Four, if you count the ditch as a parking spot.'],
      [MARI, "Five. Take these brake pads to the bike shop in Little Five Points. Customer's waiting, so don't stop for wings."],
    ],
    outro: [[MARI, 'Shop called. You made it in one piece. Barely. That counts.']],
  },
  {
    title: 'Meter Running', kind: 'fare', pay: 900, stops: [mid('park'), mid('mall')], time: 110,
    intro: [
      [MARI, "Got you a fare. Guy with a podcast and a ring light, waiting by the park in Midtown."],
      [MARI, 'He needs the mall in Buckhead before his live stream starts. Be nice. He tips in followers.'],
    ],
    outro: [
      ['Tyler', "Okay chat, we made it. Five stars for the driver. Can I give six? Chat says I can't give six."],
      [JO, 'Please get out of my car.'],
    ],
  },
  {
    title: 'Loop Sprint', kind: 'race', pay: 1000, stops: [seed('o4w'), mid('park')], time: 0,
    intro: [
      ['Kenji', "You're Mari's new driver? She says you're fast. I cook at the food hall, and I say prove it."],
      ['Kenji', 'Hit every checkpoint from the Fourth Ward up to the park before the clock runs out.'],
    ],
    outro: [['Kenji', "Okay. Okay. You're fast. Tell Mari the tacos are on me this week."]],
  },
  {
    title: 'Repo Rodeo', kind: 'repo', pay: 1100, stops: [seed('buckhead'), mid('garage')], time: 0,
    intro: [
      [MARI, "Man up in Buckhead hasn't paid his repair bill in six months. The paperwork says that car is ours now."],
      [MARI, "His neighbors don't read paperwork. Expect somebody to call the cops. Bring it to the garage."],
    ],
    outro: [[MARI, "That's the cleanest that car has looked all year. I'll take it from here."]],
  },
  {
    title: 'Clean Slate', kind: 'courier', pay: 1200, stops: [[2200, 6600], mid('garage')], time: 170,
    intro: [
      [MARI, "Last one. There's a crate of parts at the airport cargo gate. Bring it back here and we're square."],
      [JO, 'Square like even, or square like you have another job for me?'],
      [MARI, 'Yes.'],
    ],
    outro: [
      [MARI, "Debt's paid. The tow truck is forgiven. Mostly."],
      [MARI, 'Stick around, though. The phone keeps ringing.'],
    ],
  },
] as Omit<Chapter, 'act'>[]).map(c => ({ ...c, act: 1 } as Chapter)).concat(([
  {
    title: 'Pole Position', kind: 'race', pay: 1100, stops: [seed('westend'), mid('stadium')], time: 0, recruit: 'Dash',
    intro: [
      [MARI, "Remember the phone? Guy named Lenny Vale keeps calling. Says he has one job, downtown, and he needs a crew."],
      [JO, "I don't have a crew. I have a tow truck I'm not allowed to drive."],
      [MARI, "Then build one. Start with Dash. She drives a food truck now, but she used to win every street race on Ralph David."],
      [DASH, "Mari says you think you're quick. West End to the stadium. Beat my time and I'll hear you out."],
    ],
    outro: [[DASH, "Huh. You didn't even clip a mirror. Fine. I'm in, as long as nobody touches my truck."]],
  },
  {
    title: 'Patch Notes', kind: 'courier', pay: 1200, stops: [mid('convention'), mid('railyard')], time: 140, recruit: 'Patch',
    intro: [
      [DASH, "You want a hacker? Patch runs the phone repair stand at the mall. She can open anything with a battery."],
      [PATCH, "I'll join if you do me a favor. There's a hard drive at the convention center with my old code on it."],
      [PATCH, "It wipes itself on a timer. Get it to my friend at the railyard before it does. Please don't drop it."],
    ],
    outro: [[PATCH, "Drive's intact and so is my reputation. Okay, Jo. Count me in. I'll bring snacks."]],
  },
  {
    title: 'Eyes on the Street', kind: 'fare', pay: 1200, stops: [mid('park'), seed('downtown')], time: 120, recruit: 'Ray',
    intro: [
      [PATCH, "Every job needs a lookout. Ray Booker did night security downtown for thirty years. He knows every camera."],
      [RAY, "I'm retired. I feed ducks now. But I'll listen if you give me a ride downtown. Gently. I have a bad back."],
    ],
    outro: [
      [RAY, "That block has three cameras and a guard who naps at two. Not that I'm saying anything."],
      [RAY, "Fine. I'm in. The ducks can manage without me for a week."],
    ],
  },
  {
    title: 'Heavy Lifting', kind: 'repo', pay: 1300, stops: [mid('railyard'), mid('garage')], time: 0, car: 'boxtruck',
    intro: [
      [LENNY, "Lenny Vale. Pleasure. Your crew needs a truck nobody looks at twice. There's a box truck at the railyard."],
      [LENNY, "It's legally mine, more or less. The yard guys think less. Bring it to Big Clutch."],
      [MARI, "If that truck brings the cops to my garage, Lenny, I'm charging you rent."],
    ],
    outro: [[MARI, "It's ugly, it's slow, and it smells like onions. Perfect. Nobody will ever chase it."]],
  },
  {
    title: 'Dry Run', kind: 'race', pay: 1500, stops: [mid('convention'), seed('o4w')], time: 0,
    intro: [
      [LENNY, "Before the real thing, a practice lap. Convention center to the Fourth Ward, the way you'd leave in a hurry."],
      [DASH, "Hit every checkpoint. If you're late on a dry run, you're caught on the real one."],
      [RAY, "And use your blinkers. Nobody suspects a driver who signals."],
    ],
    outro: [
      [LENNY, "Beautiful. The job is the Peachline Tower, the night of the charity gala. Nobody gets hurt and nobody gets caught."],
      [PATCH, "He said that very fast."],
      [JO, "He always says it fast. That's how you know it's going to be complicated."],
    ],
  },
] as Omit<Chapter, 'act'>[]).map(c => ({ ...c, act: 2 } as Chapter)));

/** Who has joined Jo's crew so far. */
export const crew = (story: number) => CHAPTERS.slice(0, story).map(c => c.recruit).filter(Boolean) as string[];

/** Where every chapter starts: the street outside the garage. */
export const garageSpot = () => mid('garage');
