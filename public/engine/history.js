import { localDay, localMinute, mondayOf } from './dates.js';

export const LEGS = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'abductors', 'adductors'];

// The API converts pounds to kilos, so equal weights can differ by a few grams.
const WEIGHT_MARGIN = 0.05;
export const sameWeight = (a, b) => Math.abs(a - b) < WEIGHT_MARGIN;

// Hevy sends kilos and only tells the unit of the profile, not the one of each exercise. But 45 lb arrive as 20.41 kg,
// so the unit in which the weight is a round number is the one on the machine. 22 kg are also 48.5 lb: those tell nothing.
const LB = 0.45359237;
const isRound = (value, step, margin) => Math.abs(value - Math.round(value / step) * step) < margin;
export function unitOf(sets) {
  for (const { weight } of sets) {
    const kg = isRound(weight, .25, .006), lb = isRound(weight / LB, .5, .013);
    if (weight && kg !== lb) return kg ? 'kg' : 'lb';
  }
  return null;
}

export const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);
export const baseName = title => title.split('(')[0].trim().toLowerCase();

const EQUIPMENT = ['none', 'barbell', 'dumbbell', 'kettlebell', 'machine', 'plate', 'resistance_band', 'suspension'];

function equipmentOf(template, title) {
  // Hevy has no value for cables: they come as machines.
  if (template?.equipment === 'machine' && /cable|polea/i.test(title)) return 'cable';
  return EQUIPMENT.includes(template?.equipment) ? template.equipment : 'other';
}

// Turns the Hevy response into what the engine needs, oldest workout first.
export function readHistory(workouts, templates, timeZone) {
  const byId = new Map(templates.map(t => [t.id, t]));
  const exercises = new Map();

  const exerciseOf = ({ exercise_template_id: id, title }) => {
    if (!exercises.has(id)) {
      const template = byId.get(id);
      const name = template?.title ?? title;
      exercises.set(id, {
        id,
        title: name,
        muscle: template?.primary_muscle_group ?? 'other',
        equipment: equipmentOf(template, name),
        assisted: /assisted/.test(template?.type ?? '')
      });
    }
    return exercises.get(id);
  };

  return [...workouts]
    .sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))
    .map(workout => {
      const entries = new Map();
      const supersets = new Map();
      let last = null;
      for (const raw of workout.exercises) {
        const exercise = exerciseOf(raw);
        if (!entries.has(exercise.id)) entries.set(exercise.id, { exercise, sets: [], warmups: 0 });
        const entry = entries.get(exercise.id);
        for (const set of raw.sets) {
          if (set.type === 'warmup') entry.warmups++;
          else entry.sets.push({ weight: set.weight_kg > 0 ? set.weight_kg : 0, reps: set.reps ?? 0, rpe: set.rpe ?? null });
        }
        if (raw.sets.some(set => set.type !== 'warmup')) {
          last = exercise;
          if (raw.superset_id != null) {
            if (!supersets.has(raw.superset_id)) supersets.set(raw.superset_id, new Map());
            supersets.get(raw.superset_id).set(exercise.id, exercise);
          }
        }
      }
      const all = [...entries.values()];
      const day = localDay(workout.start_time, timeZone);
      return {
        day,
        week: mondayOf(day),
        minute: localMinute(workout.start_time, timeZone),
        minutes: Math.round((Date.parse(workout.end_time) - Date.parse(workout.start_time)) / 60000),
        entries: all.filter(entry => entry.sets.length), // exercises with at least one working set
        warmups: sum(all, entry => entry.warmups),
        last,
        supersets: [...supersets.values()].map(group => [...group.values()])
      };
    });
}

export const setsIn = workouts => sum(workouts, w => sum(w.entries, e => e.sets.length));

export const tonnesIn = workouts => sum(workouts, w => sum(w.entries, ({ exercise, sets }) =>
  exercise.assisted || exercise.equipment === 'resistance_band' ? 0 : sum(sets, s => s.weight * s.reps))) / 1000;

export function setsByMuscle(workouts) {
  const count = new Map();
  for (const { entries } of workouts) {
    for (const { exercise, sets } of entries) {
      if (['cardio', 'full_body', 'other'].includes(exercise.muscle)) continue;
      count.set(exercise.muscle, (count.get(exercise.muscle) ?? 0) + sets.length);
    }
  }
  return [...count].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets || (a.muscle < b.muscle ? -1 : 1));
}

function findRecords(lift) {
  const records = [];
  let best = 0, weighted = 0;
  lift.sessions.forEach((session, i) => {
    if (!session.weight) return;
    if (weighted >= 3 && session.weight - best >= WEIGHT_MARGIN) {
      records.push({
        lift, day: session.day, week: session.week,
        gain: session.weight - best,
        ratio: session.weight / best,
        gap: session.day - lift.sessions[i - 1].day
      });
    }
    best = Math.max(best, session.weight);
    weighted++;
  });
  return records;
}

// Everything known when the week that starts on `monday` closes on Sunday night.
export function factsAt(history, monday) {
  const end = monday + 6;
  const workouts = history.filter(w => w.day <= end);
  const lifts = new Map();
  for (const { day, week, entries } of workouts) {
    for (const { exercise, sets } of entries) {
      if (!lifts.has(exercise.id)) lifts.set(exercise.id, { ...exercise, unit: null, sessions: [] });
      lifts.get(exercise.id).unit = unitOf(sets) ?? lifts.get(exercise.id).unit; // the latest one that tells
      const weight = Math.max(...sets.map(s => s.weight));
      lifts.get(exercise.id).sessions.push({
        day, week, weight,
        reps: Math.max(...sets.map(s => s.reps)),
        repsAtWeight: Math.max(...sets.filter(s => sameWeight(s.weight, weight)).map(s => s.reps))
      });
    }
  }
  const records = [];
  for (const lift of lifts.values()) {
    lift.byReps = lift.equipment === 'resistance_band' || lift.sessions.every(s => !s.weight);
    lift.idle = end - lift.sessions.at(-1).day;
    if (!lift.byReps && !lift.assisted) records.push(...findRecords(lift));
  }
  return { monday, end, workouts, week: workouts.filter(w => w.week === monday), lifts, records };
}
