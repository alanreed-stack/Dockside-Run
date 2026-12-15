// Act 1: Jo Rivers works off a debt to Big Clutch Garage. Act 2: a smooth talker named Lenny Vale wants a
// crew for one big job downtown, so Jo recruits a driver, a hacker and a lookout. Every name, place and line
// here is original.
// Each chapter starts at the garage, plays its lines, then runs as one of the regular mission kinds
// with fixed places in the city.
import D from '../../data/districts.json';
import { zone } from '../world/districts';
import type { VKind } from '../vehicles/classes';
import type { Step } from './heist';

export type Line = [string, string];
export interface Chapter {
  title: string; kind: 'courier' | 'fare' | 'race' | 'repo' | 'heist';
  pay: number;                  // taken off the debt
  stops: [number, number][];    // map points the goals snap to, in order
  time: number;                 // non-zero: on the clock, timed from the driving distance (races time themselves)
  intro: Line[]; outro: Line[];
  act: number;
  recruit?: string;             // joins the crew when the chapter is passed
  car?: VKind;                  // repo chapters: what kind of vehicle to bring back
  steps?: Step[];               // heist chapters: scripted steps (missions/heist.ts)
}

const seed = (id: string) => { const s = D.seeds.find(s => s.id === id)!; return [s.x, s.y] as [number, number]; };
const mid = (id: string) => { const [x, y, w, h] = zone(id).rect; return [x + w / 2, y + h / 2] as [number, number]; };
const MARI = 'Mari', JO = 'Jo', DASH = 'Dash', PATCH = 'Patch', RAY = 'Ray', LENNY = 'Lenny', ROSA = 'Rosa';

