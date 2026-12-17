// "Squawk", the made-up social app on Jo's phone. Locals post about what she gets up to (wanted stars, wrecks,
// races, story beats) and about everyday city life and its parody brands. Every handle and brand is invented.
import { S } from '../state';
import { $ } from '../config';
import { DIST, districtAt } from '../world/districts';

export interface Post { who: string; text: string; at: number; likes: number; you?: boolean }
export const posts: Post[] = [];
export let unread = 0;
export const readAll = () => { unread = 0; ping(); };

const HANDLES = ['@peachfuzz404', '@grits_n_bits', '@peachrail_mike', '@kudzuqueen', '@l5p_skater', '@sweettea_tia', '@beltline_bae', '@connector_carl',
  '@westend_wes', '@o4w_otis', '@buckhead_brynn', '@midtown_maya', '@hotlanta_hank', '@pothole_patrol', '@yall_ok', '@dirtyspritegranny'];
const pickOf = <T>(a: T[]) => a[(Math.random() * a.length) | 0];
export const where = () => DIST[districtAt(S.player.x, S.player.y)].name;

// what people say when Jo does something; {d} is the district she's in
const EVENTS: Record<string, string[]> = {
  star1: ['somebody just ran a red in {d} with a cop right there 💀', 'police lights in {d} again. ain\'t even noon somewhere', 'why is a cruiser doing 80 through {d}'],
  star3: ['three cop cars chasing ONE car through {d} rn', 'whoever this is in {d}, they are NOT stopping', 'just watched a chase go past the bodega in {d}. my coffee is everywhere'],
  star4: ['there is a HELICOPTER over {d} what did they DO', 'chopper spotlight on my street in {d}, going back to bed', 'news chopper or police chopper over {d}? either way, wild'],
  star5: ['ROADBLOCKS in {d}. whole street shut down. I just wanted wings', 'five-alarm chase energy in {d} tonight', 'this is the craziest thing I\'ve seen in {d} and I\'ve lived here 30 years'],
  wreck: ['car just turned into a barbecue in {d} 🔥', 'somebody\'s insurance agent is crying in {d}', 'smoke over {d}. a car just gave up on life'],
  runover: ['somebody got hit in {d}. please slow down out here', 'hit and run in {d}. if you saw a car speeding off, call it in', 'another pedestrian hurt in {d}. drivers are wild'],
  down: ['shots fired in {d} and somebody didn\'t make it. stay inside y\'all', 'police tape going up in {d}. praying for that family', 'news says a person was killed in {d} today. this city, man'],
  ko: ['cops bagged somebody in {d} with the beanbag gun. down like a sack of grits', 'chase in {d} just ended the hard way'],
  race: ['street race through {d} just now. whoever won, my ears are still ringing', 'saw a car fly past at like 120 in {d}. respect but also no'],
  job: ['shout out to the courier who got my order across town in record time', 'my rideshare driver drove like they were in a movie. 5 stars?', 'Big Clutch Garage got my car back to me in one piece. unlike last time'],
  shove: ['some lady in a yellow jacket just shoved a guy into a hedge in {d}', 'saw a scuffle on the sidewalk in {d}. y\'all chill'],
  game: ['Kudzu home game tonight. Downtown is already parked solid 🌿', 'green and gold everywhere around the Dome. LET\'S GO KUDZU', 'gave up driving to the game, walking from Midtown. pray for me', 'tailgate smoke so thick by the Dome you can see it from the Connector'],
  trucks: ['the taco truck on the BeltLine has a line 40 deep and honestly worth it', 'Smoke Signals BBQ is parked by the trail today. you\'re welcome', 'the grilled cheese truck guy called me "boss" and I\'ve never felt so seen', 'food truck row on the BeltLine is back. my wallet says no, my heart says yes'],
  storm: ['the sky over the city just turned green. stay in y\'all ⛈️', 'roads are a river already. classic summer storm', 'thunder so loud my dog is under the fridge'],
};
const CHAPTER = ['heard Big Clutch is mixed up in something. good for Mari honestly', 'word around the Ward is Lenny Vale is not happy', 'something\'s going on down at the docks. lot of trucks at 3am',
  'who is the lady in the yellow jacket everyone keeps talking about', 'Peachline Tower security looked NERVOUS today'];
const AMBIENT = [
  "Clucky's Chicken really said 'spicy' and meant it. my soul left my body", 'Kudzu Koffee line is around the block AGAIN', 'whoever keeps parking on the BeltLine, I see you',
  'Fizz-O Mart has the blue slushie back. this city is healing', 'the Connector at 5pm is a war crime', 'Sizzlanta Wings lemon pepper wet is the official state food. no debate',
  'Burnt Toast Bakery sold out of peach hand pies by 8am. who is waking up that early', 'Neon Noodle at 2am hits different', 'pothole on my street now has its own zip code',
  'saw a guy walking a cat on a leash in Little Five. normal Tuesday', 'Gritsy\'s Diner waitress called me sugar and I paid double. worth it', 'pollen season got me looking like a yellow highlighter',
  'Vinyl Vortex found me a record I been looking for since 2009', 'Peach 98.1 played the same song 4 times in an hour and I\'m not even mad', 'Dough-Nutz is open 24/7 and that should be illegal',
  'why does every apartment in Midtown cost a kidney', 'the airport security line is longer than my last relationship', 'PeachRail was on time today. screenshotting this for proof',
];

let cool: Record<string, number> = {}, ambientT = 20, lastRain = 0;

export function post(text: string, who = pickOf(HANDLES), you = false) {
  posts.unshift({ who, text, at: S.clock, likes: (Math.random() * 300) | 0, you });
  if (posts.length > 40) posts.pop();
  unread++; ping();
}

/** Something Jo did; people post about it now and then (the same kind of thing at most every 25 s). */
export function feedEvent(kind: string, extra?: string) {
  if ((cool[kind] || -99) > S.clock - 25) return; cool[kind] = S.clock;
  if (kind === 'chapter') { if (extra) post(pickOf(CHAPTER)); return; }
  const lines = EVENTS[kind]; if (!lines) return;
  if (kind === 'job' && Math.random() < .5) return;
  setTimeout(() => post(pickOf(lines).replace('{d}', where())), 1500 + Math.random() * 3000);
}

/** Everyday posts every minute or so, and the storm when the rain comes in. */
export function tickFeed(dt: number, rain: number) {
  if ((ambientT -= dt) <= 0) { ambientT = 45 + Math.random() * 60; post(pickOf(AMBIENT)); }
  if (rain > .5 && lastRain <= .5) feedEvent('storm'); lastRain = rain;
}

function ping() { const p = $('ping'); p.textContent = unread ? `📱 ${unread}` : ''; p.hidden = !unread; }

export function resetFeed() { posts.length = 0; unread = 0; cool = {}; ambientT = 15; post('new phone who dis. jk welcome to Squawk 🦜', '@squawk'); unread = 0; ping(); }
