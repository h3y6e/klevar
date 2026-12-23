const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME =
  /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;
const ACTOR = /^(?:[^\s/:]+\/\S+|[a-z][a-z0-9+.-]*:\S+)$/i;

export function isDate(value: string) {
  const time = DATE.test(value) ? Date.parse(value) : NaN;
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function parseTimestamp(value: unknown) {
  if (typeof value !== "string") return undefined;
  if (isDate(value)) return Date.parse(value);
  const date = DATE_TIME.exec(value)?.[1];
  return date !== undefined && isDate(date) ? Date.parse(value.toUpperCase()) : undefined;
}

export const isActor = (value: unknown) => typeof value === "string" && ACTOR.test(value);

export const STATUSES: unknown[] = ["draft", "stable", "deprecated"];
