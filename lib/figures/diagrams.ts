/**
 * The diagram library: each drawing (public/diagrams/<id>.svg, no text in
 * it) with its parts — what each is called in az/ru/en (and what else a
 * student may write), and a point on the part where its leader line starts
 * (in the drawing's own units). The drawings are accurate public-domain
 * illustrations, cleaned of their labels and cropped (`source` says whose);
 * a few simple ones are our own. Mirrored to the backend
 * (resources/data/diagrams.json) by scripts/export-diagrams.mts.
 */

export type DiagramSubject = "body" | "plant" | "cell" | "lab";
export type Names = { az: string; ru: string; en: string };
export type DiagramPart = { id: string; names: Names; also?: string[]; at: [number, number]; side?: "left" | "right" };
export type DiagramSource = { author: string; url: string; license: "public domain" | "CC0" };
export type DiagramDef = { id: string; subject: DiagramSubject; title: Names; width: number; height: number; source?: DiagramSource; parts: DiagramPart[] };

const P = (id: string, az: string, ru: string, en: string, at: [number, number], side: "left" | "right", also: string[] = []): DiagramPart => ({ id, names: { az, ru, en }, at, side, also });

export const DIAGRAMS: DiagramDef[] = [
  {
    id: "heart",
    subject: "body",
    title: { az: "Ürək", ru: "Сердце", en: "Heart" },
    width: 460,
    height: 664,
    source: { author: "Mariana Ruiz Villarreal (LadyofHats)", url: "https://commons.wikimedia.org/wiki/File:Human_healthy_pumping_heart_en.svg", license: "public domain" },
    parts: [
      P("superior_vena_cava", "Yuxarı boş vena", "Верхняя полая вена", "Superior vena cava", [82, 220], "left"),
      P("right_atrium", "Sağ qulaqcıq", "Правое предсердие", "Right atrium", [100, 370], "left"),
      P("tricuspid_valve", "Üçtaylı qapaq", "Трёхстворчатый клапан", "Tricuspid valve", [112, 455], "left", ["üçtaylı klapan", "trikuspidal qapaq"]),
      P("right_ventricle", "Sağ mədəcik", "Правый желудочек", "Right ventricle", [200, 540], "left"),
      P("inferior_vena_cava", "Aşağı boş vena", "Нижняя полая вена", "Inferior vena cava", [60, 610], "left"),
      P("aorta", "Aorta", "Аорта", "Aorta", [160, 130], "right"),
      P("pulmonary_artery", "Ağciyər arteriyası", "Лёгочная артерия", "Pulmonary artery", [300, 185], "right", ["ağciyər kötüyü", "лёгочный ствол"]),
      P("pulmonary_veins", "Ağciyər venaları", "Лёгочные вены", "Pulmonary veins", [362, 268], "right", ["ağciyər venası"]),
      P("semilunar_valve", "Yarımaypara qapaq", "Полулунный клапан", "Semilunar valve", [222, 285], "right", ["yarımaypara qapaqlar", "ağciyər arteriyası qapağı", "полулунные клапаны"]),
      P("left_atrium", "Sol qulaqcıq", "Левое предсердие", "Left atrium", [322, 345], "right"),
      P("mitral_valve", "İkitaylı qapaq", "Двустворчатый клапан", "Mitral (bicuspid) valve", [336, 395], "right", ["ikitaylı klapan", "mitral qapaq", "митральный клапан", "bicuspid valve", "mitral valve"]),
      P("septum", "Mədəciklərarası arakəsmə", "Межжелудочковая перегородка", "Septum", [245, 470], "right", ["arakəsmə", "çəpər", "перегородка"]),
      P("left_ventricle", "Sol mədəcik", "Левый желудочек", "Left ventricle", [310, 520], "right"),
      P("myocardium", "Ürək əzələsi (miokard)", "Миокард (сердечная мышца)", "Heart muscle (myocardium)", [415, 600], "right", ["miokard", "ürək divarı", "сердечная мышца", "myocardium"]),
    ],
  },
  {
    id: "eye",
    subject: "body",
    title: { az: "Göz", ru: "Глаз", en: "Eye" },
    width: 460,
    height: 386,
    source: { author: "Rhcastilhos, edit by Jakov", url: "https://commons.wikimedia.org/wiki/File:Schematic_diagram_of_the_human_eye_multilingual.svg", license: "public domain" },
    parts: [
      P("ciliary_body", "Kirpikli cisim", "Ресничное тело", "Ciliary body", [62, 110], "left", ["kiprikli cisim", "цилиарное тело"]),
      P("iris", "Qüzehli qişa", "Радужка", "Iris", [55, 140], "left", ["qüzehli", "радужная оболочка"]),
      P("cornea", "Buynuz qişa", "Роговица", "Cornea", [9, 185], "left"),
      P("lens", "Büllur", "Хрусталик", "Lens", [82, 190], "left", ["göz bülluru", "büllur cisim"]),
      P("aqueous_humor", "Ön kamera (göz mayesi)", "Передняя камера (водянистая влага)", "Aqueous humour", [30, 225], "left", ["ön kamera", "göz mayesi", "водянистая влага", "anterior chamber"]),
      P("sclera", "Ağlı qişa (sklera)", "Склера", "Sclera", [250, 36], "right", ["ağlı qişa", "sklera", "белочная оболочка"]),
      P("vitreous_body", "Şüşəvari cisim", "Стекловидное тело", "Vitreous body", [230, 120], "right", ["şüşəyəbənzər cisim", "vitreous humour"]),
      P("choroid", "Damarlı qişa", "Сосудистая оболочка", "Choroid", [338, 168], "right", ["xorioidea"]),
      P("yellow_spot", "Sarı ləkə", "Жёлтое пятно", "Yellow spot (macula)", [322, 172], "right", ["fovea", "macula"]),
      P("retina", "Tor qişa", "Сетчатка", "Retina", [330, 215], "right", ["torlu qişa"]),
      P("blind_spot", "Kor ləkə", "Слепое пятно", "Blind spot", [306, 255], "right", ["optic disc"]),
      P("optic_nerve", "Görmə siniri", "Зрительный нерв", "Optic nerve", [380, 290], "right"),
    ],
  },
  {
    id: "flower",
    subject: "plant",
    title: { az: "Çiçək", ru: "Цветок", en: "Flower" },
    width: 460,
    height: 412,
    source: { author: "Mariana Ruiz Villarreal (LadyofHats)", url: "https://commons.wikimedia.org/wiki/File:Mature_flower_diagram.svg", license: "public domain" },
    parts: [
      P("petal", "Ləçək", "Лепесток", "Petal", [80, 80], "left"),
      P("anther", "Tozluq", "Пыльник", "Anther", [180, 78], "left"),
      P("filament", "Erkəkciyin sapı", "Тычиночная нить", "Filament", [165, 160], "left", ["sapcıq", "erkəkcik sapı"]),
      P("ovule", "Toxum tumurcuğu", "Семязачаток", "Ovule", [208, 218], "left", ["yumurtacıq", "семяпочка"]),
      P("receptacle", "Çiçək yatağı", "Цветоложе", "Receptacle", [192, 300], "left"),
      P("pedicel", "Çiçək saplağı", "Цветоножка", "Pedicel (flower stalk)", [170, 360], "left", ["saplaq", "çiçək ayaqcığı"]),
      P("stigma", "Dişiciyin ağızcığı", "Рыльце", "Stigma", [250, 62], "right", ["ağızcıq"]),
      P("pollen", "Tozcuq", "Пыльца", "Pollen", [296, 108], "right", ["tozcuqlar", "çiçək tozu"]),
      P("style", "Sütuncuq", "Столбик", "Style", [238, 125], "right"),
      P("ovary", "Yumurtalıq", "Завязь", "Ovary", [238, 212], "right"),
      P("sepal", "Kasa yarpağı", "Чашелистик", "Sepal", [270, 265], "right", ["kasacıq yarpağı"]),
    ],
  },
];

export const diagramDef = (id: string) => DIAGRAMS.find((d) => d.id === id);
