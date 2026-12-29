// The employee of the week poses for the photo: a body with the muscle in red.
// Every shape is the right half, with the middle of the body at x = 0; the left half is its mirror.

const BODY = 'M0 3C9 3 13.5 10 13 20C12.6 28 10 33 8.5 35L9 43C14 48 26 49 33 52C42 55 46 64 46 74C47 86 49 92 51 104C54 116 58 130 60 146C63 152 62 162 58 166C54 168 52 160 52 150C48 134 42 124 39 108C37 98 35 92 34 84C33 98 29 112 27 126C27 136 31 144 33 154C36 172 35 190 32 206C30 216 29 222 30 232C33 246 30 262 26 278L25 286C30 290 34 293 33 296L16 296C15 290 16 284 16 278C13 262 12 248 13 236C13 224 11 214 9 204C6 190 3 176 1.5 164L-1 164L-1 3Z';

const FRONT = {
  neck: 'M1.2 38L8.2 37L8.6 43.5C6 46 3 49 1.2 52Z',
  shoulders: 'M33.5 53.5C42 56 45.3 64 45.3 76C41 77 36 71 33 62C31.5 58 31.5 55 33.5 53.5Z',
  chest: 'M1.2 58C10 53.5 22 53.5 30 58C34 66 34 76 29 82C20 88.5 8 86.5 1.2 80Z',
  biceps: 'M36 76C41 80 45 80 46 84C48 94 48 100 46.5 104C42 106 39.5 100 38 94C36.5 88 35.5 82 36 76Z',
  forearms: 'M40.5 108C44 109 48 107 50.5 106.5C54 118 57 130 58.3 144L53 146C49 134 43 122 40.5 108Z',
  abdominals: 'M1.2 89L12 90.5Q13.5 91 13.5 93V99.5H1.2ZM1.2 102H13.5V111.5H1.2ZM1.2 114H13.5V124H1.2ZM1.2 126.5H13.5C13 137 9 147 1.2 152Z',
  sides: 'M16 91C22 91 28 89 32 87C30 101 26.5 113 25 126C22 134 18 139 14.5 141C16 124 16 106 16 91Z',
  abductors: 'M26.5 130C30 138 33.5 150 34.5 166C32 158 27 151 20 150C21 142 23 135 26.5 130Z',
  adductors: 'M2.5 164C8 163 14 158 17.5 155C13 170 12 184 12 200C7 188 4 176 2.5 164Z',
  quadriceps: 'M20 154C27 153 31 158 33.5 168C34.5 182 33 194 30 204C26 211 18 211 14 203C13 188 15 170 20 154Z',
  shins: 'M28.5 230C31.5 243 29 258 25 274L19.5 274C15.5 258 14.5 246 15 234C19 239 25 237 28.5 230Z'
};

const BACK = {
  traps: 'M1.2 37L8.2 37C9 45 20 49.5 32 52.5C21 60 10 72 1.2 98Z',
  shoulders: FRONT.shoulders,
  upper_back: 'M31 56C34.5 63 35 71 32.5 77C24 78 15 80 7.5 85C12 73 20 63 31 56Z',
  lats: 'M33 80C33 95 29 110 25.5 122C17 119 7 111 3 100C5 94 7 90 9 87.5C16 83 25 81 33 80Z',
  lower_back: 'M1.2 105C7 115 16 122 25 125C25 129 25.5 132 26 135C16 135 7 137 1.2 142Z',
  triceps: 'M35.5 75C41 79 45.5 78 46 84C48 94 49 100 48 105C44 108 40.5 104 38.5 96C36.5 88 35 82 35.5 75Z',
  forearms: FRONT.forearms,
  glutes: 'M1.2 145C9 138 21 137 28 138.5C33 148 34.5 158 32.5 166C24 174 9 174 1.2 167Z',
  hamstrings: 'M4.5 172C13 177 25 175 33.5 169C34.5 184 32.5 196 30 207C24 212 16 212 12 206C9 196 6 184 4.5 172Z',
  calves: 'M29 226C33 240 31 252 27 263C22 267 17 263 15.5 255C13 244 14 234 15 226C19 222 25 222 29 226Z'
};

// Top of the photo for each muscle; the photo is always 120 x 97.
const TOP = {
  neck: 0, traps: 6, shoulders: 6, chest: 14, upper_back: 14, lats: 44, biceps: 44, triceps: 44, abdominals: 66, lower_back: 72,
  forearms: 82, abductors: 104, glutes: 108, adductors: 128, quadriceps: 134, hamstrings: 142, calves: 200
};

const half = shape => `<path d="${shape}"/><path d="${shape}" transform="scale(-1 1)"/>`;

export function musclePhoto(muscle) {
  const side = FRONT[muscle] || !BACK[muscle] ? FRONT : BACK;
  const others = Object.keys(side).filter(name => name !== muscle).map(name => half(side[name])).join('');
  return `<svg class="photo-of" viewBox="-60 ${TOP[muscle] ?? 0} 120 97" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="#1B1A17">${half(BODY)}</g><g fill="#4B463C">${others}</g>${side[muscle] ? `<g fill="#C8321F" stroke="#F6EDDC" stroke-width="1.2" stroke-linejoin="round">${half(side[muscle])}</g>` : ''}</svg>`;
}
