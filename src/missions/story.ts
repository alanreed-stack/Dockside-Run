// Act 1: Jo Rivers works off a debt to Big Clutch Garage. Every name, place and line here is original.
// Each chapter starts at the garage, plays its lines, then runs as one of the regular mission kinds
// with fixed places in the city.
import D from '../../data/districts.json';
import { zone } from '../world/districts';

export type Line = [string, string];
export interface Chapter {
  title: string; kind: 'courier' | 'fare' | 'race' | 'repo';
  pay: number;                  // taken off the debt
  stops: [number, number][];    // map points the goals snap to, in order
  time: number;                 // seconds once the clock starts (0 = no clock)
  intro: Line[]; outro: Line[];
}

const seed = (id: string) => { const s = D.seeds.find(s => s.id === id)!; return [s.x, s.y] as [number, number]; };
const mid = (id: string) => { const [x, y, w, h] = zone(id).rect; return [x + w / 2, y + h / 2] as [number, number]; };
const MARI = 'Mari', JO = 'Jo';

export const CHAPTERS: Chapter[] = [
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
];

/** Where every chapter starts: the street outside the garage. */
export const garageSpot = () => mid('garage');
