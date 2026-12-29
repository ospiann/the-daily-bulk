import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newsText, variantsOf, exText, openingText, formatWeight, muscleName, gearNoun,
  CORRECTION, QUIET_DAYS, NEW_ACCOUNT
} from '../public/engine/texts.js';

const ex = (title, equipment = 'barbell') => ({ id: title, title, equipment });
const zercher = ex('Zercher Squat <&>');
const pallof = ex('Pallof Press', 'cable');

// Invented data for every news id.
const ITEMS = {
  'same-weight-5': { exercise: pallof, weeks: 6, byReps: false, weight: 20, reps: 7 },
  'same-weight-8': { exercise: pallof, weeks: 11, byReps: false, weight: 20, reps: 7 },
  'legs-missing': { weeks: 4 },
  'long-workout': { sets: 7, minutes: 102 },
  'longest-workout': { minutes: 133 },
  'many-exercises': { count: 13 },
  'muscle-overload': { muscle: 'upper_back', sets: 19 },
  streak: { weeks: 26 },
  tonnage: { tonnes: 37.4 },
  'same-time': { minute: 18 * 60 + 5 },
  'same-reps': { reps: 7 },
  'max-rpe': {},
  'one-set': {},
  superset: { exercises: [zercher, pallof] },
  favorite: { exercise: zercher, sessions: 7, months: 3 },
  'warmup-headliner': { warmups: 4, sets: 3 },
  'shorter-week': { minutes: 37 },
  'fewer-days': { workouts: 2, usual: 5 },
  'new-lineup': { fresh: 7, total: 13 },
  'milestone-workout': { number: 350 },
  'picked-last': { exercise: pallof, workouts: 6 },
  'busiest-week': { sets: 83 },
  pr: { exercise: zercher, gain: 2.5 },
  'comeback-pr': { exercise: zercher, gain: 5, days: 33 },
  'pr-month': { records: 5 },
  'pr-flood': { records: 8 },
  'tiny-pr': { exercise: pallof, gain: 1.25 },
  'quiet-week': {}
};

const render = (id, tone, extra, unit = 'kg') => {
  const { headline, punch } = newsText({ id, variant: 1, ...ITEMS[id], ...extra }, tone, unit);
  return `${headline} | ${punch}`;
};

