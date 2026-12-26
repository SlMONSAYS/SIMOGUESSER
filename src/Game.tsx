import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  Compass,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Map,
  ExternalLink,
  Timer,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { ViewerPanel } from "./Viewer";
import { GuessMap } from "./Map";
import { discover, shouldDiscover } from "./discover";
import {
  answered,
  bearing,
  advance,
  countries,
  end,
  expire,
  median,
  modes,
  place,
  rings,
  payouts,
  street,
  submit,
  total,
  units,
  recordKey,
  type Result,
  type Book,
  type Run,
  type Config,
} from "./engine";

type Props = {
  run: Run;
  setRun: Dispatch<SetStateAction<Run | null>>;
  book: Book;
  change: (values: Partial<Book>) => void;
  home: () => void;
  play: (cfg: Config, retry?: Result[]) => void;
};
function CountryPicker({
  selected,
  set,
}: {
  selected?: string;
  set: (s: string) => void;
}) {
  const [q, search] = useState("");
  const fold = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
  const alias: Record<string, string> = {
    "United States": "usa america",
    "United Kingdom": "uk britain england",
    Türkiye: "turkey",
    Czechia: "czech republic",
    Netherlands: "holland",
  };
  const options = countries.filter((c) =>
    fold(c + " " + (alias[c] || "")).includes(fold(q)),
  );
  return (
    <div className="country">
      <h2>Which Country?</h2>
      <input
        autoFocus
        type="search"
        aria-label="Filter countries"
        placeholder="Search countries"
        value={q}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && options.length === 1) set(options[0]);
        }}
      />
      <div>
        {options.map((c) => (
          <button
            className={selected === c ? "selected" : ""}
            key={c}
            onClick={() => set(c)}
          >
            {c}
          </button>
        ))}
        {!options.length && <p>No matching country.</p>}
      </div>
    </div>
  );
}
function Summary({ run, book, home, play }: Props) {
  const [detail, setDetail] = useState<number | null>(null);
  const r = detail !== null ? run.results[detail] : undefined;
  const med = median(run),
    streak = run.cfg.mode === "streak",
    ring = run.cfg.mode === "rings";
  const prev = book.history
    .filter(
      (b) =>
        b.uid !== run.uid && !b.practice && recordKey(b) === recordKey(run),
    )
    .map(total);
  const retry = run.results
    .filter((x) => (streak ? !x.points : x.d === undefined || x.d > 20))
    .sort((a, b) => (b.d ?? 1e6) - (a.d ?? 1e6));
  return (
    <main className="paper review">
      <span className="eyebrow">
        {modes[run.cfg.mode][0]}
        {run.practice ? " · Practice" : ""}
      </span>
      <h1>
        {total(run).toLocaleString()} {streak ? "Correct" : "Points"}
      </h1>
      <p>
        {med !== undefined
          ? "Median miss of " +
            units(med, book.imperial) +
            " · Closest guess " +
            units(
              Math.min(...run.results.map((x) => x.d ?? Infinity)),
              book.imperial,
            )
          : streak
            ? "Your streak ended in " +
              place(run.results.at(-1)!.id).country +
              "."
            : "No pins placed."}
      </p>
      {ring && (
        <p>
          {run.results.filter((r) => r.points > 0).length} of{" "}
          {run.results.length} rings contained the start.
        </p>
      )}
      {!run.practice && run.cfg.mode !== "practice" && prev.length > 0 && (
        <p>Previous best for these rules · {Math.max(...prev)}</p>
      )}
      <div className="row wrap">
        <button className="primary" onClick={() => play(run.cfg)}>
          Play Again
        </button>
        <button onClick={home}>Home</button>
        {retry.length > 0 && (
          <button
            onClick={() =>
              play(
                {
                  ...run.cfg,
                  mode: run.cfg.mode === "google" ? "google" : "practice",
                  seconds: 0,
                  rule: "Roam",
                },
                retry,
              )
            }
          >
            Practice Misses
          </button>
        )}
      </div>
      <h2>Round Review</h2>
      {!!run.earlier && (
        <p>
          Showing the last 80 rounds and their distance statistics. Your total
          includes every round.
        </p>
      )}
      {run.results.map((x, i) => (
        <div key={i}>
          <button
            className="line"
            aria-expanded={detail === i}
            onClick={() => setDetail(detail === i ? null : i)}
          >
            <span>
              {i + 1 + (run.earlier || 0)} · {answered(x).town},{" "}
              {answered(x).country}
            </span>
            <span>
              {x.d === undefined
                ? x.country || "No pin"
                : units(x.d, book.imperial)}{" "}
              · {x.points} pts
            </span>
          </button>
          {detail === i && r && (
            <>
              <div className="smallmap">
                <GuessMap target={answered(x)} pin={x.pin} radius={x.radius} />
              </div>
              {x.note && <p>{x.note}</p>}
            </>
          )}
        </div>
      ))}
    </main>
  );
}
export default function Game(props: Props) {
  const { run: r, book, setRun, home, change } = props;
  const [full, fullscreen] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const changed = () => fullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const [open, setOpen] = useState(false),
    [wide, setWide] = useState(false),
    [now, tick] = useState(Date.now);
  const [inspect, setInspect] = useState(false);
  const [openedOnce, showMap] = useState(false);
  const [hint, tell] = useState(book.history.length === 0 && !r.started);
  useEffect(() => {
    if (r.started && hint) {
      const t = setTimeout(() => tell(false), 6800);
      return () => clearTimeout(t);
    }
  }, [r.started, hint]);
  const exit = useRef<HTMLDialogElement>(null);
  const { cfg, results, revealed } = r;
  const mode = cfg.mode,
    streak = mode === "streak",
    ring = mode === "rings",
    external = mode === "google",
    practice = mode === "practice";
  const p = r.live || place(r.ids[r.index]);
  const searching = shouldDiscover(r);
  const endless = cfg.count === -1;
  useEffect(() => {
    if (!searching) return;
    const cancel = new AbortController();
    const done = (live: Run["live"]) => {
      if (cancel.signal.aborted) return;
      setRun((old) =>
        old && old.uid === r.uid && old.index === r.index && shouldDiscover(old)
          ? { ...old, live }
          : old,
      );
    };
    discover(r, cancel.signal, [...book.recent, ...book.avoid])
      .then(done)
      .catch(() => done(null));
    return () => cancel.abort();
  }, [r.uid, r.index, searching]);
  const last = results.at(-1);
  const shown = revealed && !inspect;
  const patch = (v: Partial<Run>) =>
    setRun((old) => (old ? { ...old, ...v } : null));
  const ready = () =>
    setRun((old) =>
      old && !old.started && old.uid === r.uid && old.index === r.index
        ? { ...old, started: Date.now() }
        : old,
    );
  function lock() {
    const t = Date.now();
    setRun((old) => (old ? submit(old, t) : null));
    setOpen(false);
  }
  function next(skip = false) {
    setOpen(false);
    showMap(false);
    setInspect(false);
    setWide(false);
    tell(false);
    tick(Date.now());
    setRun((old) => (old ? advance(old, skip) : null));
  }
  function omit() {
    if (r.ids.length < 2) {
      setRun(null);
      home();
      return;
    }
    if (!book.avoid.includes(p.id))
      change({ avoid: [...book.avoid, p.id].slice(-300) });
    next(true);
  }
  useEffect(() => {
    if (!r.started || revealed || !cfg.seconds || r.finished) return;
    const check = () => {
      const t = Date.now();
      tick(t);
      if (expire(r, t)) lock();
    };
    const handle = setInterval(check, 200);
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(handle);
      document.removeEventListener("visibilitychange", check);
    };
  }, [r.started, revealed, r.finished, cfg.seconds]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        exit.current?.open ||
        r.finished
      )
        return;
      if (e.key === "Escape") {
        setOpen(false);
        setInspect(false);
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key.toLowerCase() === "m" && r.started && !revealed) toggle();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [r.started, revealed, r.finished]);
  if (r.finished) return <Summary {...props} />;
  const remaining = Math.min(
    cfg.seconds,
    Math.max(
      0,
      Math.ceil(((r.started || now) + cfg.seconds * 1000 - now) / 1000),
    ),
  );
  const toggle = () => {
    showMap(true);
    setOpen((x) => !x);
    tell(false);
  };
  return (
    <main className="game">
      <header className="hud">
        <button
          aria-label="Exit game"
          onClick={() => exit.current?.showModal()}
        >
          <X />
        </button>
        <div>
          <b>{endless ? "Endless" : modes[mode][0]}</b>
          <small>
            {external ? "Google Maps ↗" : cfg.rule + (r.live ? " · Live" : "")}
            {r.practice ? " · Practice" : ""}
          </small>
        </div>
        <span className="grow" />
        {document.fullscreenEnabled && (
          <button
            className="fullscreen"
            aria-label={full ? "Exit fullscreen" : "Fullscreen"}
            onClick={() => {
              void (
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              ).catch(() => {});
            }}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        )}
        <span>
          {streak
            ? "Streak " + total(r)
            : "Round " +
              ((r.earlier || 0) + results.length + (revealed ? 0 : 1)) +
              (endless ? "" : " / " + cfg.count)}
        </span>
        {!streak && <span className="score">{total(r)} pts</span>}
        {!!cfg.seconds && !revealed && (
          <span className="clock">
            <Timer />
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </span>
        )}
      </header>
      {searching ? (
        <div className="finding">
          <Compass />
          <span className="eyebrow">Finding a new street…</span>
          <button className="link" onClick={() => patch({ live: null })}>
            Use a backup view
          </button>
        </div>
      ) : shown && last ? (
        <div className="reveal" key={"end" + r.index}>
          <div className="maparea">
            <GuessMap pin={last.pin} target={p} radius={last.radius} />
            <span className="legend">
              {last.pin ? "● Your pin　" : ""}★ Start
            </span>
          </div>
          <div className="result">
            <div>
              <span className="eyebrow">
                {streak
                  ? last.points
                    ? "Correct"
                    : "Streak ended"
                  : last.d === undefined
                    ? last.timeout
                      ? "Time’s up"
                      : "Revealed"
                    : units(last.d, book.imperial) +
                      " away" +
                      (last.pin && bearing(last.pin, p)
                        ? " · " + bearing(last.pin, p) + " of your pin"
                        : "")}
              </span>
              <h2>
                {external ? "Near " : ""}
                {p.town}, {p.country}
              </h2>
              <small>
                {last.country ? "Your pick · " + last.country + " · " : ""}
                {ring
                  ? (last.points ? "Inside" : "Outside") +
                    " " +
                    units(r.radius, book.imperial) +
                    " · "
                  : ""}
                +{last.points} pts · {last.elapsed}s{" "}
                {last.timeout ? " · Time expired" : ""}
              </small>
            </div>
            <div className="row wrap">
              {!external && (
                <button onClick={() => setInspect(true)}>Revisit</button>
              )}
              <a
                className="link"
                href={street(p)}
                target="_blank"
                rel="noreferrer"
              >
                Street View <ExternalLink />
              </a>
              {endless && (
                <button onClick={() => patch({ finished: true })}>
                  Finish Trip
                </button>
              )}
              <button className="primary" onClick={() => next()}>
                {end(r) ? "See Results" : "Next Location"} <ArrowRight />
              </button>
            </div>
            {practice && (
              <input
                aria-label="Private clue note"
                maxLength={220}
                placeholder="Add a private clue for your fieldbook…"
                value={last.note || ""}
                onChange={(e) =>
                  patch({
                    results: [
                      ...results.slice(0, -1),
                      { ...last, note: e.target.value },
                    ],
                  })
                }
              />
            )}
          </div>
        </div>
      ) : (
        <>
          <div
            className={
              "playfield " + (open ? "opened " : "") + (wide ? "wide" : "")
            }
          >
            <div className="viewbox" inert={open && wide}>
              {"photo" in p ? (
                <ViewerPanel
                  key={p.id}
                  origin={p}
                  rule={cfg.rule}
                  ready={ready}
                  fallback={
                    r.live && !r.started && !r.retry
                      ? () => patch({ live: null })
                      : undefined
                  }
                  skip={inspect ? undefined : omit}
                  active={!open}
                />
              ) : (
                <div className="external paper">
                  <span className="eyebrow">A two-tab expedition</span>
                  <h2>Look Around in Street View</h2>
                  <p>
                    Open Google Maps, explore the nearest panorama, then return
                    here to drop a pin. Google may show place names. Your target
                    is the town center, so the camera may be a little way off.
                  </p>
                  <a
                    className="primary"
                    target="_blank"
                    rel="noreferrer"
                    href={street(p)}
                    onClick={ready}
                  >
                    {r.started ? "Reopen" : "Open"} Google Street View{" "}
                    <ExternalLink />
                  </a>
                  <button className="link" onClick={() => next(true)}>
                    No imagery? Try another location
                  </button>
                </div>
              )}
              {!external && hint && r.started && !open && !inspect && (
                <div className="pano-hint">
                  {cfg.rule === "Fixed view"
                    ? "Study the scene."
                    : cfg.rule === "Roam"
                      ? "Drag to look around. Use the arrows to travel."
                      : "Drag to look around."}{" "}
                  {streak
                    ? "Choose the country."
                    : "Guess the starting point on the map."}
                  <button className="link" onClick={() => tell(false)}>
                    Got It
                  </button>
                </div>
              )}
            </div>
            {(open || openedOnce) && (
              <section className={open ? "pick" : "pick collapsed"}>
                <div className="row pickhead">
                  <button onClick={toggle}>
                    <ArrowLeft /> Street
                  </button>
                  <span className="grow" />
                  <span>
                    {streak
                      ? "Choose a country"
                      : r.pin
                        ? "Pin placed"
                        : "Tap to drop a pin"}
                  </span>
                  <button
                    className="expand"
                    aria-label="Resize map"
                    onClick={() => setWide((x) => !x)}
                  >
                    {wide ? <Minimize2 /> : <Maximize2 />}
                  </button>
                </div>
                {streak ? (
                  <CountryPicker
                    selected={r.country}
                    set={(country) => patch({ country })}
                  />
                ) : (
                  <GuessMap
                    pin={r.pin}
                    choose={(pin) => {
                      if (!expire(r, Date.now())) patch({ pin });
                    }}
                    radius={ring ? r.radius : undefined}
                  />
                )}
                {ring && (
                  <div className="radii">
                    {rings.map((n, i) => (
                      <button
                        key={n}
                        className={r.radius === n ? "selected" : ""}
                        onClick={() => patch({ radius: n })}
                      >
                        {units(n, book.imperial)}
                        <small>{payouts[i]} pts</small>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
          <footer className="actions row">
            {inspect ? (
              <button onClick={() => setInspect(false)}>Back to Result</button>
            ) : (
              <>
                {practice && (
                  <button onClick={lock} disabled={!r.started}>
                    Reveal
                  </button>
                )}
                {!open && (
                  <button
                    onClick={toggle}
                    className="primary"
                    disabled={!r.started}
                  >
                    <Map />
                    {streak ? "Choose Country" : "Open Map"}
                  </button>
                )}
                {open && (
                  <button
                    className="primary"
                    onClick={lock}
                    disabled={streak ? !r.country : !r.pin}
                  >
                    <MapPin />
                    Lock Guess{streak && r.country ? " · " + r.country : ""}
                  </button>
                )}
                {open && !streak && r.pin && (
                  <button
                    onClick={() => {
                      if (!expire(r, Date.now())) patch({ pin: undefined });
                    }}
                  >
                    Clear
                  </button>
                )}
              </>
            )}
          </footer>
        </>
      )}
      <dialog ref={exit}>
        <h2>Leave This Round?</h2>
        <p>
          Your progress will stay on this device. Timed rounds keep running.
        </p>
        <div className="row wrap">
          <button onClick={() => exit.current?.close()}>Keep Playing</button>
          <button
            onClick={() => {
              exit.current?.close();
              home();
            }}
          >
            Save &amp; Exit
          </button>
          {!revealed && r.ids.length > 1 && (
            <button
              className="link"
              onClick={() => {
                exit.current?.close();
                omit();
              }}
            >
              Avoid This Location
            </button>
          )}
        </div>
      </dialog>
    </main>
  );
}
