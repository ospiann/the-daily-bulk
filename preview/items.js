// Made-up data for the local gallery, one item for every shape the engine can produce.

const LONG = { id: '552AB030', title: 'Single Arm Triceps Pushdown (Cable)', equipment: 'cable' };
const SHORT = { id: '79D0BB3A', title: 'Bench Press (Barbell)', equipment: 'barbell' };
const OTHER = { id: '6A6C31A5', title: 'Lat Pulldown (Cable)', equipment: 'machine' };

const sameWeight = (weeks, exercise) => ({ exercise, weeks, weight: 37.5 });

const NEWS = {
  'same-weight-5': e => sameWeight(5, e),
  'same-weight-8': e => sameWeight(12, e),
  'legs-missing': () => ({ weeks: 4 }),
  'long-workout': () => ({ sets: 9, minutes: 107 }),
  'longest-workout': () => ({ minutes: 131 }),
  'shorter-week': () => ({ minutes: 34 }),
  'many-exercises': () => ({ count: 6 }),
  'muscle-overload': () => ({ muscle: 'triceps', sets: 14 }),
  streak: () => ({ weeks: 16 }),
  tonnage: () => ({ tonnes: 63.4 }),
  'same-time': () => ({ minute: 1122 }),
  'same-reps': () => ({ reps: 11 }),
  superset: e => ({ exercises: [e, OTHER] }),
  favorite: exercise => ({ exercise, sessions: 9, months: 3 }),
  'warmup-headliner': () => ({ warmups: 9, sets: 7 }),
  'fewer-days': () => ({ workouts: 2, usual: 4 }),
  'new-lineup': () => ({ fresh: 6, total: 17 }),
  'milestone-workout': () => ({ number: 150 }),
  'picked-last': exercise => ({ exercise, workouts: 5 }),
  'busiest-week': () => ({ sets: 83 }),
  pr: exercise => ({ exercise, gain: 2.5 }),
  'tiny-pr': exercise => ({ exercise, gain: 1 }),
  'comeback-pr': exercise => ({ exercise, gain: 5, days: 38 }),
  'pr-month': () => ({ records: 4 }),
  'pr-flood': () => ({ records: 6 }),
  'max-rpe': () => ({}),
  'one-set': () => ({}),
  'quiet-week': () => ({})
};

export const newsItem = (id, variant = 1, long = false) => ({ id, variant, ...NEWS[id](long ? LONG : SHORT) });

export const CHARACTERS = ['arms', 'legs', 'chest', 'shoulders', 'others'];
export const MOMENTS = [21, 45, 90, 180, 365];

// character: [name, equipment, cousin's equipment]
const LIFTS = {
  arms: ['Bicep Curl', 'dumbbell', 'cable'],
  legs: ['Squat', 'barbell', 'machine'],
  chest: ['Chest Fly', 'machine', 'dumbbell'],
  shoulders: ['Lateral Raise', 'dumbbell', 'cable'],
  others: ['Seated Row', 'cable', 'machine']
};

// Hevy's template ids, so the Spanish edition finds its names.
const IDS = {
  'Bicep Curl dumbbell': '37FCC2BB', 'Bicep Curl cable': 'ADA8623C', 'Squat barbell': 'D04AC939', 'Squat machine': 'CC35A01F',
  'Chest Fly machine': '78683336', 'Chest Fly dumbbell': '12017185', 'Lateral Raise dumbbell': '422B08F1', 'Lateral Raise cable': 'BE289E45',
  'Seated Row cable': '0393F233', 'Seated Row machine': '1DF4A847'
};

const lift = (name, equipment) =>
  ({ id: IDS[`${name} ${equipment}`], title: `${name} (${equipment[0].toUpperCase()}${equipment.slice(1)})`, equipment });

export function exItem(character, moment, kind = 'ex') {
  const [name, equipment, other] = LIFTS[character];
  const exercise = lift(name, equipment);
  const days = moment + 3;
  if (kind === 'cousin') return { kind, exercise, cousin: lift(name, other), days, sessions: 7 };
  const item = { kind, exercise, character, moment, days, byReps: false };
  return kind === 'back' ? { ...item, sameLoad: true } : item;
}

export function previewEdition({ news = [newsItem('quiet-week')], exFiles = [], correction = false } = {}) {
  return {
    week: { start: '2026-12-21', end: '2026-12-27' },
    opening: { days: [true, false, true, false, true, true, false], workouts: 4 },
    news,
    exFiles,
    report: {
      workouts: 4, sets: 71, tonnes: 23.7,
      employee: { muscle: 'chest', sets: 18 },
      mostWanted: { ...lift('Squat', 'barbell'), days: 19 },
      correction
    },
    sample: true
  };
}
