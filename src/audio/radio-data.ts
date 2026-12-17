// Words for the car radio: song titles, made-up artists, DJ chatter and ads for the city's parody brands.
// Every name here is invented for the game.
export interface Station { name: string; freq: string; genre: string; style: 'trap' | 'rnb' | 'country' | 'gospel' | 'talk'; dj: string }

export const STATIONS: Station[] = [
  { name: 'Peach', freq: '98.1', genre: 'Southern hip-hop', style: 'trap', dj: 'DJ Pothole' },
  { name: 'Slow Wine', freq: '104.7', genre: 'R&B', style: 'rnb', dj: 'Velvet Denise' },
  { name: 'Kudzu Country', freq: '93.3', genre: 'Country', style: 'country', dj: 'Big Earl' },
  { name: 'Glory', freq: '101.5', genre: 'Gospel', style: 'gospel', dj: 'Sister Pearl' },
  { name: 'The Heat', freq: '640 AM', genre: 'Talk', style: 'talk', dj: 'Rex Bolton' },
];

export const TITLE_A = ['Midnight on', 'Riding Through', 'Lost in', 'Sunday in', 'Rain over', 'Back Roads of', 'Neon', 'Summer in', 'Slow Dance in', 'Heaven Over'];
export const TITLE_B = ['Moreland', 'Ponce', 'the Connector', 'Little Five', 'the BeltLine', 'Peachtree', 'West End', 'the Old Fourth', 'Cascade', 'Edgewood'];
export const ARTISTS: Record<string, string[]> = {
  trap: ['Lil Kudzu', 'Young Pothole', 'PeachRail Boyz', 'Peach Fuzz', 'Chainlink Kev', 'Big Sweet Tea'],
  rnb: ['Velour', 'Honey Ward', 'The Satin Hours', 'Jasmine Rae', 'Midtown Mood', 'Cocoa Bloom'],
  country: ['Dusty Ray Walton', 'The Red Clay Ramblers', 'Lainey Pickett', 'Buck & the Pines', 'Cotton Hollow', 'Tammy Jo Ketchum'],
  gospel: ['The Sweet Auburn Choir', 'Brother Isaiah Mays', 'Grace Notes', 'The Lifted Voices', 'Mother Ruth & Family'],
};

export const DJ: Record<string, string[]> = {
  trap: ['Peach 98.1, the city\'s loudest trunk. Turn it UP.', 'If you\'re stuck on the Connector right now, this one\'s for you.', 'Shout out West End, shout out Bankhead, shout out everybody with a busted AC.', 'It\'s hot, it\'s humid, and this next one is hotter.'],
  rnb: ['Slow Wine, 104.7. Lights low, windows up.', 'This one goes out to everybody stuck in traffic with somebody they love.', 'Rain on the windshield and Slow Wine on the dial. That\'s a mood.', 'Stay smooth, Atlanta. More love songs after this.'],
  country: ['Kudzu Country 93.3, where the tea is sweet and the trucks are loud.', 'Big Earl here. If you see my dog, he\'s named Biscuit and he owes me money.', 'Pickup trucks, red clay and heartbreak, all day long.', 'Somebody call in and tell me why there\'s a traffic jam on a Sunday.'],
  gospel: ['Glory 101.5, lifting you up through rush hour.', 'Sister Pearl with you this morning. Somebody say amen.', 'If the Connector\'s got you down, look up, baby.', 'Rejoice, Atlanta, the rain is watering somebody\'s garden.'],
  talk: [
    'Caller says the city should paint the potholes gold so we can at least enjoy them. Rex likes it.',
    'Today\'s topic: is a hot dog a sandwich, and why does it matter at the Peachline Tower board meeting?',
    'We\'ve got a caller who says a yellow jacket lady jumped a car over a fire hydrant. Sir, it\'s 8 AM.',
    'Rex Bolton here, and I\'m going to say it: lemon pepper wet is a lifestyle, not a flavor.',
    'Breaking: police say the helicopter over Midtown last night was "routine." Folks, nothing about it was routine.',
    'Caller from Buckhead says traffic is the price of success. Caller from West End says he can\'t afford success.',
    'The weather guy says thunderstorms this afternoon. The weather guy says that every day. He\'s been right every day.',
    'A listener writes in: "Rex, why is every new apartment named after a tree they cut down?" Great question.',
  ],
};

export const ADS = [
  'Clucky\'s Chicken! Now with the Mega Cluck Box. So much chicken it needs its own seat belt.',
  'Fizz-O! The soda that fizzes back. Fizz-O: you can\'t handle the bubbles.',
  'First Peach Bank. We\'ve been holding your money since before you had any.',
  'Hustle Juice energy drink. Sleep is for people who aren\'t winning. Not a medical opinion.',
  'Peachtel Wireless. Five bars everywhere except where you actually are.',
  'Sizzlanta Wings: fifty flavors, one napkin. Good luck.',
  'Kudzu Koffee. It grows on you. Fast. Too fast, honestly.',
  'Big Clutch Garage. Mari fixes what the city breaks. No questions asked. Seriously, don\'t ask.',
  'Gritsy\'s Diner. Breakfast all day, because who\'s going to stop us?',
  'Dough-Nutz, open 24/7. We know why you\'re up. We don\'t judge.',
];
