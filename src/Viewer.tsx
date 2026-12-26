import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Navigation2,
  RotateCcw,
  Minus,
  Plus,
} from "lucide-react";
import "pannellum/build/pannellum.css";
import "pannellum";
import type { Scene, Config } from "./engine";
type Link = { rel: string; href: string };
async function step(
  url: string,
  origin: Scene,
  signal: AbortSignal,
  hd = false,
): Promise<Scene> {
  if (!url.startsWith("https://api.panoramax.xyz/api/collections/"))
    throw Error();
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  if (!response.ok) throw Error();
  const f = await response.json();
  const photo = hd ? f.assets.hd?.href : f.assets.sd?.href;
  const link = (rel: string) =>
    f.links.find((x: Link) => x.rel === rel)?.href || "";
  if (
    f.properties["pers:interior_orientation"]?.field_of_view !== 360 ||
    !photo?.startsWith("https://") ||
    !link("license").startsWith("https://")
  )
    throw Error();
  return {
    ...origin,
    id: f.id,
    collection: f.collection,
    photo,
    heading: f.properties["view:azimuth"] || 0,
    author: f.providers.map((p: { name: string }) => p.name).join(", "),
    terms: link("license"),
    license: f.properties.license,
    date: f.properties.datetime.slice(0, 10),
    next: link("next"),
    prev: link("prev"),
  };
}
export function ViewerPanel({
  origin,
  rule,
  ready,
  skip,
  active,
  fallback,
}: {
  fallback?: () => void;
  origin: Scene;
  rule: Config["rule"];
  ready: () => void;
  skip?: () => void;
  active: boolean;
}) {
  const [scene, setScene] = useState(origin),
    [status, setStatus] = useState("loading"),
    [retry, setRetry] = useState(0);
  const [moving, setMoving] = useState(false),
    [warning, setWarning] = useState(false);
  const holder = useRef<HTMLDivElement>(null),
    viewer = useRef<Viewer | null>(null),
    needle = useRef<SVGSVGElement>(null);
  const request = useRef<AbortController | null>(null),
    onReady = useRef(ready);
  onReady.current = ready;
  const [fine, setFine] = useState(false);
  const pose = useRef<{ pitch: number; yaw: number; hfov: number } | null>(
    null,
  );
  const fixed = rule === "Fixed view";
  function back() {
    request.current?.abort();
    setMoving(false);
    setWarning(false);
    pose.current = null;
    if (scene.id === origin.id && status === "ready")
      viewer.current?.lookAt(0, 0, 90, 350);
    else {
      setFine(false);
      setScene(origin);
      setRetry((i) => i + 1);
    }
  }
  async function move(url: string, hd = false) {
    if (!url || moving || status !== "ready") return;
    const controller = new AbortController();
    request.current = controller;
    setMoving(true);
    setWarning(false);
    try {
      const s = await step(url, origin, controller.signal, hd);
      if (!controller.signal.aborted) {
        const v = viewer.current;
        pose.current =
          v && s.id === scene.id
            ? { pitch: v.getPitch(), yaw: v.getYaw(), hfov: v.getHfov() }
            : null;
        setFine(hd);
        setScene(s);
      }
    } catch {
      if (!controller.signal.aborted) setWarning(true);
    } finally {
      if (!controller.signal.aborted) setMoving(false);
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        active &&
        e.key.toLowerCase() === "r" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !(e.target instanceof HTMLInputElement)
      )
        back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    let alive = true;
    setStatus("loading");
    const el = holder.current!;
    const v = window.pannellum.viewer(el, {
      type: "equirectangular",
      panorama: scene.photo,
      autoLoad: true,
      showControls: false,
      ignoreGPanoXMP: true,
      compass: false,
      draggable: !fixed,
      mouseZoom: !fixed,
      keyboardZoom: !fixed,
      disableKeyboardCtrl: fixed,
      doubleClickZoom: !fixed,
      showZoomCtrl: false,
      orientationOnByDefault: false,
      hfov: 90,
      ...(pose.current || {}),
      minHfov: 22,
      maxHfov: 112,
      backgroundColor: [0.08, 0.1, 0.08],
    });
    viewer.current = v;
    const failed = () => {
      if (!alive) return;
      if (fallback && scene.id === origin.id && !fine) fallback();
      else setStatus("error");
    };
    const timeout = setTimeout(failed, 16000);
    v.on("load", () => {
      clearTimeout(timeout);
      if (alive) {
        setStatus("ready");
        onReady.current();
      }
    });
    v.on("error", () => {
      clearTimeout(timeout);
      failed();
    });
    const update = () => {
      if (needle.current)
        needle.current.style.transform =
          "rotate(" + (-scene.heading - v.getYaw()) + "deg)";
    };
    const interval = setInterval(update, 100);
    const observer = new ResizeObserver(() => v.resize());
    observer.observe(el);
    return () => {
      alive = false;
      request.current?.abort();
      clearTimeout(timeout);
      clearInterval(interval);
      observer.disconnect();
      v.destroy();
      viewer.current = null;
    };
  }, [scene, retry, fixed]);
  return (
    <div className="view">
      <div className="panorama" ref={holder} aria-label="Street panorama" />
      {status !== "ready" && (
        <div className="mask" role="status">
          {status === "error" ? (
            <>
              <h2>That view is unavailable.</h2>
              <p>
                Check your connection and WebGL support, or try another road.
              </p>
              <div className="row">
                <button onClick={back}>Retry Start</button>
                {skip && <button onClick={skip}>Change Location</button>}
              </div>
            </>
          ) : (
            <>
              <span className="eyebrow">Finding your bearings…</span>
              {skip && (
                <button className="link" onClick={skip}>
                  Try another view
                </button>
              )}
            </>
          )}
        </div>
      )}
      {status === "ready" && (
        <>
          <div className="tools">
            <button
              title="Face north"
              aria-label="Face north"
              disabled={fixed}
              onClick={() => viewer.current?.setYaw(-scene.heading, 350)}
            >
              <Navigation2 ref={needle} fill="currentColor" />
            </button>
            {!fixed && (
              <>
                <button
                  aria-label="Zoom in"
                  onClick={() =>
                    viewer.current?.setHfov(viewer.current.getHfov() - 12)
                  }
                >
                  <Plus />
                </button>
                <button
                  aria-label="Zoom out"
                  onClick={() =>
                    viewer.current?.setHfov(viewer.current.getHfov() + 12)
                  }
                >
                  <Minus />
                </button>
                <button
                  title="Return to start (R)"
                  aria-label="Return to start"
                  onClick={back}
                >
                  <RotateCcw />
                </button>
                <button
                  aria-label="High resolution"
                  aria-pressed={fine}
                  title="Load more detail (larger image)"
                  disabled={moving}
                  className={fine ? "selected" : ""}
                  onClick={() =>
                    move(
                      "https://api.panoramax.xyz/api/collections/" +
                        scene.collection +
                        "/items/" +
                        scene.id,
                      !fine,
                    )
                  }
                >
                  HD
                </button>
              </>
            )}
          </div>
          {rule === "Roam" && (
            <div className="travel row">
              <button
                disabled={!scene.prev || moving}
                aria-label="Move backward"
                onClick={() => move(scene.prev)}
              >
                <ArrowDown />
              </button>
              <button
                disabled={!scene.next || moving}
                aria-label="Move forward"
                onClick={() => move(scene.next)}
              >
                <ArrowUp />
              </button>
            </div>
          )}
          {(moving || warning) && (
            <div className="notice" role="status">
              {moving
                ? "Loading view…"
                : "This view is unavailable. Try another step."}
            </div>
          )}
        </>
      )}
      <div className="credits">
        <a
          href={"https://panoramax.xyz/#pic=" + scene.id}
          target="_blank"
          rel="noreferrer"
        >
          Panoramax
        </a>{" "}
        · © {scene.author} · {scene.date} ·{" "}
        <a target="_blank" rel="noreferrer" href={scene.terms}>
          {scene.license}
        </a>
      </div>
    </div>
  );
}
