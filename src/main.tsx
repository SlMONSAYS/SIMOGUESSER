import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock3,
  Compass,
  Earth,
  Flag,
  Settings2,
  Target,
  X,
  ExternalLink,
} from "lucide-react";
import { Forest } from "./Forest";
import {
  answered,
  areas,
  create,
  day,
  defaults,
  empty,
  loadBook,
  modes,
  place,
  read,
  recordKey,
  sources,
  total,
  validRun,
  write,
  type Result,
  type Mode,
  type Book,
  type Run,
  type Config,
} from "./engine";
import "./style.css";
const Game = lazy(() => import("./Game"));
const cards = [
  ["daily", CalendarDays],
  ["streak", Flag],
  ["speed", Clock3],
  ["rings", Target],
] as const;
const sections = ["Home", "Modes", "Fieldbook", "Guide"];
function App() {
  const [book, setBook] = useState(loadBook);
  const [run, setRun] = useState<Run | null>(() =>
    read<Run | null>("active", null, validRun),
  );
  const [playing, show] = useState(false),
    [saved, ok] = useState(true);
  const [current, nav] = useState("Home");
  const [cfg, edit] = useState<Config>(book.custom);
  const [modal, title] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const change = (patch: Partial<Book>) =>
    setBook((prev) => ({ ...prev, ...patch }));
  function popup(name: string) {
    title(name);
    dialog.current?.showModal();
  }
  function home() {
    show(false);
    if (run?.finished) setRun(null);
    window.scrollTo(0, 0);
    nav("Home");
  }
  function play(c: Config, ids?: Result[]) {
    dialog.current?.close();
    const next = create(c, book.recent, book.avoid, ids);
    next.practice =
      !!ids ||
      c.mode === "practice" ||
      (c.mode === "daily" &&
        book.history.some(
          (b) => b.date === next.date && b.cfg.mode === "daily" && !b.practice,
        ));
    if (c.mode === "expedition" && c.count !== -1) change({ custom: c });
    setRun(next);
    show(true);
    window.scrollTo(0, 0);
  }
  function setup(mode: Mode) {
    edit(mode === "expedition" ? book.custom : defaults(mode));
    popup("Setup");
  }
  useEffect(() => {
    document.documentElement.classList.toggle("still", book.still);
    ok(write("book", book));
  }, [book]);
  useEffect(() => {
    if (!write("active", run?.finished ? null : run)) ok(false);
    if (!run) return;
    if (run.finished) {
      setBook((b) => {
        if (b.history.some((h) => h.uid === run.uid)) return b;
        const daily = run.cfg.mode === "daily";
        const already =
          daily &&
          loadBook().history.some(
            (h) => h.date === run.date && h.cfg.mode === "daily" && !h.practice,
          );
        const stamped = {
          ...run,
          retry: undefined,
          live: undefined,
          practice: run.practice || already,
        };
        return {
          ...b,
          history: [stamped, ...b.history]
            .slice(0, 100)
            .filter(
              (_, i, a) =>
                i === 0 ||
                a
                  .slice(0, i)
                  .reduce((total, x) => total + x.results.length, 0) < 950,
            ),
        };
      });
    } else if (run.started) {
      const seen = run.live?.id || run.ids[run.index];
      setBook((b) =>
        b.recent[0] === seen
          ? b
          : { ...b, recent: [seen, ...b.recent].slice(0, 80) },
      );
    }
  }, [run]);
  useEffect(() => {
    if (playing) return;
    const nodes = sections.map((id) => document.getElementById(id)!);
    const listen = () => {
      const height = document.documentElement.scrollHeight - innerHeight;
      document.documentElement.style.setProperty(
        "--percent",
        Math.min(100, (100 * scrollY) / (height || 1)) + "%",
      );
      nav(
        scrollY >= height - 4
          ? "Guide"
          : nodes
              .filter((n) => n.getBoundingClientRect().top < innerHeight * 0.42)
              .at(-1)?.id || "Home",
      );
    };
    const pointer = (e: PointerEvent) => {
      const el = document.getElementById("glow")!;
      el.style.transform =
        "translate(" + (e.clientX - 220) + "px," + (e.clientY - 220) + "px)";
    };
    const moon = () => {
      const svg = document.querySelector(".forest")!;
      const box = svg.getBoundingClientRect();
      document.documentElement.style.setProperty(
        "--moon",
        String((box.height * 1600) / (880 * box.width)),
      );
    };
    moon();
    window.addEventListener("resize", moon);
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) e.target.classList.add("entered");
      }),
    );
    document.querySelectorAll(".rise").forEach((n) => observer.observe(n));
    listen();
    window.addEventListener("scroll", listen);
    window.addEventListener("pointermove", pointer);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", moon);
      window.removeEventListener("scroll", listen);
      window.removeEventListener("pointermove", pointer);
    };
  }, [playing]);
  if (run && playing)
    return (
      <Suspense fallback={<div className="mask">Opening the fieldbook…</div>}>
        <Game key={run.uid} {...{ run, setRun, book, change, home, play }} />
      </Suspense>
    );
  const today = book.history.find(
    (h) => h.cfg.mode === "daily" && h.date === day() && !h.practice,
  );
  const jump = (id: string) =>
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior:
          book.still || matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
      });
  const details = cfg.mode === "google";
  const custom = ["expedition", "practice", "google"].includes(cfg.mode);
  return (
    <>
      <div id="glow" />
      <nav>
        <div className="progress" />
        {sections.map((id) => (
          <button
            key={id}
            aria-current={current === id ? "location" : undefined}
            onClick={() => jump(id)}
          >
            {id}
          </button>
        ))}
        <button aria-label="Settings" onClick={() => popup("Settings")}>
          <Settings2 size={17} />
        </button>
      </nav>
      <section className="hero" id="Home">
        <Forest />
        <div className="opening">
          <div className="eyebrow">
            <span />A Fieldbook of Places
            <span />
          </div>
          <h1>SIMOGUESSER</h1>
          <div className="meta">
            Solo Geography <i>·</i>{" "}
            {new Date().toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </div>
          <div className="start">
            <button
              className="primary"
              onClick={() => (run ? show(true) : play(book.custom))}
            >
              <Compass />
              {run ? "Resume Game" : "Play Expedition"}
              <ArrowRight />
            </button>
            <div className="row">
              {!run && (
                <button
                  className="link"
                  onClick={() => play({ ...defaults("expedition"), count: -1 })}
                >
                  Play Endless
                </button>
              )}
              <button className="link" onClick={() => setup("expedition")}>
                {run ? "New Expedition" : "Customize"}
                <Settings2 />
              </button>
            </div>
          </div>
          <button
            className="down"
            aria-label="Explore modes"
            onClick={() => jump("Modes")}
          >
            <ArrowDown />
          </button>
        </div>
      </section>
      <main className="paper">
        <section id="Modes" className="rise">
          <h2>Ways to Play</h2>
          <p>
            Read the signs, study the landscape, then{" "}
            <strong>place your pin</strong>. Every guess measures the distance
            back to where you began.
          </p>
          <div className="cards">
            {cards.map(([id, Icon]) => (
              <button key={id} onClick={() => setup(id)}>
                <Icon />
                <b>{modes[id][0]}</b>
                <span>
                  {id === "daily" && today
                    ? "Today · " + total(today) + " pts · Replay"
                    : modes[id][1]}
                </span>
              </button>
            ))}
          </div>
          <button className="line" onClick={() => setup("practice")}>
            <BookOpen />
            <span>Field Practice</span>
            <ArrowRight />
          </button>
          <button className="line" onClick={() => setup("google")}>
            <Earth />
            <span>Google Street View</span>
            <ExternalLink />
          </button>
        </section>
        <section id="Fieldbook" className="rise">
          <h2>Your Fieldbook</h2>
          {!saved && (
            <p>
              Storage is unavailable. Your progress will only last for this
              visit.
            </p>
          )}
          {book.history.length === 0 ? (
            <p>
              Your first finished trip will start a record of your best guesses,
              streaks and notes. It stays on this device.
            </p>
          ) : (
            <>
              <p>
                <strong>{book.history.length}</strong> trips through{" "}
                <strong>
                  {
                    new Set(
                      book.history.flatMap((b) =>
                        b.results.map((x) => answered(x).country),
                      ),
                    ).size
                  }
                </strong>{" "}
                countries in this fieldbook.
              </p>
              {book.history.slice(0, 10).map((b) => (
                <details key={b.uid}>
                  <summary>
                    {modes[b.cfg.mode][0]} · {b.date} · {total(b)} pts{" "}
                    {b.practice ? " · Practice" : ""}
                  </summary>
                  <p>
                    {b.cfg.pool} · {b.cfg.rule}
                    {!b.practice
                      ? " · Personal best " +
                        Math.max(
                          ...book.history
                            .filter(
                              (h) =>
                                !h.practice && recordKey(h) === recordKey(b),
                            )
                            .map(total),
                        )
                      : ""}
                  </p>
                  {b.results.map((x, i) => (
                    <div className="entry" key={i}>
                      {answered(x).town}, {answered(x).country} · {x.points} pts{" "}
                      {x.note && <p>{x.note}</p>}
                    </div>
                  ))}
                </details>
              ))}
            </>
          )}
        </section>
        <section className="rise" id="Guide">
          <h2>Field Guide</h2>
          <details open>
            <summary>Where do I begin?</summary>
            <p>
              Start an expedition. Drag the scene to look around, zoom in for
              clues and use the arrows to follow the street. HD requests a
              larger image and can use more mobile data. Press{" "}
              <strong>R</strong> to return to the start or <strong>M</strong> to
              open the map. Tap once to place a pin, adjust it and lock your
              guess.
            </p>
          </details>
          <details>
            <summary>Is there a round limit?</summary>
            <p>
              Choose Play Endless, or set Rounds to Endless in a custom game.
              Finish after any guess. Live discovery searches for new panoramas
              in and around towns across the world. Some regions have much more
              coverage than others. If no photo loads, the game uses a backup
              collection. Locations may repeat. Daily routes and country streaks
              use the checked collection.
            </p>
          </details>
          <details>
            <summary>How are guesses scored?</summary>
            <p>
              Each ordinary pin is worth up to 1,000 points. A miss of 250 km
              earns 500. Time adds no bonus. When a clock expires, your last pin
              counts. An empty map scores zero. Timers keep running in other
              tabs.
            </p>
          </details>
          <details>
            <summary>Can I play with Google Street View?</summary>
            <p>
              Yes. Choose Google Street View under Ways to Play. It opens Google
              Maps in a separate tab, where labels may give clues. Return to
              this tab to guess the town center. The in-game 360° photos use
              Panoramax and score the exact camera position.
            </p>
          </details>
          <details>
            <summary>What if a road is unavailable?</summary>
            <p>
              Retry the start or choose another view. Use the close button to
              avoid a location. Daily routes use the same starting list for each
              UTC date. Your first completed attempt counts. Later attempts are
              practice.
            </p>
          </details>
          <details>
            <summary>Where do the photos and data come from?</summary>
            <p>
              Photographers share their work through{" "}
              <a href="https://panoramax.xyz/">Panoramax</a>. Each view links to
              its source and license. Camera movement follows the contributor’s
              route. Maps ©{" "}
              <a href="https://www.openstreetmap.org/copyright">
                OpenStreetMap contributors
              </a>
              . Place names and modified coordinates from{" "}
              <a href="https://www.geonames.org/">GeoNames</a> under{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>
              . Boundaries from Natural Earth.{" "}
              <a href="./NOTICE.txt">Software and font credits</a>.
            </p>
          </details>
          <details>
            <summary>Privacy and Terms</summary>
            <p>
              This independent game is provided as is for personal play. Records
              stay in this browser. No account, device location or analytics
              required. GitHub Pages and the photo and map hosts receive normal
              web requests, including your IP address. Opening Google Maps is
              optional and subject to{" "}
              <a href="https://policies.google.com/terms">Google’s terms</a> and{" "}
              <a href="https://policies.google.com/privacy">privacy policy</a>.
              Respect each contributor’s license.
            </p>
          </details>
        </section>
        <footer>
          <span className="eyebrow">Take the long way home.</span>
          <button className="link" onClick={() => jump("Home")}>
            Back to Top
          </button>
        </footer>
      </main>
      <dialog
        ref={dialog}
        aria-label={modal === "Setup" ? modes[cfg.mode][0] : modal}
      >
        <button
          className="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {modal === "Setup" ? (
          <>
            <h2>{modes[cfg.mode][0]}</h2>
            {details && (
              <p>
                Explore the nearest panorama in a separate Google Maps tab.
                Place names may be visible. Return to guess the requested town
                center. No API key needed.
              </p>
            )}
            {cfg.mode === "rings" && (
              <p>
                Choose a radius when you place your pin. A hit earns 8, 5, 3 or
                1 points as the radius grows. A miss earns zero.
              </p>
            )}
            {cfg.mode === "daily" && (
              <p>
                {today
                  ? "Your first score is saved. This run is practice."
                  : "The same route all day."}{" "}
                Resets at{" "}
                {new Date(Date.parse(day()) + 86400000).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}{" "}
                local time.
              </p>
            )}
            {cfg.mode === "streak" && (
              <p>
                Choose a country for each panorama. Your first miss ends the
                streak.
              </p>
            )}
            {cfg.mode === "practice" && (
              <p>
                Take your time, reveal any answer and write a note. Practice is
                unscored in your records.
              </p>
            )}
            {custom ? (
              <div className="fields">
                <label>
                  Region
                  <select
                    value={cfg.pool}
                    onChange={(e) => edit({ ...cfg, pool: e.target.value })}
                  >
                    {areas(cfg.mode).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Rounds
                  <select
                    value={cfg.count}
                    onChange={(e) => edit({ ...cfg, count: +e.target.value })}
                  >
                    {[3, 5, 10, -1].map((n) => (
                      <option key={n} value={n}>
                        {n === -1 ? "Endless" : n}
                      </option>
                    ))}
                  </select>
                </label>
                {!details && (
                  <label>
                    Observation
                    <select
                      value={cfg.rule}
                      onChange={(e) =>
                        edit({ ...cfg, rule: e.target.value as Config["rule"] })
                      }
                    >
                      {["Roam", "Look around", "Fixed view"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                )}
                {cfg.mode === "expedition" && (
                  <label>
                    Per Round
                    <select
                      value={cfg.seconds}
                      onChange={(e) =>
                        edit({ ...cfg, seconds: +e.target.value })
                      }
                    >
                      {[0, 30, 60, 120, 180].map((n) => (
                        <option key={n} value={n}>
                          {n ? n + " seconds" : "Unlimited"}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <small>
                  {details
                    ? sources("google").length.toLocaleString() +
                      " towns worldwide."
                    : "Explore live 360° discoveries with a backup collection when coverage is sparse."}{" "}
                  {cfg.count === -1
                    ? "Play until you choose Finish Trip after a guess."
                    : "Small pools may have fewer rounds."}
                </small>
              </div>
            ) : (
              <p>
                {cfg.count ? cfg.count + " rounds · " : ""}
                {cfg.rule} ·{" "}
                {cfg.seconds ? cfg.seconds + "s per round" : "Untimed"}
              </p>
            )}
            {run && <small>This replaces your unfinished run.</small>}
            <button className="primary" onClick={() => play(cfg)}>
              Start {modes[cfg.mode][0]} <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <h2>Settings</h2>
            <div className="fields">
              <label>
                Distance
                <select
                  value={book.imperial ? "Miles" : "Kilometers"}
                  onChange={(e) =>
                    change({ imperial: e.target.value === "Miles" })
                  }
                >
                  <option>Kilometers</option>
                  <option>Miles</option>
                </select>
              </label>
              <label>
                Reduce Motion
                <input
                  type="checkbox"
                  checked={book.still}
                  onChange={() => change({ still: !book.still })}
                />
              </label>
              {book.avoid.length > 0 && (
                <button onClick={() => change({ avoid: [] })}>
                  Restore {book.avoid.length} Avoided Locations
                </button>
              )}
              <button
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(
                    new Blob([JSON.stringify(book)], {
                      type: "application/json",
                    }),
                  );
                  a.download = "simoguesser.json";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 500);
                }}
              >
                Export Fieldbook
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Erase your records, settings and current run on this device?",
                    )
                  ) {
                    setBook(empty);
                    setRun(null);
                    dialog.current?.close();
                  }
                }}
              >
                Erase Local Data
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
