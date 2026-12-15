// Contracts: Mari's repeatable side work once the debt is paid (and after the story ends). Each one is a short
// stepped job built from the same pieces as the heist chapters (missions/heist.ts), with places, cars and
// pay picked fresh every time. They pay better than street jobs and give the shop a reason to exist.
import type { Step } from './heist';
import type { Line } from './story';
import type { VKind } from '../vehicles/classes';

export interface Contract { title: string; pay: number; intro: Line[]; outro: Line[]; steps: Step[] }

const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0];
const PLACES: [string, string][] = [
  ['zone:mall', 'the Buckhead mall'], ['zone:stadium', 'the stadium'], ['zone:convention', 'the convention center'],
  ['zone:railyard', 'the railyard'], ['zone:park', 'the park'], ['seed:l5p', 'Little Five Points'],
  ['seed:o4w', 'the Fourth Ward'], ['seed:westend', 'the West End'], ['seed:midtown', 'Midtown'], ['seed:downtown', 'Downtown'],
];
const COLORS = ['#c0392b', '#1f6fb2', '#f2f2f2', '#1b1d21', '#e8b52a', '#2bb6a8'];
const MARI = 'Mari';

/** A fresh contract; level (contracts done so far) nudges the pay up a little each time. */
export function makeContract(level: number): Contract {
  const bonus = Math.min(1500, level * 100), kind = pick(['boost', 'runner', 'hot', 'haul'] as const);
  const [a, an] = pick(PLACES); let [b, bn] = pick(PLACES); while (b === a) [b, bn] = pick(PLACES);
  if (kind === 'boost') {
    const car = pick(['sports', 'suv', 'pickup', 'bike'] as VKind[]), name = { sports: 'sports car', suv: 'SUV', pickup: 'pickup', bike: 'motorbike' }[car as 'sports'];
    return {
      title: 'Contract: Special Order', pay: 1800 + bonus,
      intro: [[MARI, `Client wants a ${name}. There's one parked near ${an}. Bring it here without a scratch on it, or close enough.`]],
      outro: [[MARI, "Client's happy. I didn't ask what it's for, and neither should you."]],
      steps: [
        { text: `Find the ${name} near ${an}`, at: 'want', need: 'want', heat: 0, spawn: { id: 'want', kind: car, at: a, color: pick(COLORS) } },
        { text: 'Bring it to Big Clutch. The owner just called the cops', at: 'garage', need: 'want', heat: 2 },
      ],
    };
  }
  if (kind === 'runner') {
    // he runs somewhere far from the garage, so it's a real chase
    [b, bn] = pick(PLACES.filter(([id]) => ['zone:mall', 'zone:park', 'seed:midtown', 'seed:o4w', 'seed:l5p'].includes(id)));
    return {
      title: 'Contract: Skip Trace', pay: 2200 + bonus,
      intro: [[MARI, `A guy owes the shop real money and he just saw you coming. He's running for ${bn}. Run him off the road.`]],
      outro: [[MARI, "He paid. Funny how fast a wallet shows up after a fender meets a lamppost."]],
      steps: [
        { text: `Ram his car three times before he reaches ${bn}`, at: 'mark', chase: 3, need: 'car', spawn: { id: 'mark', kind: pick(['sedan', 'suv', 'van'] as VKind[]), at: 'garage', color: pick(COLORS), flee: b, lead: 600 } },
        { text: 'Take the cash off him', at: 'mark', need: 'foot', say: [['Debtor', 'All right, all right! It\'s in the glovebox. Take it and get the hell away from me.']] },
        { text: 'Bring the money back to Big Clutch', at: 'garage', need: 'car' },
      ],
    };
  }
  if (kind === 'hot') {
    return {
      title: 'Contract: Hot Delivery', pay: 2000 + bonus,
      intro: [[MARI, `Package at ${an}. Cops are already sniffing around it. Grab it and get it to ${bn}, and don't stop for anything.`]],
      outro: [[MARI, 'Delivered and you still have all your teeth. Good day at the office.']],
      steps: [
        { text: `Pick up the package at ${an}`, at: a, need: 'car' },
        { text: `Get it to ${bn} with the police on you`, at: b, need: 'car', heat: 3, time: true },
        { text: 'Lose the police', lose: true },
      ],
    };
  }
  return {
    title: 'Contract: Heavy Haul', pay: 1600 + bonus,
    intro: [[MARI, `A box truck full of engine parts is waiting at ${an}. Get it to the buyer at ${bn} before he changes his mind.`]],
    outro: [[MARI, 'Parts are in, money is in. That truck still smells like onions, by the way.']],
    steps: [
      { text: `Get in the box truck at ${an}`, at: 'truck', need: 'truck', spawn: { id: 'truck', kind: 'boxtruck', at: a, color: '#f2efe6' } },
      { text: `Drive it to ${bn}`, at: b, need: 'truck', time: true },
    ],
  };
}
