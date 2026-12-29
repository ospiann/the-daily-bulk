// Dates are handled as day numbers: days since 1970-01-01 in the reader's time zone.
const formats = new Map();

function localParts(date, timeZone) {
  if (!formats.has(timeZone)) {
    formats.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
    }));
  }
  const parts = {};
  for (const { type, value } of formats.get(timeZone).formatToParts(new Date(date))) parts[type] = Number(value);
  return parts;
}

export function localDay(date, timeZone) {
  const { year, month, day } = localParts(date, timeZone);
  return Date.UTC(year, month - 1, day) / 86400000;
}

export function localMinute(date, timeZone) {
  const { hour, minute } = localParts(date, timeZone);
  return hour * 60 + minute;
}

// Day 0 was a Thursday, so Mondays are the days where (day + 3) is a multiple of 7.
export const mondayOf = day => day - (((day + 3) % 7) + 7) % 7;

export const toISO = day => new Date(day * 86400000).toISOString().slice(0, 10);

export const fromISO = iso => Date.parse(`${iso}T00:00:00Z`) / 86400000;
