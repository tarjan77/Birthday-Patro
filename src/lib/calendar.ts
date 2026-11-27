import NepaliDate from "nepali-date-converter";
import { Temporal } from "@js-temporal/polyfill";

export type Calendar = "BS" | "AD";
export type Parts = { year: number; month: number; day: number };
export type EventKind = "Birthday" | "Anniversary" | "Other";
export type Reminder = { amount: number; unit: "days" | "weeks" | "months" };
export type PatroEvent = {
  id: string;
  name: string;
  kind: EventKind;
  calendar: Calendar;
  month: number;
  day: number;
  year?: number;
  annual: boolean;
  timezone: string;
  time: string;
  reminders: Reminder[];
  photo?: string;
  notes: string;
  updatedAt: string;
};
export const BS_MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];
export const AD_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const months = (calendar: Calendar) =>
  calendar === "BS" ? BS_MONTHS : AD_MONTHS;
export const iso = (p: Parts) =>
  `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
export const parse = (value: string): Parts => {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
};
export function parts(ad: string, calendar: Calendar): Parts {
  const p = parse(ad);
  if (calendar === "AD") return p;
  const d = new NepaliDate(new Date(p.year, p.month - 1, p.day, 12));
  return { year: d.getYear(), month: d.getMonth() + 1, day: d.getDate() };
}
export function toAD(p: Parts, calendar: Calendar): string {
  if (calendar === "AD")
    return Temporal.PlainDate.from(p, { overflow: "reject" }).toString();
  if (p.year < 2000 || p.year > 2090)
    throw new Error("Please use a BS year from 2000 to 2090.");
  const d = new NepaliDate(p.year, p.month - 1, p.day);
  if (
    d.getYear() !== p.year ||
    d.getMonth() + 1 !== p.month ||
    d.getDate() !== p.day
  )
    throw new Error("That day does not exist in this month.");
  const a = d.getAD();
  return iso({ year: a.year, month: a.month + 1, day: a.date });
}
export function monthLength(
  year: number,
  month: number,
  calendar: Calendar,
): number {
  if (calendar === "AD")
    return Temporal.PlainDate.from({ year, month, day: 1 }).daysInMonth;
  for (let day = 32; day >= 28; day--) {
    try {
      toAD({ year, month, day }, calendar);
      return day;
    } catch {}
  }
  throw new Error("This month is outside the supported calendar range.");
}
export function today(zone = "Asia/Kathmandu"): string {
  return Temporal.Now.plainDateISO(zone).toString();
}
export function shiftDate(ad: string, days: number) {
  return Temporal.PlainDate.from(ad).add({ days }).toString();
}
export function daysBetween(a: string, b: string) {
  return Temporal.PlainDate.from(a).until(Temporal.PlainDate.from(b)).days;
}
export function label(ad: string, calendar: Calendar, withYear = true): string {
  try {
    const p = parts(ad, calendar);
    return `${p.day} ${months(calendar)[p.month - 1]}${withYear ? ` ${p.year}` : ""}`;
  } catch {
    return "Outside supported range";
  }
}
export function occurrence(
  event: PatroEvent,
  from = today(event.timezone),
): string | null {
  if (!event.annual) {
    if (!event.year) return null;
    const date = toAD(
      { year: event.year, month: event.month, day: event.day },
      event.calendar,
    );
    return date >= from ? date : null;
  }
  const start = parts(from, event.calendar).year;
  for (
    let year = Math.max(start, event.year ?? start);
    year <= start + 8;
    year++
  ) {
    try {
      // An unavailable annual date is celebrated on the last day of that month.
      const day = Math.min(
        event.day,
        monthLength(year, event.month, event.calendar),
      );
      const date = toAD({ year, month: event.month, day }, event.calendar);
      if (date >= from) return date;
    } catch {
      return null;
    }
  }
  return null;
}
export function remindersFor(event: PatroEvent, date: string) {
  return event.reminders.map((reminder) => {
    let day: string;
    if (reminder.unit === "months") {
      const p = parts(date, event.calendar);
      const index = p.year * 12 + p.month - 1 - reminder.amount;
      const year = Math.floor(index / 12),
        month = (((index % 12) + 12) % 12) + 1;
      day = toAD(
        {
          year,
          month,
          day: Math.min(p.day, monthLength(year, month, event.calendar)),
        },
        event.calendar,
      );
    } else
      day = shiftDate(
        date,
        -reminder.amount * (reminder.unit === "weeks" ? 7 : 1),
      );
    const [hour, minute] = event.time.split(":").map(Number);
    const instant = Temporal.ZonedDateTime.from(
      { ...parse(day), hour, minute, timeZone: event.timezone },
      { disambiguation: "compatible" },
    ).toInstant();
    return {
      reminder,
      day,
      instant: instant.toString(),
      timestamp: instant.epochMilliseconds,
    };
  });
}
export function validateEvent(value: unknown): PatroEvent {
  if (!value || typeof value !== "object") throw new Error("Invalid event.");
  const e = value as PatroEvent;
  if (
    typeof e.id !== "string" ||
    !e.id ||
    typeof e.name !== "string" ||
    !e.name.trim() ||
    e.name.length > 100
  )
    throw new Error("Add a name of up to 100 characters.");
  if (
    !["BS", "AD"].includes(e.calendar) ||
    !["Birthday", "Anniversary", "Other"].includes(e.kind)
  )
    throw new Error("Invalid event type or calendar.");
  if (
    !Number.isInteger(e.month) ||
    e.month < 1 ||
    e.month > 12 ||
    !Number.isInteger(e.day) ||
    e.day < 1 ||
    e.day > 32 ||
    typeof e.annual !== "boolean"
  )
    throw new Error("Invalid event date.");
  if (
    e.year !== undefined &&
    (!Number.isInteger(e.year) ||
      e.year < (e.calendar === "BS" ? 2000 : 1944) ||
      e.year > (e.calendar === "BS" ? 2090 : 2033))
  )
    throw new Error("Year must be within 2000–2090 BS or 1944–2033 AD.");
  if (!e.annual && !e.year) throw new Error("A one-time event needs a year.");
  if (e.year) toAD({ year: e.year, month: e.month, day: e.day }, e.calendar);
  else if (
    e.calendar === "AD" &&
    e.day > (e.month === 2 ? 29 : monthLength(2024, e.month, "AD"))
  )
    throw new Error("Invalid day for this month.");
  else if (
    e.calendar === "BS" &&
    !Array.from({ length: 91 }, (_, i) => 2000 + i).some(
      (y) => e.day <= monthLength(y, e.month, "BS"),
    )
  )
    throw new Error("Invalid day for this month.");
  if (typeof e.timezone !== "string") throw new Error("Choose a timezone.");
  try {
    today(e.timezone);
  } catch {
    throw new Error("Choose a valid timezone.");
  }
  if (typeof e.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))
    throw new Error("Choose a valid reminder time.");
  if (
    !Array.isArray(e.reminders) ||
    e.reminders.length > 12 ||
    e.reminders.some(
      (r) =>
        !r ||
        !["days", "weeks", "months"].includes(r.unit) ||
        !Number.isInteger(r.amount) ||
        r.amount < 0 ||
        r.amount > (r.unit === "months" ? 12 : r.unit === "weeks" ? 52 : 365),
    )
  )
    throw new Error("Choose up to 12 reminders, no more than a year ahead.");
  if (typeof e.notes !== "string" || e.notes.length > 2000)
    throw new Error("Notes must be under 2,000 characters.");
  if (
    e.photo &&
    (typeof e.photo !== "string" ||
      !/^data:image\/(jpeg|png|webp);base64,/.test(e.photo) ||
      e.photo.length > 400000)
  )
    throw new Error("Invalid or oversized photo.");
  return {
    id: e.id,
    name: e.name.trim(),
    kind: e.kind,
    calendar: e.calendar,
    month: e.month,
    day: e.day,
    ...(e.year ? { year: e.year } : {}),
    annual: e.annual,
    timezone: e.timezone,
    time: e.time,
    reminders: e.reminders.map((r) => ({ amount: r.amount, unit: r.unit })),
    notes: e.notes,
    ...(e.photo ? { photo: e.photo } : {}),
    updatedAt:
      typeof e.updatedAt === "string" ? e.updatedAt : new Date().toISOString(),
  };
}
