"use client";

import { useEffect, useMemo, useState } from "react";
import { Hash, MapPin, PaintBucket, X } from "lucide-react";
import { OptionSelect } from "@/components/teachers/OptionSelect";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { MAP_AREAS, MAP_FILLS, REGION_COUNTRIES, REGION_GROUPS, loadCities, loadCountries, loadMap, mapReady, mapLonLat, mapUnitAt, mapUnits, type City, type MapZoom } from "@/lib/figures/map";
import { ZoomableMap } from "./ZoomableMap";
import type { FillName } from "@/lib/figures/svg";
import type { MapFigure, MapMarker, MapStyle } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A map set up the way a geography teacher thinks of it: which part of the
 * world, by countries or by a country's regions, coloured, as outlines or
 * over the relief — then places clicked on the map itself to colour them,
 * number them for "which is number 3?", or mark a city or a point.
 */

export const MAP_STARTER: MapFigure = { v: 1, kind: "map", area: "AZ", detail: "regions", style: "political", names: true };

const STYLES: MapStyle[] = ["political", "blank", "physical"];
const COLOURS = Object.keys(MAP_FILLS) as Exclude<FillName, "none">[];
type Tool = "fill" | "number" | "marker";

const input = controlCompactClasses;
const chip = (on: boolean) =>
  `inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`;

