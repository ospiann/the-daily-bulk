import { fromISO, toISO } from '../public/engine/dates.js';

export const timeZone = 'UTC';

// Made-up catalogue. Titles follow Hevy's format, the ids are invented.
const CATALOGUE = [
  ['bench', 'Floor Press (Barbell)', 'chest', 'barbell'],
  ['benchdb', 'Floor Press (Dumbbell)', 'chest', 'dumbbell'],
  ['curl', 'Spider Curl (Dumbbell)', 'biceps', 'dumbbell'],
  ['curlbb', 'Spider Curl (Barbell)', 'biceps', 'barbell'],
  ['pushdown', 'Rope Pushdown (Cable)', 'triceps', 'machine'],
  ['squat', 'Box Squat (Barbell)', 'quadriceps', 'barbell'],
  ['legcurl', 'Standing Leg Curl (Machine)', 'hamstrings', 'machine'],
  ['press', 'Push Press (Barbell)', 'shoulders', 'barbell'],
  ['raise', 'Leaning Raise (Dumbbell)', 'shoulders', 'dumbbell'],
  ['row', 'Seal Row (Barbell)', 'upper_back', 'barbell'],
  ['pulldown', 'Wide Pulldown (Machine)', 'lats', 'machine'],
  ['shrug', 'Trap Bar Shrug', 'traps', 'other'],
  ['situp', 'Decline Sit Up', 'abdominals', 'none', 'reps_only'],
  ['pullapart', 'Pull Apart (Band)', 'shoulders', 'resistance_band'],
  ['dip', 'Dip (Assisted)', 'triceps', 'machine', 'bodyweight_assisted_reps'],
  ['bike', 'Air Bike', 'cardio', 'machine', 'duration'],
  ['carry', 'Suitcase Carry', 'forearms', 'kettlebell'],
  ['pullover', 'Pullover (Dumbbell)', 'lats', 'dumbbell']
];

export const templates = CATALOGUE.map(([id, title, primary_muscle_group, equipment, type = 'weight_reps']) =>
  ({ id, title, primary_muscle_group, equipment, type }));

export const set = (weight_kg, reps, more = {}) => ({ type: 'normal', weight_kg, reps, rpe: null, ...more });
export const sets = (count, weight, reps, more) => Array.from({ length: count }, () => set(weight, reps, more));

// lift('bench', sets(3, 60, 8), { superset_id: 0 })
export const lift = (id, list = sets(3, 40, 10), more = {}) =>
  ({ exercise_template_id: id, title: templates.find(t => t.id === id)?.title ?? id, superset_id: null, sets: list, ...more });

// workout('2031-03-03', [lift('bench')], { time: '18:00', minutes: 60 })
export function workout(date, exercises, { time = '18:00', minutes = 60 } = {}) {
  const start = Date.parse(`${date}T${time}:00Z`);
  return { start_time: new Date(start).toISOString(), end_time: new Date(start + minutes * 60000).toISOString(), exercises };
}

// The edition under test covers this week, Monday to Sunday.
export const MONDAY = '2031-06-02';

// day(-1, 2): Wednesday of the week before the edition's week.
export const day = (week, weekday = 0) => toISO(fromISO(MONDAY) + week * 7 + weekday);
