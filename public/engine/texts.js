// All copy of the paper, verbatim from SPEC.md except legs-missing 2 and 3.
// Only placeholders, numbers, plurals and equipment change.

const LB = 0.45359237;

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = [, , 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDINALS = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

// 0-999
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + words(n % 100) : '');
}

export const cap = text => text[0].toUpperCase() + text.slice(1);
const Words = n => cap(words(n));
const ordinalWord = n => words(n).replace(/[a-z]+$/, last => ORDINALS[last] ?? last.replace(/y$/, 'ie') + 'th');
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
export const noun = (n, word) => n === 1 ? word : word + 's';
export const count = (n, word) => `${n} ${noun(n, word)}`;

export function formatWeight(kg, unit) {
  return unit === 'lb' ? `${Number((kg / LB).toFixed(1))} lb` : `${Number(kg.toFixed(2))} kg`;
}

export const muscleName = muscle => muscle.replaceAll('_', ' ');

const PLURAL_MUSCLES = ['biceps', 'triceps', 'forearms', 'quadriceps', 'hamstrings', 'glutes', 'calves',
  'abductors', 'adductors', 'shoulders', 'lats', 'traps', 'abdominals'];

const GEAR = {
  barbell: 'bar', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', kettlebell: 'kettlebell',
  plate: 'plate', resistance_band: 'band', suspension: 'straps', none: 'floor', other: 'plate'
};
export const gearNoun = equipment => GEAR[equipment] ?? 'plate';

