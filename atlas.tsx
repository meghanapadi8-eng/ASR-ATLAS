import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Layers,
  LocateFixed,
  Expand,
  ArrowUpRight,
  Plus,
  Minus,
} from "lucide-react";
import { terrain, towns, positions } from "./demo";
export const colors = {
  Ongoing: "#387cf6",
  Completed: "#0aa678",
  Sanctioned: "#efa526",
  Delayed: "#ed5856",
  Proposed: "#8663d4",
  Cancelled: "#888",
  "On Hold": "#bd691c",
};
let background;
export function Atlas({ demo, data, open, full, go, t }) {
  const ref = useRef(null),
    map = useRef<any>(null),
    [layers, set] = useState(false),
    [off, toggle] = useState<string[]>([]);
  const fit = () => {
    let m = map.current;
    if (demo)
      m.fitBounds(
        [
          [-700, 0],
          [0, 1400],
        ],
        { animate: false },
      );
    else {
      let b = m.group.getBounds();
      if (b.isValid()) m.fitBounds(b, { maxZoom: 15 });
      else m.setView([18.0833, 82.6667], 10);
    }
  };
  useEffect(() => {
    let m: any = (map.current = L.map(ref.current, {
      zoomControl: false,
      attributionControl: !demo,
      scrollWheelZoom: full,
      crs: demo ? L.CRS.Simple : L.CRS.EPSG3857,
      zoomSnap: 0.1,
      minZoom: demo ? -3 : 3,
      maxZoom: demo ? 3 : 18,
    }));
    if (demo) {
      background ??= terrain();
      L.imageOverlay(background, [
        [-700, 0],
        [0, 1400],
      ]).addTo(m);
      towns.forEach((n, i) => {
        const [x, y] = positions[i];
        L.marker([-7 * y - 1, x * 14], {
          interactive: false,
          icon: L.divIcon({
            className: "town",
            html: n,
            iconSize: [100, 18],
            iconAnchor: [50, -6],
          }),
        }).addTo(m);
      });
    } else
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
    m.group = L.featureGroup().addTo(m);
    let ob = new ResizeObserver(() => {
      m.invalidateSize();
      if (demo) {
        let { x, y } = m.getSize();
        m.setView([-350, 700], Math.log2(Math.max(x / 1400, y / 700)), {
          animate: false,
        });
      }
    });
    ob.observe(ref.current);
    return () => {
      ob.disconnect();
      m.remove();
    };
  }, [demo, full]);
  useEffect(() => {
    let m = map.current;
    m.group.clearLayers();
    let used = new Set();
    for (let r of data) {
      if (off.includes(r.status || r.category || r.kind)) continue;
      if (!demo && r.geometry && r.verified) {
        L.geoJSON(r.geometry)
          .on("click", () => open(r))
          .addTo(m.group);
        continue;
      }
      if (demo ? used.has(r.slot) : !r.verified || r.lat == null) continue;
      used.add(r.slot);
      let [x, y] = positions[r.slot] || [0, 0];
      L.marker(demo ? [-y * 7, x * 14] : [r.lat, r.lng], {
        title: r.name,
        icon: L.divIcon({
          className: "pin",
          html:
            '<i style="background:' +
            (colors[r.status] || "#076957") +
            '"></i>',
          iconSize: [24, 30],
          iconAnchor: [12, 27],
        }),
      })
        .on("click", () => open(r))
        .addTo(m.group);
    }
    if (!demo) fit();
  }, [data, off, full]);
  const controls = () =>
    [...new Set<string>(data.map((r) => r.status || r.category || r.kind))].map(
      (n) => (
        <button
          key={n}
          onClick={() =>
            toggle(off.includes(n) ? off.filter((k) => k !== n) : [...off, n])
          }
          style={{ opacity: off.includes(n) ? 0.4 : 1 }}
        >
          <i style={{ background: colors[n] || "#076957" }} />
          {t(n)}
        </button>
      ),
    );
  return (
    <section className={"atlas " + (full ? "full" : "")}>
      <div className="sectionHead">
        <h2>{t("Project map")}</h2>
        {!full && (
          <button className="link" onClick={go}>
            {t("Open GIS Atlas")} <ArrowUpRight size={16} />
          </button>
        )}
      </div>
      <div className="map">
        <div ref={ref} style={{ height: "100%" }} />
        <div className="zoom">
          <button aria-label="Zoom in" onClick={() => map.current.zoomIn()}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => map.current.zoomOut()}>
            <Minus />
          </button>
          <button aria-label="Reset" onClick={fit}>
            <LocateFixed />
          </button>
        </div>
        <button className="layer" onClick={() => set(!layers)}>
          <Layers size={16} />
          {t("Layers")}
        </button>
        {layers && (
          <div className="layers">
            {controls()}
            {!data.length && "Not Available"}
          </div>
        )}
        {demo && (
          <small className="note">Illustrative map · Sample locations</small>
        )}
      </div>
      <div className="legend">{controls()}</div>
    </section>
  );
}
