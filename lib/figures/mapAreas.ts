import { geoArea, geoBounds, geoCentroid, geoDistance } from "d3-geo";
import type { Geometry, Polygon, Position } from "geojson";

/**
 * What a map can show, shared by the renderer (map.ts) and the script that
 * prepares its data (scripts/build-maps.mts), so the data covers what is drawn.
 */

export type Names = { az: string; ru: string; en: string };
export type Box = [number, number, number, number];

/** Named parts of the world. A continent takes its countries by Natural Earth's continent; the rest list theirs. */
export const MAP_AREAS: Record<string, { n: Names; bbox?: Box; continent?: string; members?: string[] }> = {
  world: { n: { az: "Dünya", ru: "Мир", en: "World" } },
  europe: { n: { az: "Avropa", ru: "Европа", en: "Europe" }, continent: "Europe", bbox: [-24, 34, 45, 71] },
  asia: { n: { az: "Asiya", ru: "Азия", en: "Asia" }, continent: "Asia", members: ["RU"], bbox: [26, -10, 150, 77] },
  africa: { n: { az: "Afrika", ru: "Африка", en: "Africa" }, continent: "Africa", bbox: [-18, -35, 52, 37.5] },
  north_america: { n: { az: "Şimali Amerika", ru: "Северная Америка", en: "North America" }, continent: "North America", bbox: [-168, 7, -52, 72] },
  south_america: { n: { az: "Cənubi Amerika", ru: "Южная Америка", en: "South America" }, continent: "South America", bbox: [-82, -55.5, -34, 13] },
  oceania: { n: { az: "Avstraliya və Okeaniya", ru: "Австралия и Океания", en: "Australia and Oceania" }, continent: "Oceania", bbox: [112, -47, 179, -1] },
  caucasus: { n: { az: "Cənubi Qafqaz", ru: "Южный Кавказ", en: "South Caucasus" }, members: ["AZ", "GE", "AM"], bbox: [39.8, 38.3, 50.6, 43.8] },
  central_asia: { n: { az: "Orta Asiya", ru: "Средняя Азия", en: "Central Asia" }, members: ["KZ", "UZ", "TM", "KG", "TJ"], bbox: [46, 35, 87.5, 55.5] },
  middle_east: {
    n: { az: "Yaxın Şərq", ru: "Ближний Восток", en: "Middle East" },
    members: ["TR", "SY", "IQ", "IR", "SA", "YE", "OM", "AE", "QA", "BH", "KW", "JO", "IL", "PS", "LB", "CY", "EG"],
    bbox: [25, 12, 63, 42.5],
  },
};

/** Countries that can be drawn by their regions. */
export const REGION_COUNTRIES = ["AZ", "TR", "GE", "AM", "IR", "RU", "KZ", "UA", "UZ", "TM", "US", "CN", "DE", "FR", "IT", "ES", "JP", "IN", "BR", "CA", "AU", "EG", "PK"];

/**
 * Groups of a country's regions a map can show instead, each dissolved from
 * its regions: Azerbaijan's 14 economic regions (2021).
 */
