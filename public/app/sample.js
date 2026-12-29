// Made-up training history for the "Sample edition". Every date hangs from `now`.

// key: [Hevy's template id, title, muscle, equipment, top kg (0 = bodyweight), kg step, reps]
const EXERCISES = {
  bench: ['79D0BB3A', 'Bench Press (Barbell)', 'chest', 'barbell', 60, 2.5, 8],
  incline: ['07B38369', 'Incline Bench Press (Dumbbell)', 'chest', 'dumbbell', 24, 2, 10],
  pushdown: ['93A552C6', 'Triceps Pushdown (Cable)', 'triceps', 'machine', 30, 2.5, 12],
  lateral: ['422B08F1', 'Lateral Raise (Dumbbell)', 'shoulders', 'dumbbell', 10, 1, 15],
  curl: ['37FCC2BB', 'Bicep Curl (Dumbbell)', 'biceps', 'dumbbell', 14, 1, 10],
  hammer: ['7E3BC8B6', 'Hammer Curl (Dumbbell)', 'biceps', 'dumbbell', 16, 1, 11],
  squat: ['D04AC939', 'Squat (Barbell)', 'quadriceps', 'barbell', 90, 5, 6],
  rdl: ['2B4B7310', 'Romanian Deadlift (Barbell)', 'hamstrings', 'barbell', 80, 5, 9],
  extension: ['75A4F6C4', 'Leg Extension (Machine)', 'quadriceps', 'machine', 55, 5, 12],
  calf: ['E05C2C38', 'Standing Calf Raise (Machine)', 'calves', 'machine', 70, 5, 15],
  hanging: ['F8356514', 'Hanging Leg Raise', 'abdominals', 'none', 0, 0, 14],
  press: ['7B8D84E8', 'Overhead Press (Barbell)', 'shoulders', 'barbell', 40, 2.5, 7],
  pulldown: ['6A6C31A5', 'Lat Pulldown (Cable)', 'lats', 'machine', 55, 5, 10],
  row: ['0393F233', 'Seated Cable Row - V Grip (Cable)', 'upper_back', 'machine', 60, 5, 11],
  facepull: ['BE640BA0', 'Face Pull (Cable)', 'shoulders', 'machine', 25, 2.5, 15],
  fly: ['78683336', 'Chest Fly (Machine)', 'chest', 'machine', 45, 5, 12],
  skull: ['875F585F', 'Skullcrusher (Barbell)', 'triceps', 'barbell', 25, 2.5, 10],
  deadlift: ['C6272009', 'Deadlift (Barbell)', 'glutes', 'barbell', 110, 5, 5],
  legpress: ['C7973E0E', 'Leg Press (Machine)', 'quadriceps', 'machine', 160, 10, 10],
  legcurl: ['B8127AD1', 'Lying Leg Curl (Machine)', 'hamstrings', 'machine', 40, 5, 12],
  barrow: ['55E6546F', 'Bent Over Row (Barbell)', 'upper_back', 'barbell', 60, 2.5, 8]
};

// Weeks count back from the edition's week (0): 12 weeks of history before it.
const FIRST_WEEK = -12;

// Monday, Wednesday, Friday, Saturday. `from` and `to` are the first and last week an exercise is done.
const PROGRAM = [
  { weekday: 0, hour: 18, minute: 40, length: 62, lifts: [
    { key: 'bench', sets: 3, warmups: 2 }, { key: 'incline', sets: 3 }, { key: 'pushdown', sets: 3 },
    { key: 'curl', sets: 3, to: -6 }, { key: 'hammer', sets: 3, from: -5 }, { key: 'lateral', sets: 3 }] },
  { weekday: 2, hour: 7, minute: 10, length: 58, lifts: [
    { key: 'squat', sets: 4, warmups: 2 }, { key: 'rdl', sets: 3 }, { key: 'extension', sets: 3 },
    { key: 'calf', sets: 4 }, { key: 'hanging', sets: 3 }] },
  { weekday: 4, hour: 17, minute: 45, length: 66, lifts: [
    { key: 'press', sets: 3, warmups: 1 }, { key: 'pulldown', sets: 3 }, { key: 'row', sets: 3 },
    { key: 'fly', sets: 3, to: -5 }, { key: 'skull', sets: 3, from: -4 }, { key: 'facepull', sets: 3 }] },
  { weekday: 5, hour: 10, minute: 20, length: 55, lifts: [
    { key: 'deadlift', sets: 3, warmups: 2 }, { key: 'legpress', sets: 4 }, { key: 'barrow', sets: 3 },
    { key: 'legcurl', sets: 3 }] }
];

// The bench stalls: same 60 kg for the last five weeks. One entry per week, oldest first.
const BENCH = [52.5, 55, 57.5, 52.5, 55, 57.5, 55, 57.5, 60, 60, 60, 60, 60];
const BENCH_REPS = [8, 7, 8, 8, 7, 8, 7, 8, 8, 8, 7, 8, 8];

const START_JITTER = [0, 14, -9, 23, 6];
const LENGTH_JITTER = [0, 7, -4, 11, 3];

const template = key => {
  const [id, title, primary_muscle_group, equipment] = EXERCISES[key];
  return { id, title, primary_muscle_group, equipment, type: equipment === 'none' ? 'reps_only' : 'weight_reps' };
};

function exercise({ key, sets, warmups = 0 }, index, order) {
  const [id, title, , , top, step, reps] = EXERCISES[key];
  // Loads rotate through three steps, so no weight repeats two weeks in a row.
  const weight = key === 'bench' ? BENCH[index] : top - step * ((index + order) % 3);
  const best = key === 'bench' ? BENCH_REPS[index] : reps + (index + order) % 2;
  const working = Array.from({ length: sets }, (_, i) => ({
    type: 'normal',
    weight_kg: weight || null,
    reps: best - (i && 1 + (i + index) % 2), // the first set is always the best one
    rpe: i === sets - 1 && order % 2 === 0 ? 8 + ((index + order) % 3) / 2 : null
  }));
  const warm = Array.from({ length: warmups }, (_, i) =>
    ({ type: 'warmup', weight_kg: Math.round(weight * (0.4 + 0.25 * i) / 2.5) * 2.5, reps: 10 - 4 * i, rpe: null }));
  return { title, exercise_template_id: id, superset_id: null, sets: [...warm, ...working] };
}

export function sample(now = new Date()) {
  const monday = now.getDate() - ((now.getDay() + 6) % 7) - 7; // Monday of the last closed week
  const workouts = [];
  for (let week = FIRST_WEEK; week <= 0; week++) {
    const index = week - FIRST_WEEK;
    PROGRAM.forEach((session, d) => {
      if (week === -9 && d === 3) return; // one missed Saturday, so the 50th workout lands in the edition
      const jitter = (index + d) % 5;
      // The Date constructor takes care of month, year and daylight saving changes.
      const start = new Date(now.getFullYear(), now.getMonth(), monday + 7 * week + session.weekday,
        session.hour, session.minute + START_JITTER[jitter]);
      const end = new Date(start.getTime() + (session.length + LENGTH_JITTER[jitter]) * 60000);
      workouts.push({
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        exercises: session.lifts
          .filter(l => week >= (l.from ?? FIRST_WEEK) && week <= (l.to ?? 0))
          .map((l, order) => exercise(l, index, order))
      });
    });
  }
  return { workouts, templates: Object.keys(EXERCISES).map(template) };
}
