import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PRI_COLOR, SosRequest } from "../lib/sos";

const INDIA: L.LatLngTuple = [22.5, 79];
const addTiles = (m: L.Map) =>
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  }).addTo(m);

export interface Pin { lat: number; lng: number }

/** Small map where the user taps/clicks to drop a pin on their location. */
export function PickerMap({ pin, onPick, fly }: { pin: Pin | null; onPick: (p: Pin) => void; fly: number }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  const cb = useRef(onPick);
  cb.current = onPick;

  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: true }).setView(INDIA, 4);
    addTiles(m);
    m.on("click", (e: L.LeafletMouseEvent) => cb.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    return () => { m.remove(); map.current = null; marker.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current; if (!m) return;
    if (!pin) { marker.current?.remove(); marker.current = null; return; }
    if (marker.current) marker.current.setLatLng([pin.lat, pin.lng]);
    else marker.current = L.circleMarker([pin.lat, pin.lng], { radius: 9, color: "#fff", weight: 2, fillColor: "#ef4444", fillOpacity: 1 }).addTo(m);
  }, [pin]);

  useEffect(() => {
    if (fly > 0 && pin && map.current) map.current.setView([pin.lat, pin.lng], 16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fly]);

  return <div ref={box} className="h-64 w-full overflow-hidden rounded-lg border border-[#1f2c44]" />;
}

/** Admin map: one marker per request that has a location. */
export function AdminMap({ requests, selectedId, onSelect }: { requests: SosRequest[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const cb = useRef(onSelect);
  cb.current = onSelect;

  useEffect(() => {
    const m = L.map(box.current!).setView(INDIA, 5);
    addTiles(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; layer.current = null; fitted.current = false; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current; if (!m || !g) return;
    g.clearLayers();
    const pts: L.LatLngTuple[] = [];
    requests.forEach(r => {
      if (r.lat == null || r.lng == null) return;
      const done = r.status === "Resolved", sel = r.id === selectedId;
      pts.push([r.lat, r.lng]);
      L.circleMarker([r.lat, r.lng], {
        radius: sel ? 11 : r.priority === "CRITICAL" ? 9 : 7,
        color: sel ? "#ffffff" : "#0b1424", weight: sel ? 3 : 1.5,
        fillColor: done ? "#64748b" : PRI_COLOR[r.priority], fillOpacity: done ? 0.6 : 1,
      }).bindTooltip(`${r.ref} · ${r.type}`).on("click", () => cb.current(r.id)).addTo(g);
    });
    if (!fitted.current && pts.length) { fitted.current = true; m.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 14 }); }
  }, [requests, selectedId]);

  useEffect(() => {
    const r = requests.find(x => x.id === selectedId);
    if (r && r.lat != null && r.lng != null && map.current) map.current.panTo([r.lat, r.lng]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  return <div ref={box} className="h-[26rem] w-full" />;
}
