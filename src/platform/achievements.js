// Two trophies per game. Games announce them with a { type: 'trophy', id } event.
export const TROPHIES = [
  { id: 'pong-hard', game: 'pong', title: 'Paddle Master', desc: 'Beat the computer on Hard.' },
  { id: 'pong-rally', game: 'pong', title: 'Long Rally', desc: 'Keep a rally going for 20 hits.' },
  { id: 'snake-30', game: 'snake', title: 'Long Boy', desc: 'Grow the snake to length 30.' },
  { id: 'snake-bonus', game: 'snake', title: 'Fruit Hunter', desc: 'Eat 5 bonus fruits in one run.' },
  { id: 'breakout-5', game: 'breakout', title: 'Wall Breaker', desc: 'Clear layout 5.' },
  { id: 'breakout-clean', game: 'breakout', title: 'Flawless', desc: 'Clear a layout without losing a life.' },
  { id: 'stack-4', game: 'stackfall', title: 'Four at Once', desc: 'Clear 4 lines with one piece.' },
  { id: 'stack-10', game: 'stackfall', title: 'Level Ten', desc: 'Reach level 10.' },
  { id: 'sky-25', game: 'skyhop', title: 'Frequent Flyer', desc: 'Score 25 in one flight.' },
  { id: 'sky-50', game: 'skyhop', title: 'Ace Pilot', desc: 'Score 50 in one flight.' },
  { id: 'orbit-20', game: 'orbit', title: 'Star Hopper', desc: 'Make 20 captures in one run.' },
  { id: 'orbit-close', game: 'orbit', title: 'Close Call', desc: 'Make 5 close captures in one run.' },
  { id: 'echo-15', game: 'echo', title: 'Orb Collector', desc: 'Collect 15 orbs in one run.' },
  { id: 'echo-8', game: 'echo', title: 'Crowded Room', desc: 'Survive 5 seconds with 8 ghosts.' },
  { id: 'chroma-30', game: 'chroma', title: 'Colour Coded', desc: 'Pass 30 gates.' },
  { id: 'chroma-50', game: 'chroma', title: 'Prism', desc: 'Pass 50 gates.' },
  { id: 'beam-all', game: 'beam', title: 'Light Bringer', desc: 'Finish all 20 levels.' },
  { id: 'beam-3star', game: 'beam', title: 'Perfectionist', desc: 'Earn 3 stars on 10 levels.' },
  { id: 'tether-500', game: 'tether', title: 'Swinger', desc: 'Reach 500 m.' },
  { id: 'tether-1000', game: 'tether', title: 'Skyline', desc: 'Reach 1000 m.' },
];

export const trophyById = Object.fromEntries(TROPHIES.map((t) => [t.id, t]));
