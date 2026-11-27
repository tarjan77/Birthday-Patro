import { useState } from "react";
import { X, Camera, Plus, Trash2 } from "lucide-react";
import {
  label,
  months,
  occurrence,
  parts,
  remindersFor,
  today,
  validateEvent,
  type Calendar,
  type PatroEvent,
} from "../lib/calendar";

export default function EventForm({
  initial,
  initialDate,
  calendar,
  zone,
  onClose,
  onSave,
  onDelete,
}: {
  initial?: PatroEvent;
  initialDate?: string;
  calendar: Calendar;
  zone: string;
  onClose: () => void;
  onSave: (e: PatroEvent) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const current = parts(initialDate ?? today(zone), calendar);
  const [event, setEvent] = useState<PatroEvent>(
    initial ?? {
      id: crypto.randomUUID(),
      name: "",
      kind: "Birthday",
      calendar,
      month: current.month,
      day: current.day,
      annual: true,
      timezone: calendar === "BS" ? "Asia/Kathmandu" : zone,
      time: "09:00",
      reminders: [
        { amount: 1, unit: "weeks" },
        { amount: 0, unit: "days" },
      ],
      notes: "",
      updatedAt: new Date().toISOString(),
    },
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState(false);
  const change = (patch: Partial<PatroEvent>) =>
    setEvent((e) => ({ ...e, ...patch }));
  let preview = "",
    reminderPreview: string[] = [];
  try {
    const next = occurrence(event);
    if (next) {
      preview = `${label(next, "BS")} BS · ${label(next, "AD")} AD`;
      reminderPreview = remindersFor(event, next).map((r) =>
        new Intl.DateTimeFormat("en", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: zone,
        }).format(new Date(r.instant)),
      );
    }
  } catch {}
  async function photo(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("Choose a JPG, PNG, or WebP photo under 10 MB.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 160;
      const ctx = canvas.getContext("2d")!;
      const side = Math.min(bitmap.width, bitmap.height);
      ctx.drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        160,
        160,
      );
      bitmap.close();
      change({ photo: canvas.toDataURL("image/jpeg", 0.8) });
    } catch {
      setError("This image could not be opened. Try another photo.");
    }
  }
  return (
    <div className="modal-backdrop">
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
      >
        <header className="modal-heading">
          <div>
            <span className="eyebrow">MAKE ROOM FOR SOMEONE SPECIAL</span>
            <h2 id="event-title">
              {initial ? "Edit your event" : "A day to remember"}
            </h2>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close event form"
          >
            <X />
          </button>
        </header>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setBusy(true);
            try {
              await onSave(
                validateEvent({
                  ...event,
                  updatedAt: new Date().toISOString(),
                }),
              );
              onClose();
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : "Could not save. Please try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="photo-name">
            <label className="photo-upload">
              {event.photo ? (
                <img src={event.photo} alt="Selected person" />
              ) : (
                <Camera />
              )}
              <input
                aria-label="Upload person photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void photo(e.target.files?.[0])}
              />
            </label>
            <label className="grow">
              Name or event title
              <input
                autoFocus
                required
                maxLength={100}
                placeholder="e.g. Aama’s birthday"
                value={event.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
          </div>
          {event.photo && (
            <button
              type="button"
              className="text-button"
              onClick={() => change({ photo: undefined })}
            >
              Remove photo
            </button>
          )}
          <div className="form-grid">
            <label>
              Event type
              <select
                value={event.kind}
                onChange={(e) =>
                  change({ kind: e.target.value as PatroEvent["kind"] })
                }
              >
                {["Birthday", "Anniversary", "Other"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Celebrate by
              <select
                value={event.calendar}
                onChange={(e) =>
                  change({
                    calendar: e.target.value as Calendar,
                    year: undefined,
                    day: 1,
                    timezone: e.target.value === "BS" ? "Asia/Kathmandu" : zone,
                  })
                }
              >
                <option value="BS">Bikram Sambat (BS)</option>
                <option value="AD">Gregorian (AD)</option>
              </select>
            </label>
          </div>
          <div className="form-grid date-inputs">
            <label>
              Month
              <select
                value={event.month}
                onChange={(e) => change({ month: +e.target.value })}
              >
                {months(event.calendar).map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Day
              <input
                required
                type="number"
                min="1"
                max={event.calendar === "BS" ? 32 : 31}
                value={event.day}
                onChange={(e) => change({ day: +e.target.value })}
              />
            </label>
            <label>
              Year {event.annual ? "(optional)" : "(required)"}
              <input
                type="number"
                required={!event.annual}
                placeholder={event.calendar === "BS" ? "2055" : "1998"}
                value={event.year ?? ""}
                onChange={(e) =>
                  change({ year: e.target.value ? +e.target.value : undefined })
                }
              />
            </label>
          </div>
          <label className="check-line">
            <input
              type="checkbox"
              checked={event.annual}
              onChange={(e) => change({ annual: e.target.checked })}
            />{" "}
            Repeat every year in {event.calendar}
          </label>
          <p className="field-help">
            If an annual date is unavailable, celebrate on that month’s last
            day. Year is only needed for age or one-time events.
          </p>
          <div className="form-grid">
            <label>
              Reminder timezone
              <input
                required
                list="event-zones"
                value={event.timezone}
                onChange={(e) => change({ timezone: e.target.value })}
              />
              <datalist id="event-zones">
                {[
                  ...new Set([
                    zone,
                    "Asia/Kathmandu",
                    "America/New_York",
                    "America/Chicago",
                    "America/Denver",
                    "America/Los_Angeles",
                    "Europe/London",
                    "Australia/Sydney",
                    "Asia/Tokyo",
                    "UTC",
                  ]),
                ].map((z) => (
                  <option key={z} value={z} />
                ))}
              </datalist>
            </label>
            <label>
              Notify at
              <input
                type="time"
                required
                value={event.time}
                onChange={(e) => change({ time: e.target.value })}
              />
            </label>
          </div>
          <fieldset>
            <legend>Remind me</legend>
            <div className="reminder-presets">
              {[
                { amount: 1, unit: "months" as const, text: "1 month before" },
                { amount: 1, unit: "weeks" as const, text: "1 week before" },
                { amount: 1, unit: "days" as const, text: "1 day before" },
                { amount: 0, unit: "days" as const, text: "On the day" },
              ].map((r) => {
                const checked = event.reminders.some(
                  (v) => v.amount === r.amount && v.unit === r.unit,
                );
                return (
                  <label
                    className={checked ? "reminder selected" : "reminder"}
                    key={r.text}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        change({
                          reminders: checked
                            ? event.reminders.filter(
                                (v) =>
                                  !(v.amount === r.amount && v.unit === r.unit),
                              )
                            : [
                                ...event.reminders,
                                { amount: r.amount, unit: r.unit },
                              ],
                        })
                      }
                    />
                    {r.text}
                  </label>
                );
              })}
            </div>
            {event.reminders.map((r, i) => (
              <div className="custom-reminder" key={i}>
                <input
                  aria-label={`Reminder ${i + 1} amount`}
                  type="number"
                  min="0"
                  max="365"
                  value={r.amount}
                  onChange={(e) =>
                    change({
                      reminders: event.reminders.map((v, j) =>
                        j === i ? { ...v, amount: +e.target.value } : v,
                      ),
                    })
                  }
                />
                <select
                  aria-label={`Reminder ${i + 1} unit`}
                  value={r.unit}
                  onChange={(e) =>
                    change({
                      reminders: event.reminders.map((v, j) =>
                        j === i
                          ? { ...v, unit: e.target.value as typeof r.unit }
                          : v,
                      ),
                    })
                  }
                >
                  <option value="days">days before</option>
                  <option value="weeks">weeks before</option>
                  <option value="months">calendar months before</option>
                </select>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove reminder ${i + 1}`}
                  onClick={() =>
                    change({
                      reminders: event.reminders.filter((_, j) => i !== j),
                    })
                  }
                >
                  <X size={16} />
                </button>
              </div>
            ))}
            <button
              disabled={event.reminders.length >= 12}
              type="button"
              className="text-button"
              onClick={() =>
                change({
                  reminders: [...event.reminders, { amount: 2, unit: "days" }],
                })
              }
            >
              <Plus size={15} /> Custom reminder
            </button>
          </fieldset>
          {preview && (
            <div className="preview-box">
              <strong>Next celebration</strong>
              <p>{preview}</p>
              {reminderPreview.length > 0 && (
                <>
                  <small>Reminder times in {zone}</small>
                  <ul>
                    {reminderPreview.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
          <label>
            A little note <span className="muted">(optional)</span>
            <textarea
              maxLength={2000}
              placeholder="A favorite cake, a gift idea, a memory…"
              value={event.notes}
              onChange={(e) => change({ notes: e.target.value })}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <footer className="form-actions">
            {initial && (
              <button
                disabled={busy}
                type="button"
                className="danger text-button"
                onClick={async () => {
                  if (!deleting) {
                    setDeleting(true);
                    return;
                  }
                  setBusy(true);
                  try {
                    await onDelete(initial.id);
                    onClose();
                  } catch {
                    setError("Could not delete the event. Try again.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Trash2 size={16} />
                {deleting ? "Confirm delete" : "Delete"}
              </button>
            )}
            <button
              type="button"
              className="button secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button className="button" disabled={busy}>
              {busy ? "Saving…" : "Save event"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
