import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Undo2 } from "lucide-react";
import type { Point } from "./engine";
function arc(a: Point, b: Point): L.LatLngTuple[] {
  const rad = Math.PI / 180;
  const v = (p: Point) => [
    Math.cos(p.lat * rad) * Math.cos(p.lng * rad),
    Math.cos(p.lat * rad) * Math.sin(p.lng * rad),
    Math.sin(p.lat * rad),
  ];
  const start = v(a),
    end = v(b);
  let last = a.lng;
  return Array.from({ length: 81 }, (_, i) => {
    const [x, y, z] = start.map((n, j) => n + ((end[j] - n) * i) / 80);
    let lng = Math.atan2(y, x) / rad;
    while (lng - last > 180) lng -= 360;
    while (lng - last < -180) lng += 360;
    last = lng;
    return [Math.atan2(z, Math.hypot(x, y)) / rad, lng];
  });
}
export function GuessMap({
  pin,
  target,
  choose,
  radius,
}: {
  pin?: Point;
  target?: Point;
  choose?: (p?: Point) => void;
  radius?: number;
}) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    cb = useRef(choose);
  const [offline, setOffline] = useState(false);
  cb.current = choose;
  useEffect(() => {
    const node = container.current!;
    const m = L.map(node, {
      worldCopyJump: true,
      minZoom: 0,
      maxZoom: 18,
      zoomSnap: 1,
      maxBounds: [
        [-85.05, -540],
        [85.05, 540],
      ],
      attributionControl: true,
    }).setView(
      [22, 0],
      Math.max(1, Math.ceil(Math.log2(node.clientWidth / 285))),
    );
    map.current = m;
    m.attributionControl.setPrefix(false);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
      },
    );
    tiles
      .on("tileerror", () => setOffline(true))
      .on("tileload", () => setOffline(false))
      .addTo(m);
    m.on("click", (e) => {
      const p = e.latlng.wrap();
      if (Math.abs(p.lat) <= 85.1) cb.current?.({ lat: p.lat, lng: p.lng });
    });
    const resize = new ResizeObserver(() => {
      if (node.clientWidth) m.invalidateSize();
    });
    resize.observe(node);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current!,
      layers = L.layerGroup().addTo(m);
    const marker = (p: L.LatLngTuple, label: string, answer = false) =>
      L.marker(p, {
        title: label,
        keyboard: false,
        icon: L.divIcon({
          className: answer ? "flag answer" : "flag",
          html: answer ? "★" : "●",
          iconSize: [27, 27],
        }),
      }).addTo(layers);
    const path = pin && target ? arc(pin, target) : null;
    if (pin) {
      const pt: L.LatLngTuple = [
        pin.lat,
        pin.lng + 360 * Math.round((m.getCenter().lng - pin.lng) / 360),
      ];
      if (path) pt[1] = pin.lng;
      marker(pt, "Your guess");
      if (radius)
        L.circle(pt, {
          radius: radius * 1000,
          color: "#294e33",
          weight: 2,
          fillOpacity: 0.14,
        }).addTo(layers);
    }
    if (target) {
      const end = path?.at(-1) || ([target.lat, target.lng] as L.LatLngTuple);
      if (path)
        L.polyline(path, {
          color: "#374630",
          weight: 3,
          dashArray: "6 7",
        }).addTo(layers);
      marker(end, "Starting location", true);
      const fit = () =>
        m.fitBounds(path || [end], {
          padding: [48, 48],
          maxZoom: 14,
          animate: false,
        });
      fit();
      const observer = new ResizeObserver(() => {
        m.invalidateSize();
        fit();
      });
      observer.observe(container.current!);
      return () => {
        observer.disconnect();
        layers.remove();
      };
    }
    return () => {
      layers.remove();
    };
  }, [pin, target, radius]);
  return (
    <div className="mapOuter">
      <div
        ref={container}
        className="map"
        aria-label="World map. Use arrow keys to pan."
      />
      {offline && (
        <span className="tileWarn">
          Some map tiles are unavailable. Check your connection.
        </span>
      )}
      {!!choose && (
        <>
          <Crosshair className="reticle" size={18} />
          <div className="pinButtons">
            <button
              onClick={() => {
                const p = map.current!.getCenter().wrap();
                choose({ lat: p.lat, lng: p.lng });
              }}
            >
              <Crosshair /> Pin Center
            </button>
            {pin && (
              <button aria-label="Clear pin" onClick={() => choose()}>
                <Undo2 />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
