"use client";

import { useEffect, useMemo, useState } from "react";
import { Droplet, Hash, MapPin, PaintBucket, Waves, X } from "lucide-react";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { tile } from "./kit/controls";
import { MapStyleIcon } from "./kit/icons";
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
  const [tab, setTab] = useState<EditorTab>("data");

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
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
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
          <div className="flex aspect-[2/1] items-center justify-center rounded-lg border border-line bg-white text-xs text-ink-muted">
            {failedFor === `${figure.area}|${figure.detail}|${figure.style}` ? t("fig_map_failed") : t("fig_map_loading")}
          </div>
        )}
        <div className="mt-1 h-4 text-xs text-ink-secondary">{hover}</div>
      </div>

      {/* What a tap on the map does: colour a place, number it, or put a mark. */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          ["fill", <PaintBucket key="f" size={20} aria-hidden />],
          ["number", <Hash key="n" size={20} aria-hidden />],
          ["marker", <MapPin key="m" size={20} aria-hidden />],
        ] as const).map(([k, icon]) => (
          <button key={k} type="button" onClick={() => {
              setTool(k);
              // Numbers and markers are listed under Məlumat, right below: open it, so what was placed is in sight.
              if (k !== "fill") setTab("data");
            }} aria-pressed={tool === k} className={`${tile(tool === k)} h-16 min-w-16 gap-1 px-2 py-1.5 md:h-14 md:min-w-14`}>
            {icon}
            <span className="whitespace-nowrap text-[10.5px] leading-none">{t(`fig_map_tool_${k}` as MessageKey)}</span>
          </button>
        ))}
        {tool === "fill" && (
          <span className="ml-1 inline-flex flex-wrap items-center gap-1" role="radiogroup" aria-label={t("fig_fill")}>
            {COLOURS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={colour === c} aria-label={t(`fig_col_${c}`)} title={t(`fig_col_${c}`)} onClick={() => setColour(c)} className={`${tile(colour === c)} h-11 w-11 md:h-9 md:w-9`}>
                <span className="block h-6 w-6 rounded-full border border-slate-300" style={{ background: MAP_FILLS[c] }} />
              </button>
            ))}
          </span>
        )}
      </div>
      <p className="text-xs text-ink-muted">{t(`fig_map_hint_${tool}` as MessageKey)}</p>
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

      <IconTabs value={tab} onChange={setTab} />

      {tab === "data" && (
        <div className="space-y-3">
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
              <IconSegment
                label={t("fig_map_area")}
                value={figure.detail ?? "countries"}
                onChange={(d) => set({ detail: d === "countries" ? undefined : d, fills: undefined, numbered: undefined })}
                options={(["countries", "regions", ...(REGION_GROUPS[figure.area] ? (["economic"] as const) : [])] as const).map((d) => ({ id: d, label: t(`fig_map_by_${d}` as MessageKey), icon: <span className="px-1 text-xs font-medium">{t(`fig_map_by_${d}` as MessageKey)}</span> }))}
              />
            )}
          </div>

          {numbered.length > 0 && (
            <List title={t("fig_map_numbered")}>
              {[...numbered]
                .sort((a, b) => a.n - b.n)
                .map((n) => (
                  <Row key={n.id} onRemove={() => set({ numbered: numbered.filter((x) => x.id !== n.id) })} removeLabel={t("fig_remove")}>
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 text-[11px] font-bold">{n.n}</span>
                    {nameOf(n.id)}
                  </Row>
                ))}
            </List>
          )}
          {fills.length > 0 && (
            <List title={t("fig_map_coloured")}>
              {fills.map((f) => (
                <Row key={f.id} onRemove={() => set({ fills: fills.filter((x) => x.id !== f.id) })} removeLabel={t("fig_remove")}>
                  <span className="h-5 w-5 rounded-full border border-slate-300" style={{ background: f.fill === "none" ? "#fff" : MAP_FILLS[f.fill] }} />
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
                  <IconSegment
                    label={t("fig_map_markers")}
                    value={m.kind ?? "city"}
                    onChange={(kind) => setMarker(i, { kind })}
                    options={(["capital", "city", "point"] as const).map((k) => ({ id: k, label: t(`fig_map_marker_${k}` as MessageKey), icon: <span className="text-base">{{ capital: "★", city: "◉", point: "•" }[k]}</span> }))}
                  />
                </Row>
              ))}
            </List>
          )}
        </div>
      )}

      {tab === "look" && (
        <div className="space-y-3">
          <KindTiles
            label={t("fig_kind")}
            value={figure.style ?? "political"}
            onChange={(st) => set({ style: st === "political" ? undefined : st })}
            items={STYLES.map((st) => ({ id: st, label: t(`fig_map_${st}` as MessageKey), icon: MapStyleIcon[st]() }))}
          />
          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            {t("fig_map_lang")}
            <select value={nameLang} onChange={(e) => set({ lang: e.target.value === "az" ? undefined : (e.target.value as "ru" | "en") })} className={`${input} min-h-9`}>
              <option value="az">Azərbaycanca</option>
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      )}

      {tab === "show" && (
        <div className="flex flex-wrap gap-1.5">
          <IconToggle on={!!figure.names} onChange={(on) => set({ names: on || undefined })} symbol="Aa" label={t("fig_map_names")} />
          {/* On unless turned off: saved maps keep their borders. */}
          <IconToggle on={figure.borders !== false} onChange={(on) => set({ borders: on ? undefined : false })} symbol="┼" label={t("fig_map_borders")} />
          <IconToggle on={!!figure.rivers} onChange={(on) => set({ rivers: on || undefined })} symbol={<Waves size={18} />} label={t("fig_map_rivers")} />
          <IconToggle on={!!figure.lakes} onChange={(on) => set({ lakes: on || undefined })} symbol={<Droplet size={18} />} label={t("fig_map_lakes")} />
          {/* Every capital on the map; with their names unless asked "which capital is marked?". */}
          <IconToggle on={!!figure.capitals} onChange={(on) => set({ capitals: on ? "names" : undefined })} symbol="★" label={t("fig_map_capitals")} />
          {figure.capitals && <IconToggle on={figure.capitals === "names"} onChange={(on) => set({ capitals: on ? "names" : "dots" })} symbol="★Aa" label={t("fig_map_capitals_names")} />}
        </div>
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
    <div className="flex flex-wrap items-center gap-2 text-sm text-ink">
      {children}
      <button type="button" aria-label={removeLabel} onClick={onRemove} className="grid h-11 w-9 place-items-center text-ink-muted hover:text-danger md:h-8">
        <X size={14} />
      </button>
    </div>
  );
}
