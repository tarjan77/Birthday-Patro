import { createClient } from "@supabase/supabase-js";
import { validateEvent, type PatroEvent } from "./calendar";
const url = import.meta.env.PUBLIC_SUPABASE_URL;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
export const cloud = url && key ? createClient(url, key) : null;
export async function fetchCloudEvents(): Promise<PatroEvent[]> {
  if (!cloud) throw new Error("Cloud sync is not configured.");
  const { data, error } = await cloud.from("events").select("payload");
  if (error) throw error;
  return data.map((row) => validateEvent(row.payload));
}
export async function upsertCloudEvent(event: PatroEvent, userId: string) {
  if (!cloud) throw new Error("Cloud sync is not configured.");
  const { error } = await cloud
    .from("events")
    .upsert({ id: event.id, user_id: userId, payload: event });
  if (error) throw error;
}
export async function deleteCloudEvent(id: string) {
  if (!cloud) throw new Error("Cloud sync is not configured.");
  const { error } = await cloud.from("events").delete().eq("id", id);
  if (error) throw error;
}
