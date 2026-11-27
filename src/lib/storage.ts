import { openDB } from "idb";
import { validateEvent, type PatroEvent } from "./calendar";
const db = () =>
  openDB("birthday-patro", 1, {
    upgrade(db) {
      db.createObjectStore("data");
    },
  });
export async function loadEvents(scope = "guest"): Promise<PatroEvent[]> {
  return ((await (await db()).get("data", `events:${scope}`)) ?? []).map(
    validateEvent,
  );
}
export async function saveEvents(events: PatroEvent[], scope = "guest") {
  await (await db()).put("data", events.map(validateEvent), `events:${scope}`);
}
export async function clearEvents(scope = "guest") {
  await (await db()).delete("data", `events:${scope}`);
}
export function exportEvents(events: PatroEvent[]) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, events }, null, 2)], {
      type: "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "birthday-patro-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function importEvents(text: string, existing: PatroEvent[]) {
  const data = JSON.parse(text);
  if (
    data.version !== 1 ||
    !Array.isArray(data.events) ||
    data.events.length > 5000
  )
    throw new Error("Choose a Birthday Patro backup with up to 5,000 events.");
  const map = new Map(existing.map((e) => [e.id, e]));
  for (const raw of data.events) {
    const event = validateEvent(raw);
    if (!map.has(event.id)) map.set(event.id, event);
  }
  return [...map.values()];
}