const clean = text => {
  assert.ok(text, 'empty text');
  assert.doesNotMatch(text, /undefined|NaN|[{}]|\[object/);
};

test('every news id, tone and variant renders clean text', () => {
  assert.equal(Object.keys(ITEMS).length, 28);
  for (const id of Object.keys(ITEMS)) {
    for (const tone of ['light', 'hevy']) {
      for (let variant = 1; variant <= variantsOf(id); variant++) {
        const { headline, punch } = newsText({ id, variant, ...ITEMS[id] }, tone, 'lb');
        clean(headline);
        clean(punch);
      }
    }
  }
});

test('variant counts', () => {
  const three = ['legs-missing', 'muscle-overload', 'favorite', 'pr', 'pr-month', 'comeback-pr'];
  for (const id of Object.keys(ITEMS)) assert.equal(variantsOf(id), three.includes(id) ? 3 : 1, id);
});

test('quiet-week needs only its id', () => {
  assert.deepEqual(newsText({ id: 'quiet-week' }, 'light', 'kg'),
    { headline: 'No incidents reported this week', punch: 'Editors in crisis.' });
});

const EXACT = {
  'same-weight-5': [
    'Local lifter repeats same weight for sixth straight week | Sources close to the cable describe the mood as "familiar."',
    'The weight has filed for permanent residency | Six weeks. I went to journalism school for this.'],
  'same-weight-8': [
    'Same weight, week 11. Reporters have stopped asking | The press conference was replaced by a recording of the last one.',
    'Scientists confirm: the cable is now load-bearing furniture | I asked for a comment. The cable had more to say.'],
  'legs-missing': [
    'Legs reported missing for fourth straight week | The club remains "hopeful" ahead of the next fixture.',
    'Leg day declared a cold case. No new leads in 4 weeks | I have a corkboard. I have red string. I do not have a single squat.'],
  'long-workout': [
    '7 sets completed in 102 minutes. Officials remain confused | The match went to extra time. Then to more extra time.',
    '7 sets. 102 minutes. The workout has entered its third act | I did the math twice. I was angry both times.'],
  'many-exercises': [
    'Lifter reportedly has commitment issues | Tries 13 exercises in one workout, sticks to none.',
    'Thirteen exercises. Not one made it to a second date | I interviewed all thirteen. None knew about the others.'],
  'muscle-overload': [
    'Upper back receives 19-set love letter in single session | Other muscle groups declined to comment.',
    '19 sets of upper back. Diminishing returns have unionized | Leaked documents reveal the favorite. We all knew.'],
  streak: [
    'Lifter trains for 26th straight week | The couch has declined to comment.',
    "Twenty-six weeks without a miss | I've been staking out your couch. Nobody came."],
  tonnage: [
    'Lifter moves 37 tonnes | Everything is back where it started',
    "37 tonnes moved. Nothing was delivered | I've contacted the trucking union."],
  'same-time': [
    'Lifter arrives at 6:05 PM again | Local clocks adjusted accordingly.',
    "6:05 PM. Every time | I don't need surveillance. I need a hobby."],
  'same-reps': [
    'Lifter stops at 7 reps again | Eight remains a rumor.',
    "Scientists believe lifter has never heard of the number 8 | Seven reps. Again. I've sent flashcards."],
  'max-rpe': [
    'Nearly every set rated maximum effort | Analysts request a second number.',
    'You rated almost every set RPE 10 | Your scale has one number.'],
  'one-set': [
    'Every exercise limited to one set | Crowd demands an encore.',
    'One set of every exercise | You shook hands with every machine and left.'],
  superset: [
    'Zercher Squat <&> and Pallof Press seen together again | Both deny the rumors.',
    "Always in the same superset | I have a source inside the cable station."],
  favorite: [
    'Zercher Squat <&> named employee of the month | Again',
    'Zercher Squat <&> wins again | I demanded an audit. Zercher Squat <&> runs the audit.'],
  'warmup-headliner': [
    'Warm-up beats workout, 4–3 | The workout has requested a rematch.',
    '4 warm-ups. 3 working sets | You spent the whole workout getting ready for it.'],
  'shorter-week': [
    'Workouts average 37 minutes, the shortest in eight weeks | Fans beat the traffic home.',
    '37 minutes per workout. Your shortest week in eight | I had just found parking.'],
  'fewer-days': [
    'Two workouts this week, down from the usual five | The dumbbells report feeling well rested.',
    "Two workouts instead of five | I packed snacks for five. I'm not asking questions."],
  'new-lineup': [
    'Transfer window opens: seven exercises join in one week | The rest of the squad found out from this newspaper.',
    "Seven of your 13 exercises weren't here last month | I had just learned everyone's names."],
  'milestone-workout': [
    'Lifter completes workout number 350 | The ceremony was moved so nobody would miss their next set.',
    "Workout number 350 | I've covered all of them. Nobody asked me to."],
  'picked-last': [
    'Pallof Press picked last for sixth straight workout | It has stopped tying its shoes.',
    'Pallof Press goes last. Six workouts in a row | I asked how it feels. It said, "Is it my turn yet?"'],
  'busiest-week': [
    '83 sets in one week, the most in eight weeks | Stadium lights were left on out of respect.',
    "83 sets this week. Your highest in eight | I count them for a living. I'd like a raise."],
  'longest-workout': [
    'Workout reaches 133 minutes, longest in 20 sessions | The national anthem was played a second time.',
    '133 minutes. Your longest in 20 workouts | I arrived young.'],
  'quiet-week': [
    'No incidents reported this week | Editors in crisis.',
    'I found nothing. NOTHING | Do you know what that does to a journalist?'],
  pr: [
    'Lifter accidentally demonstrates measurable progress | Observers praised the result and asked who authorized it.',
    'New PR. Officials demand a recount | I had a whole exposé ready. Thanks for ruining it.'],
  'pr-month': [
    'Fifth record this month | The engraver has requested overtime.',
    "Five PRs in a month | I'm running out of insults. I hope you're happy."],
  'comeback-pr': [
    'Zercher Squat <&> returns after 33 days, breaks all-time record | Officials are reviewing whether practice is necessary.',
    '33 days without Zercher Squat <&>. Then a record | I ignored my novel for years. It did not improve.'],
  'pr-flood': [
    '8 all-time weight records fall in one week | The old ones never got to unpack.',
    "8 all-time weight PRs in one week | This isn't a newspaper anymore. It's your fan club, and I'm the treasurer."],
  'tiny-pr': [
    'Pallof Press record broken by 1.25 kg | Officials confirmed it with a magnifying glass.',
    'New PR, by 1.25 kg | My notebook weighs more. Front page anyway.']
};

test('exact text of variant 1 for every id in both tones', () => {
  assert.deepEqual(Object.keys(EXACT).sort(), Object.keys(ITEMS).sort());
  for (const [id, [light, hevy]] of Object.entries(EXACT)) {
    assert.equal(render(id, 'light'), light);
    assert.equal(render(id, 'hevy'), hevy);
  }
});

test('exact text of variants 2 and 3', () => {
  const expected = [
    ['legs-missing', 2, 'light', 'Search for legs enters week 4 | Volunteers checked behind the leg press. Nobody had been there.'],
    ['legs-missing', 2, 'hevy', 'Week 4 without legs. The witnesses have stopped talking | The squat rack asked for a lawyer.'],
    ['legs-missing', 3, 'light', 'Club observes minute of silence as legs miss week 4 | The calves requested their own.'],
    ['legs-missing', 3, 'hevy', 'Four weeks. I put up missing posters for leg day | The leg press took one look and asked who that was.'],
    ['muscle-overload', 2, 'light', 'Upper back clocks 19 sets in one workout | The coach reportedly forgot there was a bench.'],
    ['muscle-overload', 2, 'hevy', '19 sets of upper back in one workout | The first one got the message. The other 18 were personal.'],
    ['muscle-overload', 3, 'light', 'Upper back attends 19-set meeting | Attendees agree it could have been an email.'],
    ['muscle-overload', 3, 'hevy', "I counted 19 sets of upper back | I ran out of fingers. I had to borrow the photographer's."],
    ['favorite', 2, 'light', 'Zercher Squat <&> extends contract for another month | No other exercise was invited to the negotiations.'],
    ['favorite', 2, 'hevy', "Zercher Squat <&>. Seven times in 28 days | I've seen marriages with less contact."],
    ['favorite', 3, 'light', 'Zercher Squat <&> tops the rankings for third straight month | The others are calling it a rebuilding year.'],
    ['favorite', 3, 'hevy', 'Zercher Squat <&> is still your number one | I polled the other exercises. They asked to stay anonymous.'],
    ['pr', 2, 'light', 'Zercher Squat <&> reaches new all-time high | Market analysts credit the lifting.'],
    ['pr', 2, 'hevy', 'New Zercher Squat <&> PR. Nobody warned me | I had dinner plans. Now I have a front page.'],
    ['pr', 3, 'light', 'Old Zercher Squat <&> record politely asked to leave | It was escorted out by 2.5 kg.'],
    ['pr', 3, 'hevy', 'You beat your best Zercher Squat <&> | The loser was also you. Neither of you returned my calls.'],
    ['pr-month', 2, 'light', 'Five records in a month. Trophy cabinet seeks planning permission | The neighbors have concerns about the height.'],
    ['pr-month', 2, 'hevy', 'Five PRs in 28 days. I\'m out of adjectives | My editor suggested "heavy." I\'m considering it.'],
    ['pr-month', 3, 'light', 'Record book reprinted for the fifth time this month | The printer has stopped closing the file.'],
    ['pr-month', 3, 'hevy', 'Fifth PR this month. I brought a stamp | Filling out the form by hand was hurting my wrist.'],
    ['comeback-pr', 2, 'light', 'Zercher Squat <&> comes out of retirement, sets record | The farewell tour has been cancelled.'],
    ['comeback-pr', 2, 'hevy', '33 days off, and Zercher Squat <&> sets a record | I took two days off and forgot my password.'],
    ['comeback-pr', 3, 'light', 'Zercher Squat <&> sets record on first day back | Rivals demand to know what it did for 33 days.'],
    ['comeback-pr', 3, 'hevy', "Zercher Squat <&> came back after 33 days and broke the record | It won't say where it's been. I'm following it."]
  ];
  for (const [id, variant, tone, text] of expected) assert.equal(render(id, tone, { variant }), text);
});

test('by-reps same-weight texts', () => {
  const byReps = { byReps: true };
  assert.match(render('same-weight-5', 'light', byReps), /^Local lifter repeats same reps for sixth straight week \| Sources close to the cable/);
  assert.match(render('same-weight-5', 'hevy', byReps), /^The rep count has filed for permanent residency \| Six weeks\./);
  assert.match(render('same-weight-8', 'light', byReps), /^Same reps, week 11\. Reporters have stopped asking \|/);
  assert.equal(render('same-weight-8', 'hevy', byReps), EXACT['same-weight-8'][1]);
});

test('same-weight-5 does not say straight weeks when the weight went away and came back', () => {
  const loads = [20, 20, 25, 25, 20, 20];
  assert.match(render('same-weight-5', 'light', { loads }), /^Six weeks later, local lifter is back at the same weight \|/);
  assert.match(render('same-weight-5', 'light', { loads, byReps: true }), /^Six weeks later, local lifter is back at the same reps \|/);
});

test('equipment nouns', () => {
  const nouns = {
    barbell: 'bar', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', kettlebell: 'kettlebell',
    plate: 'plate', resistance_band: 'band', suspension: 'straps', none: 'floor', other: 'plate'
  };
  for (const [equipment, noun] of Object.entries(nouns)) assert.equal(gearNoun(equipment), noun);
  assert.match(render('same-weight-8', 'hevy', { exercise: ex('Ring Row', 'suspension') }),
    /the straps are now load-bearing furniture \| I asked for a comment\. The straps had/);
});

test('singular and plural', () => {
  assert.match(render('long-workout', 'light', { sets: 1 }), /^1 set completed in 102 minutes\./);
  assert.match(render('long-workout', 'hevy', { sets: 1 }), /^1 set\. 102 minutes\./);
  assert.match(render('fewer-days', 'light', { workouts: 1 }), /^One workout this week/);
  assert.match(render('fewer-days', 'hevy', { workouts: 1 }), /^One workout instead of five/);
  assert.match(render('warmup-headliner', 'hevy', { warmups: 1, sets: 0 }), /^1 warm-up\. 0 working sets/);
  assert.match(render('warmup-headliner', 'hevy', { warmups: 2, sets: 1 }), /^2 warm-ups\. 1 working set \|/);
  assert.match(render('same-reps', 'light', { reps: 1 }), /^Lifter stops at 1 rep again \| Two remains/);
  assert.match(render('tonnage', 'light', { tonnes: 1.02 }), /^Lifter moves 1 tonne \|/);
  assert.match(render('tonnage', 'hevy', { tonnes: 9.46 }), /^9\.5 tonnes moved/);
});

test('muscle names and verb agreement', () => {
  assert.equal(muscleName('lower_back'), 'lower back');
  assert.match(render('muscle-overload', 'light', { muscle: 'triceps' }), /^Triceps receive 19-set/);
  assert.match(render('muscle-overload', 'light', { muscle: 'lats', variant: 2 }), /^Lats clock 19 sets/);
  assert.match(render('muscle-overload', 'light', { muscle: 'chest', variant: 3 }), /^Chest attends 19-set/);
});

test('number words and ordinals', () => {
  const cases = {
    1: ['One', 'first', '1st'], 2: ['Two', 'second', '2nd'], 3: ['Three', 'third', '3rd'], 5: ['Five', 'fifth', '5th'],
    8: ['Eight', 'eighth', '8th'], 9: ['Nine', 'ninth', '9th'], 11: ['Eleven', 'eleventh', '11th'],
    12: ['Twelve', 'twelfth', '12th'], 20: ['Twenty', 'twentieth', '20th'], 21: ['Twenty-one', 'twenty-first', '21st'],
    30: ['Thirty', 'thirtieth', '30th'], 100: ['One hundred', 'one hundredth', '100th'],
    101: ['One hundred one', 'one hundred first', '101st']
  };
  for (const [n, [word, nth, numeric]] of Object.entries(cases)) {
    const weeks = Number(n);
    assert.ok(render('streak', 'hevy', { weeks }).startsWith(`${word} week`), n);
    assert.ok(render('legs-missing', 'light', { weeks }).includes(` for ${nth} straight week`), n);
    assert.ok(render('streak', 'light', { weeks }).includes(` for ${numeric} straight week`), n);
  }
});

test('weights in kg and lb, clock times', () => {
  assert.equal(formatWeight(1.25, 'kg'), '1.25 kg');
  assert.equal(formatWeight(2.5000001, 'kg'), '2.5 kg');
  assert.equal(formatWeight(0.907185, 'lb'), '2 lb');
  assert.equal(formatWeight(1.13398, 'lb'), '2.5 lb');
  assert.match(render('tiny-pr', 'hevy', { gain: 0.907185 }, 'lb'), /^New PR, by 2 lb/);
  assert.match(render('same-time', 'hevy', { minute: 0 }), /^12:00 AM/);
  assert.match(render('same-time', 'hevy', { minute: 12 * 60 + 9 }), /^12:09 PM/);
});

const interview = (character, moment, extra) => ({
  kind: 'ex', exercise: zercher, character, moment, days: moment + 2, byReps: false, ...extra
});
const comeback = (character, moment, extra) => ({
  kind: 'back', exercise: zercher, character, moment, days: moment + 2, byReps: false, sameLoad: false, ...extra
});
const chat = item => exText(item, 'hevy').messages.map(m => `${m.day}: ${m.text}`);

test('every character and moment renders in both tones, at most 3 messages', () => {
  for (const character of ['arms', 'legs', 'chest', 'shoulders', 'others']) {
    for (const moment of [21, 45, 90, 180, 365]) {
      for (const item of [interview(character, moment), comeback(character, moment, { sameLoad: true })]) {
        const light = exText(item, 'light');
        [light.intro, light.question, light.answer].forEach(clean);
        const { intro, messages } = exText(item, 'hevy');
        assert.equal(intro, "LEAKED: the messages they didn't want you to read");
        assert.ok(messages.length >= 1 && messages.length <= 3);
        messages.forEach(m => clean(m.text));
        assert.ok(messages.every((m, i) => !i || m.day > messages[i - 1].day));
      }
    }
  }
});

test('light interview', () => {
  assert.deepEqual(exText(interview('legs', 45), 'light'), {
    intro: 'Zercher Squat <&> opens up',
    question: '47 days out. How are you handling it?',
    answer: 'I was the foundation of that program. Look it up.'
  });
  assert.equal(exText(interview('arms', 180, { days: 250 }), 'light').question, 'Eight months now. Still following the team?');
  assert.equal(exText(interview('arms', 365), 'light').question, "It's been a year. Any regrets?");
  assert.equal(exText(interview('arms', 365, { days: 740 }), 'light').question, "It's been two years. Any regrets?");
  assert.deepEqual(exText(comeback('others', 21), 'light'), {
    intro: 'Zercher Squat <&> opens up',
    question: 'How does it feel to be back?',
    answer: "It's great to finally meet them."
  });
});

test('leaked chat: history, days and months', () => {
  assert.deepEqual(chat(interview('arms', 45)), [
    "21: It's been 21 days. Is there someone else?",
    "45: I still have your preferred weight saved. You could've just said goodbye."]);
  assert.deepEqual(chat(interview('legs', 180, { days: 250 })), [
    '45: I carried this whole relationship. You know I did.',
    '90: Please stop telling people we used to train together.',
    "250: Eight months. I've had other offers."]);
  assert.deepEqual(chat(interview('chest', 365, { days: 800 })), [
    '90: 90 days. I assume you still tell people about us.',
    "180: Six months. It must be exhausting, pretending you don't miss me.",
    '800: Two years without me and you still introduce yourself with my numbers.']);
  assert.deepEqual(chat(interview('others', 45)), [
    "21: Hi, it's Zercher Squat <&>. We met at the gym?",
    "45: It's Zercher Squat <&> again. New phone?"]);
});

test('by-reps messages', () => {
  assert.equal(chat(interview('arms', 45, { byReps: true }))[1],
    "45: I still have your rep count saved. You could've just said goodbye.");
  assert.equal(chat(interview('shoulders', 45, { byReps: true }))[1],
    '45: What if we try again, just one more rep? No pressure.');
  assert.equal(chat(interview('shoulders', 365, { byReps: true }))[2],
    "367: It's been a year. New me. Same reps, but new me.");
});

test('return messages', () => {
  assert.deepEqual(chat(comeback('arms', 365, { days: 400 })), [
    "180: Six months. I told myself I wouldn't text. Look at me.",
    '365: Happy belated anniversary! One year since we last talked. I made a playlist.',
    '400: You came back. I never even left the rack.']);
  const last = extra => chat(comeback('shoulders', 21, extra)).at(-1);
  assert.equal(last({ sameLoad: true }), "23: This time is different. (It's the same weight.)");
  assert.equal(last({ sameLoad: true, byReps: true }), "23: This time is different. (It's the same rep count.)");
  assert.equal(last({ byReps: true }), '23: This time is different.');
});

test('replaced by a cousin, with each equipment', () => {
  const item = equipment => ({
    kind: 'cousin', exercise: ex('Pendlay Row', 'barbell'), cousin: ex('Row', equipment), days: 38, sessions: 7
  });
  assert.deepEqual(exText(item('dumbbell'), 'light'), {
    intro: 'Pendlay Row opens up',
    question: null,
    answer: "I just want to know what the dumbbell version has that I don't. Besides dumbbells."
  });
  assert.deepEqual(exText(item('cable'), 'hevy'), {
    intro: "LEAKED: the messages they didn't want you to read",
    messages: [{ day: 38, text: "7 sessions with the cable version. What do they have that I don't? Don't say a cable." }]
  });
  const nouns = {
    barbell: ['barbell', 'a barbell'], machine: ['machine', 'a machine'], kettlebell: ['kettlebell', 'a kettlebell'],
    plate: ['plate', 'a plate'], resistance_band: ['band', 'a band'], suspension: ['suspension', 'straps'],
    none: ['no-equipment', 'the floor'], other: ['other', 'whatever that is']
  };
  for (const [equipment, [version, things]] of Object.entries(nouns)) {
    assert.equal(exText(item(equipment), 'light').answer,
      `I just want to know what the ${version} version has that I don't. Besides ${things}.`);
  }
});

test('opening and fixed strings', () => {
  assert.deepEqual(openingText(4, 'light'), { count: '4 workouts', line: 'Full coverage starts now.' });
  assert.deepEqual(openingText(4, 'hevy'), { count: '4 workouts', line: 'I was there for all four.' });
  assert.deepEqual(openingText(1, 'hevy'), { count: '1 workout', line: 'I was there for it.' });
  assert.equal(CORRECTION, 'Correction: legs were reported missing last week. They have been found.');
  assert.equal(QUIET_DAYS, "Quiet days at the gym. The newsroom will be here when you're back.");
  assert.equal(NEW_ACCOUNT, 'Our reporters just got here. Log a few more workouts.');
});
