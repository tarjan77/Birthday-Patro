import {
  occurrence,
  remindersFor,
  shiftDate,
  type PatroEvent,
} from "./calendar";
const escape = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
export function calendarText(events: PatroEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Birthday Patro//Celebrations//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const event of events) {
    const first = occurrence(event);
    if (!first) continue;
    let date: string | null = first;
    for (let i = 0; i < (event.annual ? 3 : 1) && date; i++) {
      lines.push(
        "BEGIN:VEVENT",
        `UID:${event.id}-${date}@birthday-patro`,
        `DTSTAMP:${new Date()
          .toISOString()
          .replace(/[-:]/g, "")
          .replace(/\.\d{3}/, "")}`,
        `DTSTART;VALUE=DATE:${date.replaceAll("-", "")}`,
        `DTEND;VALUE=DATE:${shiftDate(date, 1).replaceAll("-", "")}`,
        `SUMMARY:${escape(event.name)} — ${event.kind}`,
        `DESCRIPTION:${escape(`${event.calendar} celebration. ${event.notes}`)}`,
      );
      for (const reminder of remindersFor(event, date))
        lines.push(
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escape(event.name)}`,
          `TRIGGER;VALUE=DATE-TIME:${reminder.instant.replace(/[-:]/g, "")}`,
          "END:VALARM",
        );
      lines.push("END:VEVENT");
      date = event.annual ? occurrence(event, shiftDate(date, 1)) : null;
    }
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
export function exportCalendar(events: PatroEvent[]) {
  const url = URL.createObjectURL(
    new Blob([calendarText(events)], { type: "text/calendar" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "birthday-patro.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
