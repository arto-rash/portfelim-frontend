/**
 * The 118 elements, for the periodic table figure (and later the chemistry
 * checks). Masses are IUPAC standard atomic weights; for elements with no
 * stable isotope, the mass number of the longest-lived one (shown in
 * brackets). Group and period follow from Z; lanthanides and actinides are
 * in group 3 and drawn in their own rows.
 */

export type Category = "alkali" | "alkaline" | "transition" | "post" | "metalloid" | "nonmetal" | "halogen" | "noble" | "lanthanide" | "actinide" | "unknown";
export type Element = { z: number; symbol: string; mass: number; stable: boolean; group: number; period: number; category: Category; names: { az: string; ru: string; en: string } };

// z symbol mass en ru az — a mass in brackets has no stable isotope.
const DATA = `1 H 1.008 Hydrogen Водород Hidrogen
2 He 4.003 Helium Гелий Helium
3 Li 6.94 Lithium Литий Litium
4 Be 9.012 Beryllium Бериллий Berillium
5 B 10.81 Boron Бор Bor
6 C 12.011 Carbon Углерод Karbon
7 N 14.007 Nitrogen Азот Azot
8 O 15.999 Oxygen Кислород Oksigen
9 F 18.998 Fluorine Фтор Flüor
10 Ne 20.180 Neon Неон Neon
11 Na 22.990 Sodium Натрий Natrium
12 Mg 24.305 Magnesium Магний Maqnezium
13 Al 26.982 Aluminium Алюминий Alüminium
14 Si 28.085 Silicon Кремний Silisium
15 P 30.974 Phosphorus Фосфор Fosfor
16 S 32.06 Sulfur Сера Kükürd
17 Cl 35.45 Chlorine Хлор Xlor
18 Ar 39.95 Argon Аргон Arqon
19 K 39.098 Potassium Калий Kalium
20 Ca 40.078 Calcium Кальций Kalsium
21 Sc 44.956 Scandium Скандий Skandium
22 Ti 47.867 Titanium Титан Titan
23 V 50.942 Vanadium Ванадий Vanadium
24 Cr 51.996 Chromium Хром Xrom
25 Mn 54.938 Manganese Марганец Manqan
26 Fe 55.845 Iron Железо Dəmir
27 Co 58.933 Cobalt Кобальт Kobalt
28 Ni 58.693 Nickel Никель Nikel
29 Cu 63.546 Copper Медь Mis
30 Zn 65.38 Zinc Цинк Sink
31 Ga 69.723 Gallium Галлий Qallium
32 Ge 72.630 Germanium Германий Germanium
33 As 74.922 Arsenic Мышьяк Arsen
34 Se 78.971 Selenium Селен Selen
35 Br 79.904 Bromine Бром Brom
36 Kr 83.798 Krypton Криптон Kripton
37 Rb 85.468 Rubidium Рубидий Rubidium
38 Sr 87.62 Strontium Стронций Stronsium
39 Y 88.906 Yttrium Иттрий İttrium
40 Zr 91.224 Zirconium Цирконий Sirkonium
41 Nb 92.906 Niobium Ниобий Niobium
42 Mo 95.95 Molybdenum Молибден Molibden
43 Tc [98] Technetium Технеций Texnesium
44 Ru 101.07 Ruthenium Рутений Rutenium
45 Rh 102.906 Rhodium Родий Rodium
46 Pd 106.42 Palladium Палладий Palladium
47 Ag 107.868 Silver Серебро Gümüş
48 Cd 112.414 Cadmium Кадмий Kadmium
49 In 114.818 Indium Индий İndium
50 Sn 118.710 Tin Олово Qalay
51 Sb 121.760 Antimony Сурьма Sürmə
52 Te 127.60 Tellurium Теллур Tellur
53 I 126.904 Iodine Иод Yod
54 Xe 131.293 Xenon Ксенон Ksenon
55 Cs 132.905 Caesium Цезий Sezium
56 Ba 137.327 Barium Барий Barium
57 La 138.905 Lanthanum Лантан Lantan
58 Ce 140.116 Cerium Церий Serium
59 Pr 140.908 Praseodymium Празеодим Prazeodim
60 Nd 144.242 Neodymium Неодим Neodim
61 Pm [145] Promethium Прометий Prometium
62 Sm 150.36 Samarium Самарий Samarium
63 Eu 151.964 Europium Европий Avropium
64 Gd 157.25 Gadolinium Гадолиний Qadolinium
65 Tb 158.925 Terbium Тербий Terbium
66 Dy 162.500 Dysprosium Диспрозий Disprozium
67 Ho 164.930 Holmium Гольмий Holmium
68 Er 167.259 Erbium Эрбий Erbium
69 Tm 168.934 Thulium Тулий Tulium
70 Yb 173.045 Ytterbium Иттербий İtterbium
71 Lu 174.967 Lutetium Лютеций Lütesium
72 Hf 178.49 Hafnium Гафний Hafnium
73 Ta 180.948 Tantalum Тантал Tantal
74 W 183.84 Tungsten Вольфрам Volfram
75 Re 186.207 Rhenium Рений Renium
76 Os 190.23 Osmium Осмий Osmium
77 Ir 192.217 Iridium Иридий İridium
78 Pt 195.084 Platinum Платина Platin
79 Au 196.967 Gold Золото Qızıl
80 Hg 200.592 Mercury Ртуть Civə
81 Tl 204.38 Thallium Таллий Tallium
82 Pb 207.2 Lead Свинец Qurğuşun
83 Bi 208.980 Bismuth Висмут Bismut
84 Po [209] Polonium Полоний Polonium
85 At [210] Astatine Астат Astat
86 Rn [222] Radon Радон Radon
87 Fr [223] Francium Франций Fransium
88 Ra [226] Radium Радий Radium
89 Ac [227] Actinium Актиний Aktinium
90 Th 232.038 Thorium Торий Torium
91 Pa 231.036 Protactinium Протактиний Protaktinium
92 U 238.029 Uranium Уран Uran
93 Np [237] Neptunium Нептуний Neptunium
94 Pu [244] Plutonium Плутоний Plutonium
95 Am [243] Americium Америций Amerisium
96 Cm [247] Curium Кюрий Kürium
97 Bk [247] Berkelium Берклий Berklium
98 Cf [251] Californium Калифорний Kalifornium
99 Es [252] Einsteinium Эйнштейний Eynşteynium
100 Fm [257] Fermium Фермий Fermium
101 Md [258] Mendelevium Менделевий Mendelevium
102 No [259] Nobelium Нобелий Nobelium
103 Lr [266] Lawrencium Лоуренсий Lourensium
104 Rf [267] Rutherfordium Резерфордий Rezerfordium
105 Db [268] Dubnium Дубний Dubnium
106 Sg [269] Seaborgium Сиборгий Seaborqium
107 Bh [270] Bohrium Борий Borium
108 Hs [269] Hassium Хассий Hassium
109 Mt [278] Meitnerium Мейтнерий Meytnerium
110 Ds [281] Darmstadtium Дармштадтий Darmştadtium
111 Rg [282] Roentgenium Рентгений Rentgenium
112 Cn [285] Copernicium Коперниций Kopernisium
113 Nh [286] Nihonium Нихоний Nihonium
114 Fl [289] Flerovium Флеровий Flerovium
115 Mc [290] Moscovium Московий Moskovium
116 Lv [293] Livermorium Ливерморий Livermorium
117 Ts [294] Tennessine Теннессин Tennessin
118 Og [294] Oganesson Оганесон Oqanesson`;

