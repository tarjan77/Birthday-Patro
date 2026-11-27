import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Cake,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Leaf,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Upload,
  X,
} from "lucide-react";
import EventForm from "./EventForm";
import {
  daysBetween,
  label,
  monthLength,
  months,
  occurrence,
  parts,
  remindersFor,
  shiftDate,
  toAD,
  today,
  type Calendar,
  type PatroEvent,
} from "../lib/calendar";
import {
  exportEvents,
  importEvents,
  loadEvents,
  saveEvents,
} from "../lib/storage";
import {
  cloud,
  deleteCloudEvent,
  fetchCloudEvents,
  upsertCloudEvent,
} from "../lib/cloud";
import { useDialogFocus } from "../lib/useDialogFocus";

const iconFor = (kind: string, size = 16) =>
  kind === "Birthday" ? (
    <Cake size={size} />
  ) : kind === "Anniversary" ? (
    <Heart size={size} />
  ) : (
    <Sparkles size={size} />
  );
const defaults = {
  calendar: "BS" as Calendar,
  secondary: true,
  zone: "Asia/Kathmandu",
  dark: false,
  nepali: false,
};
export default function CalendarApp() {
  const [prefs, setPrefs] = useState(defaults),
    [ready, setReady] = useState(false),
    [events, setEvents] = useState<PatroEvent[]>([]);
  const [view, setView] = useState({ year: 2083, month: 8 }),
    [yearView, setYearView] = useState(false);
  const [filter, setFilter] = useState("All"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string | null>(null);
  const [editor, setEditor] = useState<PatroEvent | "new" | null>(null),
    [settings, setSettings] = useState(false),
    [notice, setNotice] = useState("");
  const [userId, setUserId] = useState<string | null>(null),
    [account, setAccount] = useState(""),
    [demo, setDemo] = useState(false),
    [tick, setTick] = useState(0),
    [clearConfirm, setClearConfirm] = useState(false),
    [cloudReady, setCloudReady] = useState(false);
  const localZone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC";
  useDialogFocus(Boolean(editor || settings));
  const now = today(prefs.zone),
    secondary: Calendar = prefs.calendar === "BS" ? "AD" : "BS";
  const number = (n: number) =>
    prefs.nepali
      ? String(n).replace(/\d/g, (d) => "०१२३४५६७८९"[+d])
      : String(n);
  useEffect(() => {
    let active = true;
    async function init() {
      let p = { ...defaults, zone: localZone };
      try {
        const saved = JSON.parse(
          localStorage.getItem("patro-preferences") || "null",
        );
        if (saved && ["BS", "AD"].includes(saved.calendar)) {
          today(saved.zone);
          p = { ...defaults, ...saved };
        }
      } catch {}
      setPrefs(p);
      const date = parts(today(p.zone), p.calendar);
      setView({ year: date.year, month: date.month });
      try {
        const session = cloud
          ? (await cloud.auth.getSession()).data.session
          : null;
        if (!active) return;
        const id = session?.user.id ?? null;
        setUserId(id);
        setAccount(session?.user.email ?? "");
        const local = await loadEvents(id ?? "guest");
        if (active) setEvents(local);
        if (id) {
          try {
            const remote = await fetchCloudEvents();
            await saveEvents(remote, id);
            if (active) {
              setEvents(remote);
              setCloudReady(true);
            }
          } catch {
            setNotice(
              "Cloud unavailable. Your cached events are visible; reconnect to edit or sync.",
            );
          }
        }
      } catch {
        setNotice(
          "Device storage is unavailable. Enable browser storage to save your events.",
        );
      }
      if (active) setReady(true);
    }
    void init();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (ready) {
      localStorage.setItem("patro-preferences", JSON.stringify(prefs));
      document.documentElement.dataset.theme = prefs.dark ? "dark" : "light";
    }
  }, [prefs, ready]);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (
      !ready ||
      demo ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    for (const event of events) {
      try {
        const date = occurrence(event);
        if (!date) continue;
        for (const r of remindersFor(event, date)) {
          const delta = Date.now() - r.timestamp,
            key = `notified:${event.id}:${event.updatedAt}:${r.instant}`;
          if (delta >= 0 && delta < 60000 && !localStorage.getItem(key)) {
            const message = {
              body: `${event.name} · ${label(date, event.calendar)} ${event.calendar}`,
              icon: "/icon.svg",
              tag: key,
            };
            navigator.serviceWorker
              ?.getRegistration()
              .then(async (reg) => {
                if (reg)
                  await reg.showNotification("A day to remember", message);
                else new Notification("A day to remember", message);
              })
              .catch(() => {});
            localStorage.setItem(key, "1");
          }
        }
      } catch {}
    }
  }, [tick, events, ready, demo]);
  useEffect(() => {
    if (!editor && !settings) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditor(null);
        setSettings(false);
      }
    };
    document.addEventListener("keydown", handler);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = old;
    };
  }, [editor, settings]);
  const occurrences = useMemo(
    () =>
      events
        .flatMap((event) => {
          try {
            const date = occurrence(event, selected ?? now);
            return date ? [{ event, date, days: daysBetween(now, date) }] : [];
          } catch {
            return [];
          }
        })
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.event.name.localeCompare(b.event.name),
        ),
    [events, now, selected],
  );
  const shown = occurrences.filter(
    ({ event, date }) =>
      (filter === "All" || event.kind === filter) &&
      event.name.toLowerCase().includes(query.toLowerCase()) &&
      (!selected || date === selected),
  );
  const monthStart = toAD({ ...view, day: 1 }, prefs.calendar);
  const monthEnd = shiftDate(
    monthStart,
    monthLength(view.year, view.month, prefs.calendar) - 1,
  );
  const startWeekday = new Date(`${monthStart}T12:00:00`).getDay();
  const cells = Array.from(
    {
      length:
        Math.ceil(
          (startWeekday + monthLength(view.year, view.month, prefs.calendar)) /
            7,
        ) * 7,
    },
    (_, i) => shiftDate(monthStart, i - startWeekday),
  );
  const cellEvents = (date: string) =>
    events.filter((e) => {
      try {
        return occurrence(e, date) === date;
      } catch {
        return false;
      }
    });
  function navigate(amount: number) {
    const index =
        view.year * 12 + view.month - 1 + (yearView ? 12 * amount : amount),
      year = Math.floor(index / 12),
      month = (((index % 12) + 12) % 12) + 1;
    try {
      const start = toAD({ year, month, day: 1 }, prefs.calendar);
      parts(shiftDate(start, -7), "BS");
      parts(shiftDate(start, 45), "BS");
      setView({ year, month });
      setSelected(null);
    } catch {
      setNotice(
        "This is the edge of the supported BS calendar range (2000–2090).",
      );
    }
  }
  function switchCalendar(calendar: Calendar) {
    const anchor =
      selected ??
      (now >= monthStart && now <= monthEnd ? now : shiftDate(monthStart, 14));
    const p = parts(anchor, calendar);
    setView({ year: p.year, month: p.month });
    setPrefs((v) => ({ ...v, calendar }));
  }
  async function persist(next: PatroEvent[]) {
    await saveEvents(next, userId ?? "guest");
    setEvents(next);
  }
  async function save(event: PatroEvent) {
    if (demo) {
      setDemo(false);
      await persist([event]);
    } else {
      if (userId) {
        if (!cloudReady) throw new Error("Reconnect to cloud before editing.");
        await upsertCloudEvent(event, userId);
      }
      await persist([...events.filter((e) => e.id !== event.id), event]);
    }
    setNotice("Event saved. Your next celebration is on the calendar.");
  }
  async function remove(id: string) {
    if (demo) {
      setEvents(events.filter((e) => e.id !== id));
      return;
    }
    if (userId) {
      if (!cloudReady) throw new Error("Reconnect to cloud before editing.");
      await deleteCloudEvent(id);
    }
    await persist(events.filter((e) => e.id !== id));
    setNotice("Event deleted.");
  }
  async function importBackup(file?: File) {
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024)
        throw new Error("Backup must be under 20 MB.");
      const next = importEvents(await file.text(), demo ? [] : events);
      if (userId) {
        if (!cloudReady) throw new Error("Reconnect before importing.");
        for (const e of next) await upsertCloudEvent(e, userId);
      }
      await persist(next);
      setDemo(false);
      setNotice("Backup imported. Existing events were preserved.");
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : "Could not import this backup.",
      );
    }
  }
  function showDemo() {
    setDemo(true);
    setEvents(
      [
        { name: "Aama", kind: "Birthday", offset: 2, calendar: "BS" },
        {
          name: "Aarav & Anisha",
          kind: "Anniversary",
          offset: 5,
          calendar: "BS",
        },
        { name: "Sophie", kind: "Birthday", offset: 9, calendar: "AD" },
        { name: "Call home", kind: "Other", offset: 12, calendar: "BS" },
      ].map((sample, i) => {
        const p = parts(
          shiftDate(now, sample.offset),
          sample.calendar as Calendar,
        );
        return {
          id: `demo-${i}`,
          name: sample.name,
          kind: sample.kind as PatroEvent["kind"],
          calendar: sample.calendar as Calendar,
          month: p.month,
          day: p.day,
          annual: true,
          timezone: prefs.zone,
          time: "09:00",
          reminders: [{ amount: 1, unit: "days" }],
          notes: "",
          updatedAt: new Date().toISOString(),
        };
      }),
    );
  }
  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="brand" href="/">
          <span className="brand-mark">
            <Leaf size={23} />
          </span>
          <span>
            birthday<span className="brand-light">patro</span>
            <small>Every date. Every connection.</small>
          </span>
        </a>
        <div className="header-tools">
          <span className="local-badge">
            <span className="status-dot" />
            {userId ? "Cloud account" : "On this device"}
          </span>
          <button
            className="icon-button"
            aria-label={
              prefs.dark ? "Switch to light mode" : "Switch to dark mode"
            }
            onClick={() => setPrefs((p) => ({ ...p, dark: !p.dark }))}
          >
            {prefs.dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            className="icon-button"
            aria-label="Open settings"
            onClick={() => setSettings(true)}
          >
            <Settings size={20} />
          </button>
          {!userId && (
            <a className="sign-in" href="/login">
              Sign in
            </a>
          )}
        </div>
      </header>
      <main className="app-main">
        <section className="greeting">
          <div>
            <div className="eyebrow">A LITTLE REMINDER. A LOT OF LOVE.</div>
            <h1>
              Keep your people close<span>.</span>
            </h1>
            <p>Different calendars. The same special people.</p>
          </div>
          <button
            className="button add-main"
            onClick={() => setEditor("new")}
            disabled={!ready}
          >
            <Plus size={18} /> Add event
          </button>
        </section>
        <div className="today-strip">
          <div>
            <CalendarDays size={18} />
            <strong>
              {label(now, prefs.calendar)} <span>{prefs.calendar}</span>
            </strong>
            <span className="today-secondary">
              {label(now, secondary)} {secondary}
            </span>
          </div>
          <span className="timezone-label">
            {prefs.zone.replaceAll("_", " ")}
          </span>
        </div>
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button
              className="icon-button"
              aria-label="Dismiss message"
              onClick={() => setNotice("")}
            >
              <X size={16} />
            </button>
          </div>
        )}
        {demo && (
          <div className="demo-banner">
            You’re exploring sample events. They aren’t saved and won’t send
            notifications.
            <button
              className="text-button"
              onClick={() => {
                setDemo(false);
                setEvents([]);
              }}
            >
              Exit demo
            </button>
          </div>
        )}
        <div className="workspace">
          <section className="calendar-card" aria-label="Calendar">
            <div className="calendar-toolbar">
              <div className="month-heading">
                <h2>
                  {yearView
                    ? number(view.year)
                    : `${months(prefs.calendar)[view.month - 1]} ${number(view.year)}`}
                </h2>
                <p>
                  {label(monthStart, secondary, false)} –{" "}
                  {label(monthEnd, secondary)} {secondary}
                </p>
              </div>
              <div className="calendar-navigation">
                <button
                  className="today-button"
                  onClick={() => {
                    const p = parts(now, prefs.calendar);
                    setView({ year: p.year, month: p.month });
                    setSelected(null);
                  }}
                >
                  Today
                </button>
                <button
                  className="icon-button"
                  aria-label="Previous period"
                  onClick={() => navigate(-1)}
                >
                  <ChevronLeft size={19} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Next period"
                  onClick={() => navigate(1)}
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>
            <div className="calendar-options">
              <div className="segmented" aria-label="Primary calendar">
                {(["BS", "AD"] as Calendar[]).map((c) => (
                  <button
                    aria-pressed={prefs.calendar === c}
                    className={prefs.calendar === c ? "active" : ""}
                    key={c}
                    onClick={() => switchCalendar(c)}
                  >
                    {c === "BS" ? "BS · नेपाली" : "AD · English"}
                  </button>
                ))}
              </div>
              <div className="segmented small">
                <button
                  className={!yearView ? "active" : ""}
                  aria-pressed={!yearView}
                  onClick={() => setYearView(false)}
                >
                  Month
                </button>
                <button
                  className={yearView ? "active" : ""}
                  aria-pressed={yearView}
                  onClick={() => setYearView(true)}
                >
                  Year
                </button>
              </div>
            </div>
            {yearView ? (
              <div className="year-grid">
                {months(prefs.calendar).map((m, i) => (
                  <button
                    key={m}
                    onClick={() => {
                      setView((v) => ({ ...v, month: i + 1 }));
                      setYearView(false);
                    }}
                  >
                    <strong>{m}</strong>
                    <span>
                      {
                        events.filter((e) => {
                          try {
                            const d = occurrence(
                              e,
                              toAD(
                                { year: view.year, month: i + 1, day: 1 },
                                prefs.calendar,
                              ),
                            );
                            return (
                              d &&
                              parts(d, prefs.calendar).month === i + 1 &&
                              parts(d, prefs.calendar).year === view.year
                            );
                          } catch {
                            return false;
                          }
                        }).length
                      }{" "}
                      events
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="weekdays">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                    (d) => (
                      <span key={d}>{d}</span>
                    ),
                  )}
                </div>
                <div className="calendar-grid">
                  {cells.map((date) => {
                    let p;
                    try {
                      p = parts(date, prefs.calendar);
                    } catch {
                      return <div key={date} />;
                    }
                    const entries = cellEvents(date);
                    let second = "";
                    try {
                      second = number(parts(date, secondary).day);
                    } catch {}
                    return (
                      <button
                        key={date}
                        className={`day ${p.month !== view.month ? "outside" : ""} ${date === now ? "is-today" : ""} ${selected === date ? "is-selected" : ""}`}
                        aria-label={`${label(date, prefs.calendar)}, ${entries.length} events`}
                        aria-pressed={selected === date}
                        onClick={() =>
                          setSelected(selected === date ? null : date)
                        }
                      >
                        <span className="day-event">
                          {entries.length > 0 && (
                            <>
                              {iconFor(entries[0].kind, 13)}
                              {entries.length > 1 && (
                                <small>{entries.length}</small>
                              )}
                            </>
                          )}
                        </span>
                        <span className="primary-date">{number(p.day)}</span>
                        {prefs.secondary && (
                          <span className="secondary-date">{second}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <footer className="calendar-legend">
              <span>
                <i className="legend-today" /> Today
              </span>
              <span>
                <Cake size={14} /> Birthday
              </span>
              <span>
                <Heart size={14} /> Anniversary
              </span>
              <span>
                <Sparkles size={14} /> Other
              </span>
            </footer>
          </section>
          <aside className="events-panel">
            <div className="panel-title">
              <div>
                <span className="eyebrow">YOUR PEOPLE, YOUR MOMENTS</span>
                <h2>
                  {selected
                    ? label(selected, prefs.calendar, false)
                    : "Coming up"}
                  <span className="count">{shown.length}</span>
                </h2>
              </div>
              <button
                className="icon-button"
                aria-label="Add event"
                onClick={() => setEditor("new")}
              >
                <Plus size={20} />
              </button>
            </div>
            <div className="event-tabs">
              {["All", "Birthday", "Anniversary", "Other"].map((f) => (
                <button
                  key={f}
                  className={filter === f ? "active" : ""}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {f === "Birthday"
                    ? "Birthdays"
                    : f === "Anniversary"
                      ? "Anniversaries"
                      : f}
                </button>
              ))}
            </div>
            <label className="search-field">
              <Search size={17} />
              <input
                aria-label="Search events"
                placeholder="Find someone special…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {selected && (
              <button
                className="text-button clear-date"
                onClick={() => setSelected(null)}
              >
                Show all upcoming events
              </button>
            )}
            <div className="event-list">
              {!ready ? (
                <p className="empty-copy">Opening your calendar…</p>
              ) : shown.length ? (
                shown.map(({ event, date, days }) => (
                  <button
                    className="event-row"
                    key={event.id}
                    onClick={() => setEditor(event)}
                  >
                    <span className={`avatar ${event.kind.toLowerCase()}`}>
                      {event.photo ? (
                        <img src={event.photo} alt="" />
                      ) : (
                        event.name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")
                      )}
                      <span className="avatar-kind">
                        {iconFor(event.kind, 11)}
                      </span>
                    </span>
                    <span className="event-detail">
                      <strong>{event.name}</strong>
                      <span>
                        {event.year && event.annual
                          ? `${parts(date, event.calendar).year - event.year}${event.kind === "Birthday" ? " years" : " years together"} · `
                          : ""}
                        {event.kind} · {label(date, event.calendar, false)}{" "}
                        {event.calendar}
                      </span>
                      <small>
                        {label(
                          date,
                          event.calendar === "BS" ? "AD" : "BS",
                          false,
                        )}{" "}
                        {event.calendar === "BS" ? "AD" : "BS"}
                      </small>
                    </span>
                    <span className={`countdown ${days <= 7 ? "soon" : ""}`}>
                      {days === 0 ? (
                        "Today"
                      ) : days === 1 ? (
                        "Tomorrow"
                      ) : (
                        <>
                          <strong>{days}</strong>
                          <small>days away</small>
                        </>
                      )}
                    </span>
                  </button>
                ))
              ) : (
                <div className="empty-state">
                  <span className="empty-art">
                    <Cake size={35} strokeWidth={1.4} />
                    <Heart size={15} className="little-heart" />
                  </span>
                  <h3>
                    {events.length
                      ? "A little breathing room"
                      : "Good days start with your people"}
                  </h3>
                  <p>
                    {events.length
                      ? "No events match this view. Try another date or filter."
                      : "Add a birthday, an anniversary, or any day that deserves a little love."}
                  </p>
                  {!events.length && (
                    <>
                      <button
                        className="button"
                        onClick={() => setEditor("new")}
                      >
                        <Plus size={17} /> Add your first event
                      </button>
                      <button
                        className="text-button demo-link"
                        onClick={showDemo}
                      >
                        Explore with sample events
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="gentle-note">
              <Heart size={19} />
              <p>
                A small reminder can make
                <br />
                <strong>someone’s whole day.</strong>
              </p>
            </div>
          </aside>
        </div>
        <div className="bottom-note">
          <Leaf size={16} />
          <span>
            Your celebrations follow their own calendar. Your connections cross
            every border.
          </span>
        </div>
      </main>
      <footer className="app-footer">
        <span>Made for the dates that matter.</span>
        <nav>
          <a href="/about">About</a>
          <a href="/help">Help</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/contact">Contact</a>
        </nav>
      </footer>
      {editor && (
        <EventForm
          initialDate={selected ?? undefined}
          initial={editor === "new" ? undefined : editor}
          calendar={prefs.calendar}
          zone={prefs.zone}
          onClose={() => setEditor(null)}
          onSave={save}
          onDelete={remove}
        />
      )}
      {settings && (
        <div className="modal-backdrop">
          <section
            className="modal settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
          >
            <header className="modal-heading">
              <div>
                <span className="eyebrow">MAKE IT YOURS</span>
                <h2 id="settings-title">Your preferences</h2>
              </div>
              <button
                className="icon-button"
                aria-label="Close settings"
                onClick={() => setSettings(false)}
              >
                <X />
              </button>
            </header>
            <label>
              Local timezone
              <input
                list="zones"
                key={prefs.zone}
                defaultValue={prefs.zone}
                onBlur={(e) => {
                  try {
                    today(e.target.value);
                    setPrefs((p) => ({ ...p, zone: e.target.value }));
                  } catch {
                    e.target.value = prefs.zone;
                    setNotice(
                      "Choose a valid IANA timezone, such as Asia/Kathmandu.",
                    );
                  }
                }}
              />
              <datalist id="zones">
                {[
                  ...new Set([
                    localZone,
                    "Asia/Kathmandu",
                    "America/New_York",
                    "America/Chicago",
                    "America/Denver",
                    "America/Los_Angeles",
                    "Europe/London",
                    "Asia/Tokyo",
                    "Australia/Sydney",
                    "UTC",
                  ]),
                ].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </datalist>
            </label>
            <button
              className="text-button"
              onClick={() => setPrefs((p) => ({ ...p, zone: localZone }))}
            >
              Use this device’s timezone ({localZone})
            </button>
            <p className="field-help">
              Your local timezone controls today and reminder previews. Each
              event has its own celebration timezone.
            </p>
            <label className="check-line">
              <input
                type="checkbox"
                checked={prefs.secondary}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, secondary: e.target.checked }))
                }
              />{" "}
              Show secondary calendar dates
            </label>
            <label className="check-line">
              <input
                type="checkbox"
                checked={prefs.nepali}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, nepali: e.target.checked }))
                }
              />{" "}
              Use Nepali numerals in the calendar
            </label>
            <label className="check-line">
              <input
                type="checkbox"
                checked={prefs.dark}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, dark: e.target.checked }))
                }
              />{" "}
              Dark appearance
            </label>
            <div className="settings-section">
              <h3>
                <Bell size={18} /> Notifications
              </h3>
              <p>
                Browser reminders work while this app is open. For reminders
                when it’s closed, export to your calendar below. Native Android
                notifications are planned.
              </p>
              <button
                className="button secondary"
                onClick={async () => {
                  if (!("Notification" in window)) {
                    setNotice("This browser does not support notifications.");
                    return;
                  }
                  const permission = await Notification.requestPermission();
                  setNotice(
                    permission === "granted"
                      ? "Notifications enabled while Birthday Patro is open."
                      : "Notifications are blocked. You can change this in browser settings.",
                  );
                }}
              >
                Enable browser notifications
              </button>
              <a className="text-button" href="/help#reminders">
                How reminders work
              </a>
              <button
                className="text-button"
                onClick={async () => {
                  const { exportCalendar } = await import("../lib/ics");
                  exportCalendar(events);
                }}
              >
                Export upcoming events to calendar (.ics)
              </button>
            </div>
            <div className="settings-section">
              <h3>
                <Download size={18} /> Your data
              </h3>
              <p>
                {userId
                  ? `Signed in as ${account}. Changes sync when connected.`
                  : "Saved only in this browser. Clearing site data removes your events. Keep a backup or sign in to sync."}
              </p>
              <div className="backup-actions">
                <button
                  className="button secondary"
                  onClick={() => exportEvents(events)}
                >
                  <Download size={16} /> Export backup
                </button>
                <label className="button secondary file-label">
                  <Upload size={16} /> Import backup
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void importBackup(e.target.files?.[0])}
                  />
                </label>
              </div>
              {!userId ? (
                <a className="text-button" href="/login">
                  Sign in to sync across devices
                </a>
              ) : (
                <>
                  <button
                    className="text-button"
                    onClick={async () => {
                      try {
                        const remote = await fetchCloudEvents();
                        await persist(remote);
                        setCloudReady(true);
                        setNotice("Cloud events refreshed.");
                      } catch {
                        setNotice("Could not reach cloud. Please try again.");
                      }
                    }}
                  >
                    Refresh from cloud
                  </button>
                  <button
                    className="text-button"
                    onClick={async () => {
                      try {
                        if (!cloudReady)
                          throw new Error("Refresh cloud first.");
                        const guest = await loadEvents();
                        const merged = [...events];
                        for (const e of guest)
                          if (!merged.some((v) => v.id === e.id)) {
                            await upsertCloudEvent(e, userId);
                            merged.push(e);
                          }
                        await persist(merged);
                        setNotice("Device events copied into your account.");
                      } catch {
                        setNotice(
                          "Could not merge device events. Please reconnect and retry.",
                        );
                      }
                    }}
                  >
                    Copy guest events into this account
                  </button>
                  <button
                    className="text-button"
                    onClick={async () => {
                      const result = await cloud!.auth.signOut();
                      if (result.error) setNotice(result.error.message);
                      else window.location.reload();
                    }}
                  >
                    <LogOut size={16} /> Sign out
                  </button>
                  <a className="text-button danger" href="/delete-account">
                    Delete account and cloud data
                  </a>
                </>
              )}
              {!userId && (
                <button
                  className="text-button danger"
                  onClick={async () => {
                    if (!clearConfirm) {
                      setClearConfirm(true);
                      return;
                    }
                    try {
                      await persist([]);
                      setDemo(false);
                      setClearConfirm(false);
                      setNotice("All device events deleted.");
                    } catch {
                      setNotice("Could not clear device storage.");
                    }
                  }}
                >
                  {clearConfirm
                    ? "Confirm: delete all device events"
                    : "Delete all device events"}
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