function clock(minute) {
  const hour = Math.floor(minute / 60);
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export const roundTonnes = tonnes => tonnes >= 10 ? Math.round(tonnes) : Number(tonnes.toFixed(1));

function tonnesText(tonnes) {
  const n = roundTonnes(tonnes);
  return `${n} ${noun(n, 'tonne')}`;
}

// Per id: one entry per variant, each tone returning [headline, punch].
const NEWS = {
  'same-weight-5': [{
    light: ({ weeks, exercise, loads }) => [
      loads ? `${Words(weeks)} weeks later, local lifter is back at the same weight`
        : `Local lifter repeats same weight for ${ordinalWord(weeks)} straight week`,
      `Sources close to the ${gearNoun(exercise.equipment)} describe the mood as "familiar."`],
    hevy: ({ weeks }) => [
      'The weight has filed for permanent residency',
      `${Words(weeks)} weeks. I went to journalism school for this.`]
  }],
  'same-weight-8': [{
    light: ({ weeks }) => [
      `Same weight, week ${weeks}. Reporters have stopped asking`,
      'The press conference was replaced by a recording of the last one.'],
    hevy: ({ exercise }) => {
      const gear = gearNoun(exercise.equipment);
      return [
        `Scientists confirm: the ${gear} ${gear === 'straps' ? 'are' : 'is'} now load-bearing furniture`,
        `I asked for a comment. The ${gear} had more to say.`];
    }
  }],
  'legs-missing': [{
    light: ({ weeks }) => [`Legs reported missing for ${ordinalWord(weeks)} straight week`,
      'The club remains "hopeful" ahead of the next fixture.'],
    hevy: ({ weeks }) => [`Leg day declared a cold case. No new leads in ${count(weeks, 'week')}`,
      'I have a corkboard. I have red string. I do not have a single squat.']
  }, {
    light: ({ weeks }) => [`Search for legs enters week ${weeks}`,
      'Volunteers checked behind the leg press. Nobody had been there.'],
    hevy: ({ weeks }) => [`Week ${weeks} without legs. The witnesses have stopped talking`,
      'The squat rack asked for a lawyer.']
  }, {
    light: ({ weeks }) => [`Club observes minute of silence as legs miss week ${weeks}`,
      'The calves requested their own.'],
    hevy: ({ weeks }) => [`${Words(weeks)} weeks. I put up missing posters for leg day`,
      'The leg press took one look and asked who that was.']
  }],
  'long-workout': [{
    light: ({ sets, minutes }) => [`${count(sets, 'set')} completed in ${count(minutes, 'minute')}. Officials remain confused`,
      'The match went to extra time. Then to more extra time.'],
    hevy: ({ sets, minutes }) => [`${count(sets, 'set')}. ${count(minutes, 'minute')}. The workout has entered its third act`,
      'I did the math twice. I was angry both times.']
  }],
  'many-exercises': [{
    light: ({ count: n }) => ['Lifter reportedly has commitment issues', `Tried ${count(n, 'new exercise')} once and never called them back.`],
    hevy: ({ count: n }) => [`${Words(n)} new ${noun(n, 'exercise')}. Not one made it to a second date`,
      `I interviewed all ${words(n)}. None knew about the others.`]
  }],
  'muscle-overload': [{
    light: ({ muscle, sets }) => [`${cap(muscleName(muscle))} ${verb(muscle, 'receive')} ${sets}-set love letter in single session`,
      'Other muscle groups declined to comment.'],
    hevy: ({ muscle, sets }) => [`${count(sets, 'set')} of ${muscleName(muscle)}. Diminishing returns have unionized`,
      'Leaked documents reveal the favorite. We all knew.']
  }, {
    light: ({ muscle, sets }) => [`${cap(muscleName(muscle))} ${verb(muscle, 'clock')} ${count(sets, 'set')} in one workout`,
      'The coach reportedly forgot there was a bench.'],
    hevy: ({ muscle, sets }) => [`${count(sets, 'set')} of ${muscleName(muscle)} in one workout`,
      `The first one got the message. The other ${sets - 1} were personal.`]
  }, {
    light: ({ muscle, sets }) => [`${cap(muscleName(muscle))} ${verb(muscle, 'attend')} ${sets}-set meeting`,
      'Attendees agree it could have been an email.'],
    hevy: ({ muscle, sets }) => [`I counted ${count(sets, 'set')} of ${muscleName(muscle)}`,
      "I ran out of fingers. I had to borrow the photographer's."]
  }],
  streak: [{
    light: ({ weeks }) => [`Lifter trains for ${ordinal(weeks)} straight week`, 'The couch has declined to comment.'],
    hevy: ({ weeks }) => [`${Words(weeks)} ${noun(weeks, 'week')} without a miss`, "I've been staking out your couch. Nobody came."]
  }],
  tonnage: [{
    light: ({ tonnes }) => [`Lifter moves ${tonnesText(tonnes)}`, 'Everything is back where it started'],
    hevy: ({ tonnes }) => [`${tonnesText(tonnes)} moved. Nothing was delivered`, "I've contacted the trucking union."]
  }],
  'same-time': [{
    light: ({ minute }) => [`Lifter arrives at ${clock(minute)} again`, 'Local clocks adjusted accordingly.'],
    hevy: ({ minute }) => [`${clock(minute)}. Every time`, "I don't need surveillance. I need a hobby."]
  }],
  'same-reps': [{
    light: ({ reps }) => [`Lifter stops at ${count(reps, 'rep')} again`, `${Words(reps + 1)} remains a rumor.`],
    hevy: ({ reps }) => [`Scientists believe lifter has never heard of the number ${reps + 1}`, `${Words(reps)} ${noun(reps, 'rep')}. Again. I've sent flashcards.`]
  }],
  'max-rpe': [{
    light: () => ['Nearly every set rated maximum effort', 'Analysts request a second number.'],
    hevy: () => ['You rated almost every set RPE 10', 'Your scale has one number.']
  }],
  'one-set': [{
    light: () => ['Every exercise limited to one set', 'Crowd demands an encore.'],
    hevy: () => ['One set of every exercise', 'You shook hands with every machine and left.']
  }],
  superset: [{
    light: ({ exercises: [a, b] }) => [`${a.title} and ${b.title} seen together again`, 'Both deny the rumors.'],
    hevy: () => ['Always in the same superset', 'I have a source inside the cable station.']
  }],
  favorite: [{
    light: ({ exercise }) => [`${exercise.title} named employee of the month`, 'Again'],
    hevy: ({ exercise }) => [`${exercise.title} wins again`, `I demanded an audit. ${exercise.title} runs the audit.`]
  }, {
    light: ({ exercise }) => [`${exercise.title} extends contract for another month`,
      'No other exercise was invited to the negotiations.'],
    hevy: ({ exercise, sessions }) => [`${exercise.title}. ${Words(sessions)} ${noun(sessions, 'time')} in 28 days`,
      "I've seen marriages with less contact."]
  }, {
    light: ({ exercise, months }) => [`${exercise.title} tops the rankings for ${ordinalWord(months)} straight month`,
      'The others are calling it a rebuilding year.'],
    hevy: ({ exercise }) => [`${exercise.title} is still your number one`,
      'I polled the other exercises. They asked to stay anonymous.']
  }],
  'warmup-headliner': [{
    light: ({ warmups, sets }) => [`Warm-up beats workout, ${warmups}–${sets}`, 'The workout has requested a rematch.'],
    hevy: ({ warmups, sets }) => [`${count(warmups, 'warm-up')}. ${count(sets, 'working set')}`,
      'You spent the whole workout getting ready for it.']
  }],
  'shorter-week': [{
    light: ({ minutes }) => [`Workouts average ${count(minutes, 'minute')}, the shortest in eight weeks`, 'Fans beat the traffic home.'],
    hevy: ({ minutes }) => [`${count(minutes, 'minute')} per workout. Your shortest week in eight`, 'I had just found parking.']
  }],
  'fewer-days': [{
    light: ({ workouts, usual }) => [`${Words(workouts)} ${noun(workouts, 'workout')} this week, down from the usual ${words(usual)}`,
      'The dumbbells report feeling well rested.'],
    hevy: ({ workouts, usual }) => [`${Words(workouts)} ${noun(workouts, 'workout')} instead of ${words(usual)}`,
      `I packed snacks for ${words(usual)}. I'm not asking questions.`]
  }],
  'new-lineup': [{
    light: ({ fresh }) => [`Transfer window opens: ${words(fresh)} ${noun(fresh, 'exercise')} join${fresh === 1 ? 's' : ''} in one week`,
      'The rest of the squad found out from this newspaper.'],
    hevy: ({ fresh, total }) => [
      `${Words(fresh)} of your ${count(total, 'exercise')} ${fresh === 1 ? "wasn't" : "weren't"} here last month`,
      "I had just learned everyone's names."]
  }],
  'milestone-workout': [{
    light: ({ number }) => [`Lifter completes workout number ${number}`,
      'The ceremony was moved so nobody would miss their next set.'],
    hevy: ({ number }) => [`Workout number ${number}`, "I've covered all of them. Nobody asked me to."]
  }],
  'picked-last': [{
    light: ({ exercise, workouts }) => [`${exercise.title} picked last for ${ordinalWord(workouts)} straight workout`,
      'It has stopped tying its shoes.'],
    hevy: ({ exercise, workouts }) => [`${exercise.title} goes last. ${Words(workouts)} ${noun(workouts, 'workout')} in a row`,
      'I asked how it feels. It said, "Is it my turn yet?"']
  }],
  'busiest-week': [{
    light: ({ sets }) => [`${count(sets, 'set')} in one week, the most in eight weeks`, 'Stadium lights were left on out of respect.'],
    hevy: ({ sets }) => [`${count(sets, 'set')} this week. Your highest in eight`, "I count them for a living. I'd like a raise."]
  }],
  'longest-workout': [{
    light: ({ minutes }) => [`Workout reaches ${count(minutes, 'minute')}, longest in 20 sessions`,
      'The national anthem was played a second time.'],
    hevy: ({ minutes }) => [`${count(minutes, 'minute')}. Your longest in 20 workouts`, 'I arrived young.']
  }],
  'quiet-week': [{
    light: () => ['No incidents reported this week', 'Editors in crisis.'],
    hevy: () => ['I found nothing. NOTHING', 'Do you know what that does to a journalist?']
  }],
  pr: [{
    light: () => ['Lifter accidentally demonstrates measurable progress', 'Observers praised the result and asked who authorized it.'],
    hevy: () => ['New PR. Officials demand a recount', 'I had a whole exposé ready. Thanks for ruining it.']
  }, {
    light: ({ exercise }) => [`${exercise.title} reaches new all-time high`, 'Market analysts credit the lifting.'],
    hevy: ({ exercise }) => [`New ${exercise.title} PR. Nobody warned me`, 'I had dinner plans. Now I have a front page.']
  }, {
    light: ({ exercise, gain }, unit) => [`Old ${exercise.title} record politely asked to leave`,
      `It was escorted out by ${formatWeight(gain, unit)}.`],
    hevy: ({ exercise }) => [`You beat your best ${exercise.title}`, 'The loser was also you. Neither of you returned my calls.']
  }],
  'pr-month': [{
    light: ({ records }) => [`${cap(ordinalWord(records))} record this month`, 'The engraver has requested overtime.'],
    hevy: ({ records }) => [`${Words(records)} ${noun(records, 'PR')} in a month`, "I'm running out of insults. I hope you're happy."]
  }, {
    light: ({ records }) => [`${Words(records)} ${noun(records, 'record')} in a month. Trophy cabinet seeks planning permission`,
      'The neighbors have concerns about the height.'],
    hevy: ({ records }) => [`${Words(records)} ${noun(records, 'PR')} in 28 days. I'm out of adjectives`,
      'My editor suggested "heavy." I\'m considering it.']
  }, {
    light: ({ records }) => [`Record book reprinted for the ${ordinalWord(records)} time this month`,
      'The printer has stopped closing the file.'],
    hevy: ({ records }) => [`${cap(ordinalWord(records))} PR this month. I brought a stamp`,
      'Filling out the form by hand was hurting my wrist.']
  }],
  'comeback-pr': [{
    light: ({ exercise, days }) => [`${exercise.title} returns after ${count(days, 'day')}, breaks all-time record`,
      'Officials are reviewing whether practice is necessary.'],
    hevy: ({ exercise, days }) => [`${count(days, 'day')} without ${exercise.title}. Then a record`,
      'I ignored my novel for years. It did not improve.']
  }, {
    light: ({ exercise }) => [`${exercise.title} comes out of retirement, sets record`, 'The farewell tour has been cancelled.'],
    hevy: ({ exercise, days }) => [`${count(days, 'day')} off, and ${exercise.title} sets a record`,
      'I took two days off and forgot my password.']
  }, {
    light: ({ exercise, days }) => [`${exercise.title} sets record on first day back`,
      `Rivals demand to know what it did for ${count(days, 'day')}.`],
    hevy: ({ exercise, days }) => [`${exercise.title} came back after ${count(days, 'day')} and broke the record`,
      "It won't say where it's been. I'm following it."]
  }],
  'pr-flood': [{
    light: ({ records }) => [`${records} all-time weight ${noun(records, 'record')} ${records === 1 ? 'falls' : 'fall'} in one week`,
      'The old ones never got to unpack.'],
    hevy: ({ records }) => [`${records} all-time weight ${noun(records, 'PR')} in one week`,
      "This isn't a newspaper anymore. It's your fan club, and I'm the treasurer."]
  }],
  'tiny-pr': [{
    light: ({ exercise, gain }, unit) => [`${exercise.title} record broken by ${formatWeight(gain, unit)}`,
      'Officials confirmed it with a magnifying glass.'],
    hevy: ({ gain }, unit) => [`New PR, by ${formatWeight(gain, unit)}`, 'My notebook weighs more. Front page anyway.']
  }]
};

function verb(muscle, base) {
  return PLURAL_MUSCLES.includes(muscle) ? base : base + 's';
}

// The two Rep Report stories; the summary after them has no jokes.
export const employeeText = ({ muscle, sets }, tone) => tone === 'light'
  ? { headline: `${cap(muscleName(muscle))} named employee of the week with ${count(sets, 'set')}`, punch: 'The prize is more sets.' }
  : { headline: `${count(sets, 'set')} of ${muscleName(muscle)}. Employee of the week`,
    punch: `I asked who voted. It was you. ${sets === 1 ? 'Once' : `All ${sets} times`}.` };

export const wantedText = ({ title, days }, tone) => tone === 'light'
  ? { headline: `Have you seen ${title}? Last trained ${count(days, 'day')} ago`, punch: "Approach slowly. It may ask where you've been." }
  : { headline: `Wanted: ${title}. Missing for ${count(days, 'day')}`, punch: "It's at your gym. It's been there the whole time." };

export const variantsOf = id => NEWS[id].length;

export function newsText(item, tone, unit) {
  const [headline, punch] = NEWS[item.id][(item.variant ?? 1) - 1][tone](item, unit);
  return { headline, punch };
}

const MOMENTS = [21, 45, 90, 180, 365];

const QUESTIONS = {
  21: () => 'How are things between you two?',
  45: t => `${t.days} days out. How are you handling it?`,
  90: () => 'Do you see a comeback?',
  180: t => `${t.Six} months now. Still following the team?`,
  365: t => `It's been ${t.aYear}. Any regrets?`,
  back: () => 'How does it feel to be back?'
};

const ANSWERS = {
  arms: {
    21: "Honestly, I don't get it. I thought everything was fine.",
    45: 'I still warm up every day. You know, just in case.',
    90: "We're on a break. That's what I've been telling people.",
    180: 'Of course I watch every session. From the rack. Quietly.',
    365: 'None. Why, did they say something about me?',
    back: "I always believed. Ask anyone. I wouldn't stop talking about it."
  },
  legs: {
    21: "I'm not upset. Write that down. Not upset.",
    45: 'I was the foundation of that program. Look it up.',
    90: "I've moved on. Next question. I said next question.",
    180: "I don't follow them. I just happen to know every session by heart.",
    365: 'One. I should have quit first.',
    back: 'Interesting. Suddenly everybody needs legs.'
  },
  chest: {
    21: "I'm not worried. I'm the reason people show up.",
    45: "Let's be honest, nobody at a party asks about the lateral raise.",
    90: 'Every team has a rebuilding year. Theirs started when I left.',
    180: "They're still a team? Without me? Good for them.",
    365: 'For me? No. For them? How long is this interview?',
    back: 'I never doubted it. I had this interview ready.'
  },
  shoulders: {
    21: "We hit a plateau. It happens. We're working on it.",
    45: "The numbers don't show it, but I feel really close to a breakthrough.",
    90: "I've had time to reflect. Next season is our season.",
    180: "I've been putting in the work. You can't see it yet. Nobody can.",
    365: 'No regrets. Everything is going according to plan. The plan is long.',
    back: 'This is the year. I said that last year too, but this is the year.'
  },
  others: {
    21: 'Who? Oh, right. Yeah, we trained together. I think.',
    45: 'Sorry, which lifter was this again?',
    90: "I meet a lot of people. You'd have to show me a photo.",
    180: 'Which team?',
    365: "I'd have to remember something to regret it.",
    back: "It's great to finally meet them."
  }
};

const MESSAGES = {
  arms: {
    21: t => `It's been ${t.days} days. Is there someone else?`,
    45: t => `I still have your ${t.byReps ? 'rep count' : 'preferred weight'} saved. You could've just said goodbye.`,
    90: () => "I told everyone you were just busy. They've stopped asking.",
    180: t => `${t.Six} months. I told myself I wouldn't text. Look at me.`,
    365: t => `Happy belated anniversary! ${t.OneYear} since we last talked. I made a playlist.`,
    back: () => 'You came back. I never even left the rack.'
  },
  legs: {
    21: t => `${t.days} days. Not that I'm counting.`,
    45: () => 'I carried this whole relationship. You know I did.',
    90: () => 'Please stop telling people we used to train together.',
    180: t => `${t.Six} months. I've had other offers.`,
    365: t => `${t.OneYear}. I kept your spot. Out of spite.`,
    back: () => 'Oh, so NOW you remember my name.'
  },
  chest: {
    21: t => `${t.days} days without me. Bold strategy.`,
    45: () => "People still ask you about me, don't they?",
    90: t => `${t.days} days. I assume you still tell people about us.`,
    180: t => `${t.Six} months. It must be exhausting, pretending you don't miss me.`,
    365: t => `${t.OneYear} without me and you still introduce yourself with my numbers.`,
    back: () => 'They always come back.'
  },
  shoulders: {
    21: () => "I know we've been stuck. I can change.",
    45: t => `What if we try again, just ${t.byReps ? 'one more rep' : 'a little heavier'}? No pressure.`,
    90: () => "I've been working on myself. This time we'll progress. I promise.",
    180: t => `${t.Six} months off did me good. I'm ready to progress now. Are you?`,
    365: t => `It's been ${t.aYear}. New me. Same ${t.byReps ? 'reps' : 'weight'}, but new me.`,
    back: t => 'This time is different.' + (t.sameLoad ? ` (It's the same ${t.byReps ? 'rep count' : 'weight'}.)` : '')
  },
  others: {
    21: t => `Hi, it's ${t.title}. We met at the gym?`,
    45: t => `It's ${t.title} again. New phone?`,
    90: () => 'This number is no longer trying to reach you.',
    180: () => 'Who is this? I have you saved as "Gym, maybe."',
    365: () => 'Happy birthday! Sorry, wrong person.',
    back: () => 'Sorry, who is this?'
  }
};

const VERSION = { none: 'no-equipment', resistance_band: 'band', other: 'other' };
const THINGS = {
  barbell: 'a barbell', dumbbell: 'dumbbells', cable: 'a cable', machine: 'a machine', kettlebell: 'a kettlebell',
  plate: 'a plate', resistance_band: 'a band', suspension: 'straps', none: 'the floor', other: 'whatever that is'
};

function cousinText({ exercise, cousin, days, sessions }, tone) {
  const version = VERSION[cousin.equipment] ?? cousin.equipment;
  const things = THINGS[cousin.equipment] ?? THINGS.other;
  if (tone === 'light') {
    return {
      intro: `${exercise.title} opens up`,
      question: null,
      answer: `I just want to know what the ${version} version has that I don't. Besides ${things}.`
    };
  }
  return {
    intro: LEAKED,
    messages: [{ day: days, text: `${count(sessions, 'session')} with the ${version} version. What do they have that I don't? Don't say ${things}.` }]
  };
}

const LEAKED = "LEAKED: the messages they didn't want you to read";

// The Ex Files in any language: each copy brings its own lines and words.
export function exTextWith({ QUESTIONS, ANSWERS, MESSAGES, LEAKED, cousinText, opensUp, tellsTime, timeWords }) {
  // Placeholder values for an absence of `days` days.
  const timeAway = days => timeWords(days, Math.max(6, Math.floor(days / 30.4375)), Math.max(1, Math.floor(days / 365.25)));

  return (item, tone) => {
    if (item.kind === 'cousin') return cousinText(item, tone);
    const { exercise, character, moment, days, byReps, sameLoad, kind } = item;
    const back = kind === 'back';

    if (tone === 'light') {
      const key = back ? 'back' : moment;
      return { intro: opensUp(exercise.title), question: QUESTIONS[key](timeAway(days)), answer: ANSWERS[character][key] };
    }

    const reached = MOMENTS.filter(m => m <= moment);
    const messages = reached.map(m => {
      const text = day => MESSAGES[character][m]({ ...timeAway(day), byReps, title: exercise.title });
      // The current message tells the real months or years, so its day separator has to agree.
      const real = !back && m === moment && tellsTime.test(text(m));
      return { day: real ? days : m, text: text(real ? days : m) };
    });
    if (back) messages.push({ day: days, text: MESSAGES[character].back({ byReps, sameLoad }) });
    return { intro: LEAKED, messages: messages.slice(-3) };
  };
}

export const exText = exTextWith({
  QUESTIONS, ANSWERS, MESSAGES, LEAKED, cousinText,
  opensUp: title => `${title} opens up`,
  tellsTime: /months|year/i,
  timeWords: (days, months, years) => {
    const span = `${words(years)} ${noun(years, 'year')}`;
    return { days, Six: Words(months), OneYear: cap(span), aYear: years === 1 ? 'a year' : span };
  }
});

export function openingText(workouts, tone) {
  const line = tone === 'light' ? 'Full coverage starts now.'
    : workouts === 1 ? 'I was there for it.' : `I was there for all ${words(workouts)}.`;
  return { count: count(workouts, 'workout'), line };
}

export const CORRECTION = 'Correction: legs were reported missing last week. They have been found.';
export const QUIET_DAYS = "Quiet days at the gym. The newsroom will be here when you're back.";
export const NEW_ACCOUNT = 'Our reporters just got here. Log a few more workouts.';

const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// Fixed text of the screens and the player. Same keys as UI in texts-es.js.
export const UI = {
  sections: { news: 'Barbell Wire', records: 'PR & Prejudice', exes: 'The Ex Files', report: 'Rep Report' },
  weekDates: (start, end) => dates.formatRange(start, end).replace(/(\d+)\s–\s(\d+,)/, '$1–$2'),
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  sample: 'Sample edition', weekly: 'Weekly edition',
  yourWeek: 'Your week in training', trained: 'trained',
  week: 'Week', weekNumber: n => `week ${n}`, weeks: n => count(n, 'week'), sets: n => count(n, 'set'),
  warmup: 'Warm-up', workout: 'Workout', thisWeek: 'This week', usual: 'Usual',
  legDay: 'Leg day', missing: 'Missing',
  exclusive: 'Exclusive interview.', backAfter: n => `Back after ${n} days`,
  notTrained: n => `Not trained in ${n} days`, lastTrained: n => `Last trained ${n} days ago`, day: n => `Day ${n}`,
  report: { workouts: n => noun(n, 'Workout'), sets: n => noun(n, 'Set'), tonnes: n => noun(n, 'Tonne') },
  employee: 'Employee of the Week', mostWanted: 'Most Wanted',
  next: 'Next edition: Monday', tones: { light: 'Light Roast', hevy: 'Hevy Roast' }, readAs: name => `Read it as ${name}`, replay: 'Replay',
  madeUp: 'Sample edition with made-up data.',
  credit: 'by ospiann',
  legal: 'Made by ospiann. Independent companion for Hevy. Not operated, sponsored or endorsed by Hevy.',
  privacy: 'Privacy',
  pick: 'Pick your edition', light: 'Serious sports coverage of your week.', hevy: 'Same week. Angrier journalist.',
  open: 'Open', hold: 'Hold to open', pause: 'Pause', play: 'Play', nav: 'Sections',
  share: 'Share', shareAll: 'Share all', making: 'Making it…', makingAll: (a, b) => `Making ${a} of ${b}…`, shareNow: 'Tap to share',
  desk: {
    line: 'Your real gym workouts, turned into a satirical newspaper.',
    connect: 'Connect with Hevy', sample: 'Read a sample edition',
    reads: 'We only read your workouts and exercises. Our server does not store them.',
    printing: 'Printing your edition…', pages: (a, b) => `${a} of ${b} pages`, retry: 'Try again', disconnect: 'Disconnect',
    // notices: [title, text]
    denied: ['No access, no story', 'You declined the access in Hevy. Connect whenever you like, or read the sample.'],
    login: ['The connection did not go through', 'Hevy did not confirm your access. Try connecting again.'],
    session: ['Your press pass expired', 'Connect with Hevy again to print your edition.'],
    limit: ['Too many readers at once', 'Hevy is not taking more requests right now. Wait 5 minutes and try again.'],
    hevy: ['Hevy is not answering', 'We did not print your edition, because part of your history is missing. Try again in a while.'],
    setup: ['The newsroom has no phone line yet', 'This copy of The Daily Bulk has no Hevy credentials. You can still read the sample.'],
    offline: ['We could not disconnect you', 'Check your internet connection and try again.'],
    disconnected: ['Disconnected', 'Your workouts are gone from this browser. To revoke the access as well, open Hevy and go to “Apps and AI plugins”.']
  }
};