/** Period and group of an element from Z (lanthanides and actinides: group 3). */
function place(z: number): [number, number] {
  const starts = [1, 3, 11, 19, 37, 55, 87, 119];
  const period = starts.findIndex((s, i) => z >= s && z < starts[i + 1]) + 1;
  const i = z - starts[period - 1];
  if (period === 1) return [1, z === 1 ? 1 : 18];
  if (period <= 3) return [period, i < 2 ? i + 1 : i + 11];
  if (period <= 5) return [period, i + 1];
  // Periods 6 and 7: two s, then 15 f (counted in group 3), then groups 4–18.
  if (i < 2) return [period, i + 1];
  if (i < 17) return [period, 3];
  return [period, i - 13];
}

const NONMETALS = new Set([1, 6, 7, 8, 15, 16, 34]);
const HALOGENS = new Set([9, 17, 35, 53, 85]);
const NOBLE = new Set([2, 10, 18, 36, 54, 86]);
const METALLOIDS = new Set([5, 14, 32, 33, 51, 52]);
const POST = new Set([13, 31, 49, 50, 81, 82, 83, 84]);

function category(z: number, group: number): Category {
  if (z >= 57 && z <= 71) return "lanthanide";
  if (z >= 89 && z <= 103) return "actinide";
  if (z >= 109) return "unknown";
  if (NOBLE.has(z)) return "noble";
  if (HALOGENS.has(z)) return "halogen";
  if (NONMETALS.has(z)) return "nonmetal";
  if (METALLOIDS.has(z)) return "metalloid";
  if (POST.has(z)) return "post";
  if (group === 1) return "alkali";
  if (group === 2) return "alkaline";
  return "transition";
}

export const ELEMENTS: Element[] = DATA.split("\n").map((line) => {
  const [z, symbol, mass, en, ru, az] = line.split(" ");
  const n = Number(z);
  const [period, group] = place(n);
  return { z: n, symbol, mass: Number(mass.replace(/[[\]]/g, "")), stable: !mass.startsWith("["), group, period, category: category(n, group), names: { az, ru, en } };
});

export const element = (z: number): Element | undefined => ELEMENTS[z - 1];
export const elementBySymbol = (symbol: string): Element | undefined => ELEMENTS.find((e) => e.symbol === symbol);

/** The mass as school books write it: whole numbers, chlorine 35.5, and the bracketed mass number for unstable elements. */
export function schoolMass(e: Element): string {
  if (!e.stable) return `[${e.mass}]`;
  if (e.z === 17) return "35,5";
  return String(Math.round(e.mass));
}

/** Group numbers as Azerbaijani books write them: I A … VIII A for the main groups, I B … VIII B for the rest. */
export function romanGroup(group: number): string {
  const R = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
  if (group <= 2) return `${R[group]}A`;
  if (group >= 13) return `${R[group - 10]}A`;
  if (group >= 8 && group <= 10) return "VIIIB";
  if (group <= 7) return `${R[group]}B`;
  return `${R[group - 10]}B`;
}