export const REGION_GROUPS: Record<string, { id: string; n: Names; members: string[] }[]> = {
  AZ: [
    { id: "AZ-E-baki", n: { az: "Bakı iqtisadi rayonu", ru: "Бакинский экономический район", en: "Baku Economic Region" }, members: ["AZ-BA"] },
    { id: "AZ-E-naxcivan", n: { az: "Naxçıvan iqtisadi rayonu", ru: "Нахчыванский экономический район", en: "Nakhchivan Economic Region" }, members: ["AZ-NX", "AZ-BAB", "AZ-CUL", "AZ-KAN", "AZ-ORD", "AZ-SAD", "AZ-SAH", "AZ-SAR"] },
    { id: "AZ-E-abseron-xizi", n: { az: "Abşeron-Xızı iqtisadi rayonu", ru: "Абшерон-Хызинский экономический район", en: "Absheron-Khizi Economic Region" }, members: ["AZ-SM", "AZ-ABS", "AZ-XIZ"] },
    { id: "AZ-E-dagliq-sirvan", n: { az: "Dağlıq Şirvan iqtisadi rayonu", ru: "Нагорно-Ширванский экономический район", en: "Mountainous Shirvan Economic Region" }, members: ["AZ-SMI", "AZ-AGU", "AZ-ISM", "AZ-QOB"] },
    { id: "AZ-E-gence-daskesen", n: { az: "Gəncə-Daşkəsən iqtisadi rayonu", ru: "Гянджа-Дашкесанский экономический район", en: "Ganja-Dashkasan Economic Region" }, members: ["AZ-GA", "AZ-NA", "AZ-DAS", "AZ-GOR", "AZ-GYG", "AZ-SMX"] },
    { id: "AZ-E-qarabag", n: { az: "Qarabağ iqtisadi rayonu", ru: "Карабахский экономический район", en: "Karabakh Economic Region" }, members: ["AZ-XA", "AZ-AGC", "AZ-AGM", "AZ-BAR", "AZ-FUZ", "AZ-XCI", "AZ-XVD", "AZ-SUS", "AZ:shusha", "AZ-TAR"] },
    { id: "AZ-E-qazax-tovuz", n: { az: "Qazax-Tovuz iqtisadi rayonu", ru: "Газах-Товузский экономический район", en: "Gazakh-Tovuz Economic Region" }, members: ["AZ-AGA", "AZ-GAD", "AZ-QAZ", "AZ-SKR", "AZ-TOV"] },
    { id: "AZ-E-quba-xacmaz", n: { az: "Quba-Xaçmaz iqtisadi rayonu", ru: "Губа-Хачмазский экономический район", en: "Guba-Khachmaz Economic Region" }, members: ["AZ-XAC", "AZ-QBA", "AZ-QUS", "AZ-SIY", "AZ-SBN"] },
    { id: "AZ-E-lenkeran-astara", n: { az: "Lənkəran-Astara iqtisadi rayonu", ru: "Ленкорань-Астаринский экономический район", en: "Lankaran-Astara Economic Region" }, members: ["AZ-LA", "AZ-AST", "AZ-CAL", "AZ-LER", "AZ-LAN", "AZ-MAS", "AZ-YAR"] },
    { id: "AZ-E-merkezi-aran", n: { az: "Mərkəzi Aran iqtisadi rayonu", ru: "Центрально-Аранский экономический район", en: "Central Aran Economic Region" }, members: ["AZ-MI", "AZ-YE", "AZ-AGS", "AZ-GOY", "AZ-KUR", "AZ-UCA", "AZ-YEV", "AZ-ZAR"] },
    { id: "AZ-E-mil-mugan", n: { az: "Mil-Muğan iqtisadi rayonu", ru: "Миль-Муганский экономический район", en: "Mil-Mughan Economic Region" }, members: ["AZ-BEY", "AZ-IMI", "AZ-SAT", "AZ-SAB"] },
    { id: "AZ-E-seki-zaqatala", n: { az: "Şəki-Zaqatala iqtisadi rayonu", ru: "Шеки-Закатальский экономический район", en: "Shaki-Zagatala Economic Region" }, members: ["AZ-BAL", "AZ-QAB", "AZ-QAX", "AZ-OGU", "AZ-SA", "AZ-SAK", "AZ-ZAQ"] },
    { id: "AZ-E-serqi-zengezur", n: { az: "Şərqi Zəngəzur iqtisadi rayonu", ru: "Восточно-Зангезурский экономический район", en: "East Zangezur Economic Region" }, members: ["AZ-CAB", "AZ-KAL", "AZ-QBI", "AZ-LAC", "AZ-ZAN"] },
    { id: "AZ-E-sirvan-salyan", n: { az: "Şirvan-Salyan iqtisadi rayonu", ru: "Ширван-Сальянский экономический район", en: "Shirvan-Salyan Economic Region" }, members: ["AZ-SR", "AZ-BIL", "AZ-HAC", "AZ-NEF", "AZ-SAL"] },
  ],
};

/** The data file of a country's regions, or of a group of them. */
export const regionFile = (country: string, detail: string | undefined): string | null =>
  detail === "regions" && REGION_COUNTRIES.includes(country) ? `regions/${country}.json` : detail === "economic" && REGION_GROUPS[country] ? `regions/${country}-economic.json` : null;

/** Where a country map looks when its whole territory would be too wide to read (the contiguous United States). */
export const COUNTRY_VIEW: Record<string, Box> = { US: [-125, 24, -66.5, 49.5] };

export const polygonsOf = (g: Geometry): Polygon[] =>
  g.type === "Polygon" ? [g] : g.type === "MultiPolygon" ? g.coordinates.map((c) => ({ type: "Polygon", coordinates: c })) : [];

/**
 * A country's main territory: its largest piece, the pieces near it and any
 * other large one — so France is drawn without Guiana, Spain without the
 * Canaries, Indonesia whole.
 */
export function mainland(g: Geometry): Geometry {
  const parts = polygonsOf(g);
  if (parts.length < 2) return g;
  const areas = parts.map((p) => geoArea(p));
  const big = areas.indexOf(Math.max(...areas));
  const centre = geoCentroid(parts[big]);
  const reach = 2.5 * Math.sqrt(areas[big] / Math.PI) + 0.05;
  const kept = parts.filter((p, i) => i === big || areas[i] >= 0.2 * areas[big] || geoDistance(geoCentroid(p), centre) < reach);
  return { type: "MultiPolygon", coordinates: kept.map((p) => p.coordinates) };
}

/** Points along a box's edges, for fitting a projection to it. */
export function boxPoints([w, s, e, n]: Box): Geometry {
  const pts: Position[] = [];
  const span = (e - w + 360) % 360 || 360;
  for (let i = 0; i <= 10; i++) {
    const lon = w + (span * i) / 10;
    pts.push([lon, s], [lon, n], [lon, (s + n) / 2]);
  }
  return { type: "MultiPoint", coordinates: pts };
}

/** The box a map of this geometry is fitted to: west, south, east, north (east past 180 when it crosses the date line). */
export function boundsOf(g: Geometry): Box {
  const [[w, s], [e, n]] = geoBounds(g);
  return [w, s, e < w ? e + 360 : e, n];
}