export const CHAPTERS: Chapter[] = ([
  {
    title: 'Wheels Up', kind: 'courier', pay: 800, stops: [seed('l5p')], time: 150,
    intro: [
      [MARI, "Jo. You put my damn tow truck in a ditch on the Connector. That's five grand you owe me, and I'm not running a charity."],
      [JO, 'Four, if you count the ditch as a parking spot.'],
      [MARI, "Five. Take these brake pads to the bike shop in Little Five Points. Customer's waiting, so don't stop for wings, and don't screw this up."],
    ],
    outro: [[MARI, 'Shop called. You made it in one piece. Barely. Hell, that counts.']],
  },
  {
    title: 'Meter Running', kind: 'fare', pay: 900, stops: [mid('park'), mid('mall')], time: 110,
    intro: [
      [MARI, "Got you a fare. Guy with a podcast and a ring light, waiting by the park in Midtown."],
      [MARI, 'He needs the mall in Buckhead before his live stream starts. Be nice. He tips in followers.'],
    ],
    outro: [
      ['Tyler', "Okay chat, we made it. Five stars for the driver. Can I give six? Chat says I can't give six."],
      [JO, 'Get the hell out of my car.'],
    ],
  },
  {
    title: 'Loop Sprint', kind: 'race', pay: 1000, stops: [seed('o4w'), mid('park')], time: 0,
    intro: [
      ['Kenji', "You're Mari's new driver? She says you're fast. I cook at the food hall, and I say prove it."],
      ['Kenji', 'Hit every checkpoint from the Fourth Ward up to the park before the clock runs out.'],
    ],
    outro: [['Kenji', "Okay. Shit. You're fast. Tell Mari the tacos are on me this week."]],
  },
  {
    title: 'Repo Rodeo', kind: 'repo', pay: 1100, stops: [seed('buckhead'), mid('garage')], time: 0,
    intro: [
      [MARI, "Man up in Buckhead hasn't paid his repair bill in six months. The paperwork says that car is ours now."],
      [MARI, "His neighbors don't read paperwork, and one of them owns a shotgun. Expect somebody to call the cops. Bring it to the garage."],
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
    outro: [[DASH, "Huh. You didn't even clip a mirror. Fine, I'm in. Touch my truck and I'll break your fingers."]],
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
      [LENNY, "It's legally mine, more or less. The yard guys think less, and they carry tire irons. Bring it to Big Clutch."],
      [MARI, "If that truck brings the cops to my garage, Lenny, I'm charging you rent."],
    ],
    outro: [[MARI, "It's ugly, it's slow, and it smells like onions. Perfect. Nobody's going to chase that piece of crap."]],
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
] as Omit<Chapter, 'act'>[]).map(c => ({ ...c, act: 2 } as Chapter))).concat(([
  {
    title: 'Paper Trail', kind: 'heist', pay: 1400, stops: [], time: 0,
    intro: [
      [LENNY, "Here's the job. Victor Crane, the developer who built the Peachline Tower, talked half of Southside into signing their shops over to him."],
      [LENNY, "The deeds are in a vault on the ground floor. Big Clutch's deed is in there too, Mari."],
      [MARI, "...That son of a bitch told me it was a lease renewal."],
      [RAY, "First we need the floor plans. My old pal Rosa works the desk at the records office in the convention center."],
    ],
    outro: [[RAY, "Vault's behind the loading dock. One guard, one camera loop, one very old door."]],
    steps: [
      { text: 'Drive to the records office at the convention center', at: 'zone:convention', need: 'car' },
      { text: "Walk up to Rosa's desk", at: 'zone:convention', need: 'foot', hold: 6,
        say: [[ROSA, "Ray Booker! You still owe me a lunch. Fine. One set of plans, and I never saw you."]] },
      { text: 'Bring the plans to Big Clutch before Rosa notices the copier is jammed', at: 'garage', need: 'car', time: true },
    ],
  },
  {
    title: 'Getaway Ride', kind: 'heist', pay: 1400, stops: [], time: 0,
    intro: [
      [DASH, "The box truck is for the distraction. For the getaway we need something quick and boring-looking."],
      [DASH, "My cousin left a black sports car parked up in Buckhead. He says we can borrow it if we fill the tank."],
    ],
    outro: [[DASH, "Parked, tank full, nobody looked twice. That's a getaway car."]],
    steps: [
      { text: 'Pick up the getaway car in Buckhead', at: 'getaway', need: 'getaway',
        spawn: { id: 'getaway', kind: 'sports', at: 'seed:buckhead', color: '#1b1d21' } },
      { text: 'Park it on the quiet street behind the Peachline Tower', at: 'hideout', need: 'getaway' },
      { text: 'Get out and stroll past the tower, nice and casual', at: 'dock', need: 'foot' },
    ],
  },
  {
    title: 'Wing Night', kind: 'heist', pay: 1500, stops: [], time: 0,
    intro: [
      [DASH, "Distraction time. The guards all eat at the stadium on game nights."],
      [DASH, "We park the onion truck by the stadium and hand out free wings. Every guard downtown will be in that line."],
      [PATCH, "This is the most delicious crime I've ever been part of."],
    ],
    outro: [[DASH, "Three hundred wings and two marriage proposals. The guards will be busy all night."]],
    steps: [
      { text: 'Get in the box truck at the garage', at: 'truck', need: 'truck',
        spawn: { id: 'truck', kind: 'boxtruck', at: 'garage', color: '#f2efe6' } },
      { text: 'Drive the box truck to the stadium', at: 'zone:stadium', need: 'truck' },
      { text: 'Hold the spot while Dash hands out free wings', at: 'zone:stadium', need: 'truck', hold: 8,
        say: [[DASH, "Free wings! Lemon pepper, honey hot, one tray each, no cutting!"]] },
      { text: 'Slip back to Big Clutch before the crowd turns into traffic', at: 'garage', need: 'car', time: true },
    ],
  },
  {
    title: 'The Peachline Job', kind: 'heist', pay: 2500, stops: [], time: 0,
    intro: [
      [LENNY, "Gala's tonight. Patch opens the vault, Ray watches the doors, Jo drives. Nobody gets hurt and nobody gets caught."],
      [RAY, "And if anything goes wrong?"],
      [LENNY, "Then we improvise. Gracefully."],
    ],
    outro: [
      [MARI, "Forty-two deeds. The laundromat, the bakery, the barber shop... and Big Clutch."],
      [LENNY, "Lovely work, everyone. Let me hold that bag for safekeeping."],
    ],
    steps: [
      { text: 'Drive to the Peachline Tower loading dock', at: 'dock', need: 'car',
        spawn: { id: 'getaway', kind: 'sports', at: 'hideout', color: '#1b1d21' },
        say: [[RAY, "Guard's watching the game on his phone. Camera loops in ten seconds."]] },
      { text: 'Walk to the service door', at: 'door', need: 'foot' },
      { text: 'Keep watch while Patch opens the vault', at: 'door', need: 'foot', hold: 12,
        say: [[PATCH, "Old door, new lock, very rude password. Give me a minute."]] },
      { text: 'Alarm! Run to the getaway car', at: 'getaway', need: 'getaway', heat: 3,
        say: [[RAY, "That wasn't the guard. A raccoon set off the alarm. A goddamn raccoon, Jo!"], [PATCH, "Got the deeds! Go go go!"]] },
      { text: 'Lose the police', lose: true },
      { text: 'Bring the deeds to Big Clutch', at: 'garage', need: 'getaway' },
    ],
  },
  {
    title: 'Fallout', kind: 'heist', pay: 3000, stops: [], time: 0,
    intro: [
      [LENNY, "Everybody stay where you are. This thing is loaded. Crane pays a fortune to get these back. Sorry, Jo. It's business."],
      [JO, "Lenny, put the gun down. Those are people's shops. People's whole lives."],
      [LENNY, "Crane's waiting at the Buckhead mall with a checkbook. Follow me and you get shot. Ciao!"],
      [MARI, "That bastard took my gold car! He's already halfway down the block. Jo, run him off the road before he reaches Buckhead!"],
    ],
    outro: [
      [MARI, "Every deed, back where it belongs. The block keeps its shops, and I keep my garage."],
      [DASH, "And Lenny's in the back of a squad car with a busted nose, explaining a stolen gold sports car to the cops."],
      [JO, "So what's next?"],
      [MARI, "Next? You've got a tow truck to pay off. I'm kidding. Mostly."],
    ],
    steps: [
      { text: 'Ram Lenny\'s car to stop him before he reaches Buckhead', at: 'lenny', chase: 3, need: 'car',
        spawn: { id: 'lenny', kind: 'sports', at: 'garage', color: '#d4a630', flee: 'zone:mall', lead: 700 } },
      { text: 'Grab the bag of deeds from Lenny\'s car', at: 'lenny', need: 'foot',
        say: [[LENNY, "Okay, okay! Don't shoot! Take the damn bag. I think my nose is broken."]] },
      { text: 'Bring the deeds home to Big Clutch', at: 'garage', need: 'car' },
    ],
  },
] as Omit<Chapter, 'act'>[]).map(c => ({ ...c, act: 3 } as Chapter)));

/** Who has joined Jo's crew so far. */
export const crew = (story: number) => CHAPTERS.slice(0, story).map(c => c.recruit).filter(Boolean) as string[];

/** Where every chapter starts: the street outside the garage. */
export const garageSpot = () => mid('garage');
