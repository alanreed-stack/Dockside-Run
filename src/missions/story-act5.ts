// Act 5: the Neon Kings. With Crane gone, a street-racing crew led by Tia Turbo moves in on the Southside:
// shaking down the BeltLine food trucks, swiping tools and fixing races. Jo answers with the new gear from
// Big Clutch (smoke, a taser, the marksman rifle) and settles it in the Dockside Grand Prix. PG-13 throughout.
import type { Chapter } from './story';

const MARI = 'Mari', JO = 'Jo', DASH = 'Dash', PATCH = 'Patch', RAY = 'Ray', KENJI = 'Kenji', TIA = 'Tia Turbo', GRITS = 'Grits', LOU = 'Lowkey Lou';

export const ACT5: Omit<Chapter, 'act'>[] = [
  {
    title: 'New Kid in Town', kind: 'heist', pay: 2000, stops: [], time: 0,
    intro: [
      [TIA, "So this is the famous Big Clutch. Smaller than I pictured."],
      [MARI, "And you are?"],
      [TIA, "Tia Turbo. The Neon Kings run the streets now. Your driver wants a race? West End, right now."],
      [DASH, "Jo, she's fast. Take the inside lines and don't let her draft you."],
    ],
    outro: [
      [TIA, "Okay. Okay! Lucky start. The Kings will be seeing you, Big Clutch."],
      [DASH, "That's what it looks like when somebody gets humbled."],
    ],
    steps: [
      { text: 'Drive to the start line in West End', at: 'seed:westend', need: 'car' },
      { text: 'Beat Tia Turbo to the Dome', at: 'zone:stadium', need: 'car', beat: 'tia',
        spawn: { id: 'tia', kind: 'sports', at: 'seed:westend', color: '#ff2e88', flee: 'zone:stadium', who: 'Tia', top: 285 },
        say: [[TIA, "Three, two... eh, just go!"]] },
    ],
  },
  {
    title: 'Smoke Show', kind: 'heist', pay: 2100, stops: [], time: 0,
    intro: [
      [KENJI, "The Neon Kings are charging the food trucks a 'parking fee'. Pay up or they block your window all night."],
      [JO, "Not on my BeltLine."],
      [RAY, "Careful. They like to call the police on anybody who argues. Take one of these."],
    ],
    outro: [
      [KENJI, "They cleared out. Said the BeltLine 'smells weird now'. That's just my kimchi, but okay."],
      [RAY, "Smoke and kimchi. Unbeatable combo."],
    ],
    steps: [
      { text: 'Drive to the BeltLine food trucks', at: 'beltline', need: 'car' },
      { text: 'Get out and talk to Kenji by the trucks', at: 'beltline', need: 'foot', hold: 4,
        say: [[KENJI, "That's them, the guys in the neon jackets. Oh no. One of them is on the phone."]] },
      { text: 'The Kings called the police. Throw a smoke grenade to cover your exit', smoke: true, heat: 3, give: 7,
        say: [[RAY, "Pick the smoke, throw it, and walk away like you meant to."]] },
      { text: 'Lose the police', lose: true },
      { text: 'Head back to Big Clutch', at: 'garage', need: 'car' },
    ],
  },
  {
    title: 'Shock Value', kind: 'heist', pay: 2200, stops: [], time: 0,
    intro: [
      [MARI, "Somebody walked off with my whole tool wall last night. Every wrench I own."],
      [PATCH, "Traffic cams have a teal van leaving at 3 a.m. Registered to one Grits McGee. Neon Kings."],
      [PATCH, "Don't wreck it. My tools are in there too. Here, a taser. Zap the van and its electrics cut out for a few seconds."],
    ],
    outro: [
      [GRITS, "Man, it's just wrenches! ...Okay, a lot of wrenches."],
      [MARI, "Every one of them is engraved. Go home, Grits."],
    ],
    steps: [
      { text: "Stop Grits McGee's van with the taser before he reaches the rail yard", zap: 'grits', give: 5,
        spawn: { id: 'grits', kind: 'van', at: 'seed:downtown', color: '#29e0c9', flee: 'zone:railyard', who: 'Grits', lead: 500, label: 'van', top: 230 } },
      { text: 'Take the van and its tools back to Big Clutch', at: 'garage', need: 'grits' },
    ],
  },
  {
    title: 'Engine Trouble', kind: 'heist', pay: 2300, stops: [], time: 0,
    intro: [
      [DASH, "The Kings have been fixing street races all year. Lowkey Lou keeps the ledger: who paid, who lost on purpose."],
      [RAY, "And he's driving it to a private plane at the airport as we speak."],
      [MARI, "Take the marksman rifle. Aim for the engine, not the man. I want that car smoking, not Lou."],
    ],
    outro: [
      [LOU, "My car! Do you know what that paint job cost?"],
      [DASH, "About the same as a fixed race, I'd guess."],
    ],
    steps: [
      { text: "Lowkey Lou is heading for the airport. Damage his car to stop it", hit: 'lou', hp: 40, give: 6,
        spawn: { id: 'lou', kind: 'sports', at: 'seed:l5p', color: '#f5d000', flee: 'zone:airport', who: 'Lou', lead: 400, top: 240 } },
      { text: "Grab the ledger from Lou's car", at: 'lou', need: 'foot', hold: 3,
        say: [[JO, "Glovebox. Of course it's in the glovebox."]] },
      { text: 'Bring the ledger to Mari', at: 'garage', need: 'car' },
    ],
  },
  {
    title: 'Dockside Grand Prix', kind: 'heist', pay: 3500, stops: [], time: 0,
    intro: [
      [TIA, "Lou's ledger is all over Squawk. Fine. One more race, no tricks. Buckhead to your garage. Winner runs the streets."],
      [MARI, "Nobody 'runs the streets'. But you're on. Jo?"],
      [JO, "I'll bring the car around."],
    ],
    outro: [
      [TIA, "...Fair and square. The Kings are out of the race-fixing business."],
      [TIA, "Maybe I could, I don't know, help out here sometime? I'm good with engines."],
      [MARI, "We'll see. Grab a broom, and we'll start there."],
      [DASH, "Welcome to Big Clutch. The coffee is terrible."],
    ],
    steps: [
      { text: 'Line up at the Grand Prix start in Buckhead', at: 'seed:buckhead', need: 'car' },
      { text: 'Race Tia from Buckhead to the finish at Big Clutch', at: 'garage', need: 'car', beat: 'tia',
        spawn: { id: 'tia', kind: 'sports', at: 'seed:buckhead', color: '#ff2e88', flee: 'garage', who: 'Tia', top: 300 },
        say: [[RAY, "And they're off! Live from the Dockside Grand Prix!"]] },
      { text: 'Victory lap done. Roll into the bay', at: 'garage', need: 'car', hold: 4,
        say: [[KENJI, "Free tacos for the winner! And, fine, the runner-up too."]] },
    ],
  },
];