export function MapEditor({ figure, onChange }: { figure: MapFigure; onChange: (next: MapFigure) => void }) {
  const { t, lang } = useI18n();
  const nameLang = figure.lang ?? "az";
  const [loaded, setLoaded] = useState(0);
  // What failed to load (its area, detail and style): a later choice loads afresh.
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [countries, setCountries] = useState<{ id: string; name: string }[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [tool, setTool] = useState<Tool>("fill");
  const [colour, setColour] = useState<Exclude<FillName, "none">>("red");
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    loadCountries(lang).then(setCountries, () => {});
    loadCities().then(setCities, () => {});
  }, [lang]);

  const ready = mapReady(figure);
  useEffect(() => {
    if (mapReady(figure)) return;
    let live = true;
    const key = `${figure.area}|${figure.detail}|${figure.style}`;
    loadMap(figure).then(
      () => live && setLoaded((n) => n + 1),
      () => live && setFailedFor(key),
    );
    return () => {
      live = false;
    };
  }, [figure]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  const units = useMemo(() => (ready ? mapUnits(figure, nameLang) : []), [figure.area, figure.detail, nameLang, ready, loaded]);
  const nameOf = (id: string) => units.find((u) => u.id === id)?.name ?? id;

  const set = (patch: Partial<MapFigure>) => onChange({ ...figure, ...patch });
  const hasRegions = REGION_COUNTRIES.includes(figure.area);
  const fills = figure.fills ?? [];
  const numbered = figure.numbered ?? [];
  const markers = figure.markers ?? [];

  /** A click on the map (at a point of the view on screen, however close it is). */
  const click = (x: number, y: number, zoom: MapZoom) => {
    if (tool === "marker") {
      const ll = mapLonLat(figure, x, y, zoom);
      if (ll) set({ markers: [...markers, { lon: ll[0], lat: ll[1], label: String.fromCharCode(65 + (markers.length % 26)), kind: "point" }] });
      return;
    }
    const id = mapUnitAt(figure, x, y, zoom);
    if (!id) return;
    if (tool === "fill") {
      const had = fills.find((f) => f.id === id);
      // Clicking a place again in the same colour clears it; another colour recolours it.
      set({ fills: had?.fill === colour ? fills.filter((f) => f.id !== id) : [...fills.filter((f) => f.id !== id), { id, fill: colour }] });
    } else {
      const had = numbered.find((n) => n.id === id);
      if (had) set({ numbered: numbered.filter((n) => n.id !== id) });
      else set({ numbered: [...numbered, { id, n: Math.max(0, ...numbered.map((n) => n.n)) + 1 }] });
    }
  };

  const areaOptions = useMemo(
    () => [
      // Azerbaijan first: most maps our teachers make are of it.
      ...countries.filter((c) => c.id === "AZ").map((c) => ({ slug: c.id, label: c.name, group: "areas" })),
      ...Object.entries(MAP_AREAS).map(([slug, a]) => ({ slug, label: a.n[lang], group: "areas" })),
      ...countries.filter((c) => c.id !== "AZ").map((c) => ({ slug: c.id, label: c.name, group: "countries" })),
    ],
    [countries, lang],
  );
  // The cities to pick from: the country's own, or all of them for the world or a part of it.
  const areaCities = useMemo(
    () => cities.filter((c) => figure.area === "world" || MAP_AREAS[figure.area] || c.c === figure.area).sort((a, b) => a.n[lang].localeCompare(b.n[lang], lang)),
    [cities, figure.area, lang],
  );
  const cityOptions = useMemo(() => areaCities.map((c, i) => ({ slug: String(i), label: `${c.n[lang]}${c.cap ? " ★" : ""}` })), [areaCities, lang]);
  const setMarker = (i: number, m: Partial<MapMarker>) => set({ markers: markers.map((x, k) => (k === i ? { ...x, ...m } : x)) });

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <OptionSelect
          options={areaOptions}
          groups={[
            { slug: "areas", label: t("fig_map_areas") },
            { slug: "countries", label: t("fig_map_countries") },
          ]}
          value={figure.area}
          // A new area starts clean: places coloured or numbered elsewhere mean nothing here.
          onChange={(area) =>
            area &&
            onChange({ ...figure, area, detail: (figure.detail === "economic" ? REGION_GROUPS[area] : REGION_COUNTRIES.includes(area)) ? figure.detail : undefined, fills: undefined, numbered: undefined, view: undefined })
          }
          anyLabel={t("fig_map_area")}
          allowAny={false}
          label={t("fig_map_area")}
          searchPlaceholder={t("fig_map_search")}
          emptyText={t("fig_map_none_found")}
          className="w-56"
        />
        {hasRegions && (
          <span className="inline-flex gap-1">
            {(["countries", "regions", ...(REGION_GROUPS[figure.area] ? (["economic"] as const) : [])] as const).map((d) => (
              <button key={d} type="button" onClick={() => set({ detail: d === "countries" ? undefined : d, fills: undefined, numbered: undefined })} className={chip((figure.detail ?? "countries") === d)}>
                {t(`fig_map_by_${d}` as MessageKey)}
              </button>
            ))}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span className="inline-flex gap-1">
          {STYLES.map((s) => (
            <button key={s} type="button" onClick={() => set({ style: s === "political" ? undefined : s })} className={chip((figure.style ?? "political") === s)}>
              {t(`fig_map_${s}` as MessageKey)}
            </button>
          ))}
        </span>
        {(["names", "borders", "rivers", "lakes"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1.5 text-sm text-slate-600">
            {k === "borders" ? (
              // On unless turned off: saved maps keep their borders.
              <input type="checkbox" checked={figure.borders !== false} onChange={(e) => set({ borders: e.target.checked ? undefined : false })} />
            ) : (
              <input type="checkbox" checked={!!figure[k]} onChange={(e) => set({ [k]: e.target.checked || undefined })} />
            )}
            {t(`fig_map_${k}` as MessageKey)}
          </label>
        ))}
        {/* Every capital on the map; with their names unless asked "which capital is marked?". */}
        <span className="inline-flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={!!figure.capitals} onChange={(e) => set({ capitals: e.target.checked ? "names" : undefined })} />
            {t("fig_map_capitals")}
          </label>
          {figure.capitals && (
            <label className="flex items-center gap-1.5 text-sm text-slate-600">
              <input type="checkbox" checked={figure.capitals === "names"} onChange={(e) => set({ capitals: e.target.checked ? "names" : "dots" })} />
              {t("fig_map_capitals_names")}
            </label>
          )}
        </span>
        <label className="flex items-center gap-1">
          {t("fig_map_lang")}
          <select value={nameLang} onChange={(e) => set({ lang: e.target.value === "az" ? undefined : (e.target.value as "ru" | "en") })} className={input}>
            <option value="az">Azərbaycanca</option>
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setTool("fill")} className={chip(tool === "fill")}>
          <PaintBucket size={12} /> {t("fig_map_tool_fill")}
        </button>
        <button type="button" onClick={() => setTool("number")} className={chip(tool === "number")}>
          <Hash size={12} /> {t("fig_map_tool_number")}
        </button>
        <button type="button" onClick={() => setTool("marker")} className={chip(tool === "marker")}>
          <MapPin size={12} /> {t("fig_map_tool_marker")}
        </button>
        {tool === "fill" && (
          <span className="ml-1 inline-flex items-center gap-1" role="radiogroup" aria-label={t("fig_fill")}>
            {COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={colour === c}
                onClick={() => setColour(c)}
                className={`h-5 w-5 rounded-full border ${colour === c ? "border-brand-600 ring-2 ring-brand-200" : "border-slate-300"}`}
                style={{ background: MAP_FILLS[c] }}
              />
            ))}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">{t(`fig_map_hint_${tool}` as MessageKey)}</p>

      <div className="max-w-[480px]">
        {ready ? (
          <ZoomableMap
            figure={figure}
            version={loaded}
            data-figure-editor="map"
            onViewChange={(view) => set({ view })}
            onTap={click}
            onHover={(p) => {
              const id = p && tool !== "marker" ? mapUnitAt(figure, p.x, p.y, p.zoom) : null;
              setHover(id ? nameOf(id) : null);
            }}
          />
        ) : (
          <div className="flex aspect-[2/1] items-center justify-center rounded border border-slate-200 bg-white text-xs text-slate-400">
            {failedFor === `${figure.area}|${figure.detail}|${figure.style}` ? t("fig_map_failed") : t("fig_map_loading")}
          </div>
        )}
        <div className="mt-1 h-4 text-xs text-slate-600">{hover}</div>
      </div>

      {tool === "marker" && cityOptions.length > 0 && (
        <OptionSelect
          options={cityOptions}
          value=""
          onChange={(slug) => {
            const city = slug ? areaCities[Number(slug)] : undefined;
            if (city) set({ markers: [...markers, { lon: city.x, lat: city.y, label: city.n[nameLang], kind: city.cap ? "capital" : "city" }] });
          }}
          anyLabel={t("fig_map_add_city")}
          label={t("fig_map_add_city")}
          searchPlaceholder={t("fig_map_search")}
          emptyText={t("fig_map_none_found")}
          className="w-64"
        />
      )}

      {numbered.length > 0 && (
        <List title={t("fig_map_numbered")}>
          {[...numbered]
            .sort((a, b) => a.n - b.n)
            .map((n) => (
              <Row key={n.id} onRemove={() => set({ numbered: numbered.filter((x) => x.id !== n.id) })} removeLabel={t("fig_remove")}>
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-700 text-[11px] font-bold">{n.n}</span>
                {nameOf(n.id)}
              </Row>
            ))}
        </List>
      )}
      {fills.length > 0 && (
        <List title={t("fig_map_coloured")}>
          {fills.map((f) => (
            <Row key={f.id} onRemove={() => set({ fills: fills.filter((x) => x.id !== f.id) })} removeLabel={t("fig_remove")}>
              <span className="h-4 w-4 rounded-full border border-slate-300" style={{ background: f.fill === "none" ? "#fff" : MAP_FILLS[f.fill] }} />
              {nameOf(f.id)}
            </Row>
          ))}
        </List>
      )}
      {markers.length > 0 && (
        <List title={t("fig_map_markers")}>
          {markers.map((m, i) => (
            <Row key={i} onRemove={() => set({ markers: markers.filter((_, k) => k !== i) })} removeLabel={t("fig_remove")}>
              <input value={m.label ?? ""} onChange={(e) => setMarker(i, { label: e.target.value })} className={`${input} w-40`} aria-label={t("fig_map_markers")} />
              <select value={m.kind ?? "city"} onChange={(e) => setMarker(i, { kind: e.target.value as MapMarker["kind"] })} className={input}>
                {(["capital", "city", "point"] as const).map((k) => (
                  <option key={k} value={k}>
                    {t(`fig_map_marker_${k}` as MessageKey)}
                  </option>
                ))}
              </select>
            </Row>
          ))}
        </List>
      )}
    </div>
  );
}

function List({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold text-slate-500">{title}</div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ children, onRemove, removeLabel }: { children: React.ReactNode; onRemove: () => void; removeLabel: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-slate-700">
      {children}
      <button type="button" aria-label={removeLabel} onClick={onRemove} className="text-slate-400 hover:text-red-600">
        <X size={14} />
      </button>
    </div>
  );
}
