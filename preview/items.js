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

// One exercise for every drawing.
export const EXAMPLES = Object.entries({
  machine: 'Back Extension (Hyperextension); Face Pull; Leg Extension (Machine); Leg Press Horizontal (Machine); Lying Leg Curl (Machine); Pull Up; Stair Machine; Triceps Pushdown; Chest Press (Machine); Leg Press (Machine); Seated Row (Machine); Treadmill; Elliptical Trainer; Rear Delt Reverse Fly (Machine); Rowing Machine; Seated Calf Raise; Triceps Dip; Air Bike; Back Extension (Machine); Battle Ropes; Belt Squat (Machine); Bench Press (Smith Machine); Preacher Curl (Machine); Chest Dip (Assisted); Chest Supported T Bar Row; Decline Bench Press (Machine); Glute Kickback (Machine); Hack Squat (Machine); Hip Abduction (Machine); Hip Thrust (Machine); Iso-Lateral High Row (Machine); Lateral Raise (Machine); Pendulum Squat (Machine); Seated Dip Machine; Seated Leg Curl (Machine); Seated Shoulder Press (Machine); Shrug (Machine); Ski Erg; Standing Leg Curls; Wrist Roller; My Own Machine',
  barbell: 'Bench Press (Barbell); Bent Over Row (Barbell); Bicep Curl (Barbell); Skullcrusher (Barbell); Squat (Barbell); Hip Thrust (Barbell); Incline Bench Press (Barbell); Decline Bench Press (Barbell); Preacher Curl (Barbell); Deadlift (Trap bar); Landmine 180',
  dumbbell: 'Chest Supported Reverse Fly (Dumbbell); Dumbbell Row; Front Raise (Dumbbell); Hammer Curl (Dumbbell); Bench Press (Dumbbell)',
  none: 'Crunch; Push Up; Running; Decline Crunch; Boxing; Climbing; Ring Dips; Swimming',
  cable: 'Lat Pulldown (Cable); Seated Cable Row - Bar Grip; Cable Fly Crossovers; Bicep Curl (Cable); Behind the Back Curl (Cable); Cable Core Pallof Press; Front Raise (Cable); Hip Abduction (Cable); Lateral Raise (Cable)',
  other: 'Ab Wheel; Ball Slams; Box Jump; Jump Rope; Sled Pull; Walking Lunge (Sandbag); Wall Sit',
  resistance_band: 'Band Pullaparts',
  suspension: 'Bicep Curl (Suspension)',
  kettlebell: 'Gorilla Row (Kettlebell); Kettlebell Around the World',
  plate: 'Lying Neck Curls (Weighted)'
}).flatMap(([equipment, titles]) => titles.split('; ').map(title => ({ id: title, title, equipment })));
