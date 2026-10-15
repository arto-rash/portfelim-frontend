/**
 * The diagram library: each drawing (public/diagrams/<id>.svg, our own art,
 * no text in it) with its parts — what each is called in az/ru/en (and what
 * else a student may write), and a point on it where a leader line starts.
 * The drawings' parts are groups <g data-part="…">. Mirrored to the backend
 * (resources/data/diagrams.json) by scripts/export-diagrams.ts.
 */

export type DiagramSubject = "body" | "plant" | "cell" | "lab";
export type Names = { az: string; ru: string; en: string };
export type DiagramPart = { id: string; names: Names; also?: string[]; at: [number, number]; side?: "left" | "right" };
export type DiagramDef = { id: string; subject: DiagramSubject; title: Names; width: number; height: number; parts: DiagramPart[] };

const P = (id: string, az: string, ru: string, en: string, at: [number, number], side: "left" | "right", also: string[] = []): DiagramPart => ({ id, names: { az, ru, en }, at, side, also });

export const DIAGRAMS: DiagramDef[] = [
  {
    id: "heart",
    subject: "body",
    title: { az: "Ürək", ru: "Сердце", en: "Heart" },
    width: 600,
    height: 460,
    parts: [
      P("superior_vena_cava", "Yuxarı boş vena", "Верхняя полая вена", "Superior vena cava", [203, 92], "left"),
      P("inferior_vena_cava", "Aşağı boş vena", "Нижняя полая вена", "Inferior vena cava", [194, 356], "left"),
      P("right_atrium", "Sağ qulaqcıq", "Правое предсердие", "Right atrium", [222, 250], "left"),
      P("tricuspid_valve", "Üçtaylı qapaq", "Трёхстворчатый клапан", "Tricuspid valve", [247, 308], "left", ["üçtaylı klapan", "trikuspidal qapaq"]),
      P("right_ventricle", "Sağ mədəcik", "Правый желудочек", "Right ventricle", [246, 362], "left"),
      P("septum", "Mədəciklərarası arakəsmə", "Межжелудочковая перегородка", "Septum", [306, 340], "left", ["arakəsmə", "çəpər", "перегородка"]),
      P("aorta", "Aorta", "Аорта", "Aorta", [413, 132], "right"),
      P("pulmonary_artery", "Ağciyər arteriyası", "Лёгочная артерия", "Pulmonary artery", [452, 112], "right", ["ağciyər kötüyü", "лёгочный ствол"]),
      P("pulmonary_veins", "Ağciyər venaları", "Лёгочные вены", "Pulmonary veins", [486, 214], "right", ["ağciyər venası"]),
      P("left_atrium", "Sol qulaqcıq", "Левое предсердие", "Left atrium", [388, 248], "right"),
      P("mitral_valve", "İkitaylı qapaq", "Двустворчатый клапан", "Mitral (bicuspid) valve", [397, 310], "right", ["ikitaylı klapan", "mitral qapaq", "митральный клапан", "bicuspid valve", "mitral valve"]),
      P("left_ventricle", "Sol mədəcik", "Левый желудочек", "Left ventricle", [372, 382], "right"),
    ],
  },
  {
    id: "eye",
    subject: "body",
    title: { az: "Göz", ru: "Глаз", en: "Eye" },
    width: 600,
    height: 460,
    parts: [
      P("cornea", "Buynuz qişa", "Роговица", "Cornea", [162, 150], "left"),
      P("aqueous_humor", "Ön kamera (göz mayesi)", "Передняя камера (водянистая влага)", "Aqueous humour", [168, 196], "left", ["ön kamera", "göz mayesi", "водянистая влага", "anterior chamber"]),
      P("pupil", "Bəbək", "Зрачок", "Pupil", [186, 230], "left"),
      P("iris", "Qüzehli qişa", "Радужка", "Iris", [184, 284], "left", ["qüzehli", "радужная оболочка"]),
      P("lens", "Büllur", "Хрусталик", "Lens", [212, 262], "left", ["göz bülluru", "büllur cisim"]),
      P("ciliary_body", "Kirpikli cisim", "Ресничное тело", "Ciliary body", [210, 320], "left", ["kiprikli cisim", "цилиарное тело"]),
      P("eye_muscle", "Göz əzələsi", "Глазная мышца", "Eye muscle", [452, 82], "right", ["göz hərəkətləndirici əzələ"]),
      P("sclera", "Ağlı qişa (sklera)", "Склера", "Sclera", [430, 118], "right", ["ağlı qişa", "sklera", "белочная оболочка"]),
      P("choroid", "Damarlı qişa", "Сосудистая оболочка", "Choroid", [450, 160], "right", ["xorioidea"]),
      P("yellow_spot", "Sarı ləkə", "Жёлтое пятно", "Yellow spot (fovea)", [438, 188], "right", ["fovea", "macula"]),
      P("blind_spot", "Kor ləkə", "Слепое пятно", "Blind spot", [434, 232], "right", ["optic disc"]),
      P("optic_nerve", "Görmə siniri", "Зрительный нерв", "Optic nerve", [524, 228], "right"),
      P("retina", "Tor qişa", "Сетчатка", "Retina", [438, 290], "right", ["torlu qişa"]),
      P("vitreous_body", "Şüşəvari cisim", "Стекловидное тело", "Vitreous body", [344, 300], "right", ["şüşəyəbənzər cisim", "vitreous humour"]),
    ],
  },
  {
    id: "flower",
    subject: "plant",
    title: { az: "Çiçək", ru: "Цветок", en: "Flower" },
    width: 600,
    height: 460,
    parts: [
      P("pollen", "Tozcuq", "Пыльца", "Pollen", [202, 150], "left", ["tozcuqlar", "çiçək tozu"]),
      P("anther", "Tozluq", "Пыльник", "Anther", [222, 172], "left"),
      P("petal", "Ləçək", "Лепесток", "Petal", [150, 204], "left"),
      P("filament", "Erkəkciyin sapı", "Тычиночная нить", "Filament", [244, 262], "left", ["sapcıq", "erkəkcik sapı"]),
      P("ovule", "Toxum tumurcuğu", "Семязачаток", "Ovule", [290, 296], "left", ["yumurtacıq", "семяпочка"]),
      P("sepal", "Kasa yarpağı", "Чашелистик", "Sepal", [200, 304], "left", ["kasacıq yarpağı"]),
      P("stigma", "Dişiciyin ağızcığı", "Рыльце", "Stigma", [300, 112], "right", ["ağızcıq"]),
      P("style", "Sütuncuq", "Столбик", "Style", [300, 186], "right"),
      P("ovary", "Yumurtalıq", "Завязь", "Ovary", [332, 300], "right"),
      P("receptacle", "Çiçək yatağı", "Цветоложе", "Receptacle", [312, 346], "right"),
      P("pedicel", "Çiçək saplağı", "Цветоножка", "Pedicel (flower stalk)", [304, 420], "right", ["saplaq", "çiçək ayaqcığı"]),
    ],
  },
];

export const diagramDef = (id: string) => DIAGRAMS.find((d) => d.id === id);
