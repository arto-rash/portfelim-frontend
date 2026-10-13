import type { ReactNode } from "react";
import Link from "next/link";
import type { Lang } from "./i18n";
import { CONTACT, MIN_SELF_REGISTRATION_AGE, OPERATOR } from "./legal";

/** A string in every supported language. */
export type L = Record<Lang, string>;
/** A content block: a paragraph or a bulleted list. */
export type Block = { p: L } | { ul: L[] };
export type Section = { id: string; h: L; blocks: Block[] };
export type LegalDocContent = { title: L; lead: L; sections: Section[] };

const B = OPERATOR.brand;
const LN = OPERATOR.legalName;
const AGE = MIN_SELF_REGISTRATION_AGE;
const PRIV = CONTACT.privacy;
const GEN = CONTACT.general;

const linkClass = "font-medium text-brand-600 hover:text-brand-700";

/** Renders **bold** and [label](href) markers inside a plain string. */
export function renderInline(text: string): ReactNode {
  const nodes: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g;
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      nodes.push(<strong key={key++}>{m[1]}</strong>);
    } else {
      const label = m[2];
      const href = m[3];
      if (href.startsWith("/")) {
        nodes.push(
          <Link key={key++} href={href} className={linkClass}>
            {label}
          </Link>,
        );
      } else {
        nodes.push(
          <a key={key++} href={href} className={linkClass}>
            {label}
          </a>,
        );
      }
    }
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const UI = {
  updated: { en: "Last updated", az: "Son yenilənmə", ru: "Обновлено" },
  effective: { en: "Effective", az: "Qüvvəyə minir", ru: "Действует с" },
  contents: { en: "Contents", az: "Mündəricat", ru: "Содержание" },
} satisfies Record<string, L>;

/** Renders a legal document (title, dates, table of contents, sections) in one language. */
export function LegalDocView({
  doc,
  lang,
  date,
}: {
  doc: LegalDocContent;
  lang: Lang;
  date: string;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 text-[15px] leading-relaxed text-slate-700 sm:py-16">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        {doc.title[lang]}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {UI.updated[lang]}: {date} &middot; {UI.effective[lang]}: {date}
      </p>
      <div className="mt-4">{renderInline(doc.lead[lang])}</div>

      <nav aria-label={UI.contents[lang]} className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {UI.contents[lang]}
        </h2>
        <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
          {doc.sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className={linkClass}>
                {s.h[lang]}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-10">
        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">{s.h[lang]}</h2>
            <div className="mt-3 space-y-3">
              {s.blocks.map((b, i) =>
                "p" in b ? (
                  <p key={i}>{renderInline(b.p[lang])}</p>
                ) : (
                  <ul key={i} className="list-disc space-y-2 pl-5 marker:text-slate-400">
                    {b.ul.map((it, j) => (
                      <li key={j}>{renderInline(it[lang])}</li>
                    ))}
                  </ul>
                ),
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export const privacyDoc: LegalDocContent = {
  title: { en: "Privacy Policy", az: "Məxfilik siyasəti", ru: "Политика конфиденциальности" },
  lead: {
    en: `This Privacy Policy explains how ${LN} (${B}, "we", "us") collects, uses, shares, and protects personal data when you use the ${B} platform and website. Please read it together with our [Terms of Use](/terms).`,
    az: `Bu Məxfilik siyasəti ${LN}-in (${B}, "biz") ${B} platformasından və veb saytından istifadə etdiyiniz zaman şəxsi məlumatları necə topladığını, istifadə etdiyini, paylaşdığını və qoruduğunu izah edir. Xahiş edirik onu [İstifadə şərtləri](/terms) ilə birlikdə oxuyun.`,
    ru: `Настоящая Политика конфиденциальности объясняет, как ${LN} (${B}, «мы») собирает, использует, передаёт и защищает персональные данные при использовании вами платформы и веб-сайта ${B}. Пожалуйста, читайте её вместе с нашими [Условиями использования](/terms).`,
  },
  sections: [
    {
      id: "who-we-are",
      h: { en: "1. Who we are", az: "1. Biz kimik", ru: "1. Кто мы" },
      blocks: [
        {
          p: {
            en: `${B} is the operator of the ${B} platform, established in the Republic of Azerbaijan. For the purposes of the Law of the Republic of Azerbaijan "On Personal Data" and applicable data protection law, we act as the operator (controller) of the personal data described in this policy, except where we act on the instructions of a teacher, school, or organization that uses ${B} (see "Who this policy covers" below).`,
            az: `${B} – Azərbaycan Respublikasında təsis edilmiş ${B} platformasının operatorudur. Azərbaycan Respublikasının "Fərdi məlumatlar haqqında" Qanunu və tətbiq olunan qanunvericilik baxımından biz bu siyasətdə təsvir olunan fərdi məlumatların operatoru (idarəçisi) qismində çıxış edirik; istisna, ${B}-dən istifadə edən müəllim, məktəb və ya qurumun göstərişi ilə hərəkət etdiyimiz hallardır (aşağıdakı "Bu siyasət kimləri əhatə edir" bölməsinə baxın).`,
            ru: `${B} – оператор платформы ${B}, учреждённый в Азербайджанской Республике. Для целей Закона Азербайджанской Республики «О персональных данных» и применимого законодательства о защите данных мы выступаем оператором персональных данных, описанных в настоящей политике, за исключением случаев, когда мы действуем по поручению учителя, школы или организации, использующей ${B} (см. раздел «На кого распространяется настоящая политика» ниже).`,
          },
        },
        {
          p: {
            en: `Contact address: Baku, Republic of Azerbaijan. You can reach us about privacy at [${PRIV}](mailto:${PRIV}).`,
            az: `Əlaqə ünvanı: Bakı, Azərbaycan Respublikası. Məxfiliklə bağlı bizimlə [${PRIV}](mailto:${PRIV}) ünvanı vasitəsilə əlaqə saxlaya bilərsiniz.`,
            ru: `Контактный адрес: Баку, Азербайджанская Республика. По вопросам конфиденциальности пишите нам на [${PRIV}](mailto:${PRIV}).`,
          },
        },
      ],
    },
    {
      id: "scope",
      h: {
        en: "2. Who this policy covers",
        az: "2. Bu siyasət kimləri əhatə edir",
        ru: "2. На кого распространяется настоящая политика",
      },
      blocks: [
        {
          p: {
            en: `${B} brings together several kinds of user, and our role differs by context:`,
            az: `${B} müxtəlif növ istifadəçiləri bir araya gətirir və bizim rolumuz kontekstə görə dəyişir:`,
            ru: `${B} объединяет несколько типов пользователей, и наша роль зависит от контекста:`,
          },
        },
        {
          ul: [
            {
              en: `**Teachers** create an account, prepare tests, homework and materials, check students' work, and may open a public profile in the teacher directory on jabish.az.`,
              az: `**Müəllimlər** hesab yaradır, test, ev tapşırığı və materiallar hazırlayır, şagird işlərini yoxlayır və jabish.az-dakı müəllim kataloqunda açıq profil aça bilər.`,
              ru: `**Учителя** создают аккаунт, готовят тесты, домашние задания и материалы, проверяют работы учеников и могут открыть публичный профиль в каталоге учителей на jabish.az.`,
            },
            {
              en: `**Students** usually have no account: they open a test their teacher shares and enter their name and answers. A teacher may also photograph students' written work so that ${B} can help check it.`,
              az: `**Şagirdlərin** adətən hesabı olmur: müəllimin paylaşdığı testi açır, adını və cavablarını daxil edirlər. Müəllim şagirdlərin yazılı işlərinin şəklini də çəkə bilər ki, ${B} onları yoxlamağa kömək etsin.`,
              ru: `**Ученики** обычно не имеют аккаунта: они открывают тест, которым поделился учитель, и вводят своё имя и ответы. Учитель также может сфотографировать письменные работы учеников, чтобы ${B} помог их проверить.`,
            },
            {
              en: `**Organizations ("qurums") and their staff**, where this feature is available, manage members, share a library, post jobs, and review applications.`,
              az: `**Qurumlar və onların əməkdaşları** – bu funksiya mövcud olduqda – üzvləri idarə edir, kitabxananı paylaşır, vakansiyalar yerləşdirir və müraciətləri nəzərdən keçirir.`,
              ru: `**Организации («qurum») и их сотрудники** – там, где эта функция доступна, – управляют участниками, ведут общую библиотеку, размещают вакансии и рассматривают заявки.`,
            },
            {
              en: `**Visitors** browse public pages such as the teacher directory on jabish.az, teacher profiles, and our blog.`,
              az: `**Ziyarətçilər** jabish.az-dakı müəllim kataloqu, müəllim profilləri və bloqumuz kimi açıq səhifələrə baxır.`,
              ru: `**Посетители** просматривают публичные страницы, такие как каталог учителей на jabish.az, профили учителей и наш блог.`,
            },
          ],
        },
        {
          p: {
            en: `When a teacher, school, or organization uploads or manages information about other people (for example, sharing a test with students, photographing their written work, or keeping a class list), that teacher, school, or organization decides how that information is used and is responsible for having any consents required. In those cases we process the data on their behalf, and requests about it may need to be directed to them. We will help where we can.`,
            az: `Müəllim, məktəb və ya qurum başqa şəxslər haqqında məlumat yüklədikdə və ya idarə etdikdə (məsələn, testi şagirdlərlə paylaşmaq, onların yazılı işlərinin şəklini çəkmək və ya sinif siyahısı aparmaq), həmin məlumatın necə istifadə olunacağını həmin müəllim, məktəb və ya qurum müəyyən edir və tələb olunan razılıqların alınmasına görə məsuliyyət daşıyır. Belə hallarda biz məlumatları onların adından emal edirik və bununla bağlı sorğular onlara yönəldilməli ola bilər. Bacardığımız yerdə kömək edəcəyik.`,
            ru: `Когда учитель, школа или организация загружает информацию о других людях или управляет ею (например, делится тестом с учениками, фотографирует их письменные работы или ведёт список класса), именно этот учитель, школа или организация определяет, как используется эта информация, и отвечает за получение необходимых согласий. В таких случаях мы обрабатываем данные по их поручению, и запросы об этих данных может потребоваться направлять им. Мы поможем, насколько это возможно.`,
          },
        },
      ],
    },
    {
      id: "what-we-collect",
      h: {
        en: "3. Information we collect",
        az: "3. Topladığımız məlumatlar",
        ru: "3. Какие данные мы собираем",
      },
      blocks: [
        {
          p: {
            en: `We collect the following categories of information:`,
            az: `Aşağıdakı kateqoriyalardan olan məlumatları toplayırıq:`,
            ru: `Мы собираем следующие категории информации:`,
          },
        },
        {
          ul: [
            {
              en: `**Account information.** Your name, email address, role, and password (stored only in hashed form). If you sign in with Google, we receive your name, email address and Google account identifier from Google; we never see your Google password.`,
              az: `**Hesab məlumatları.** Adınız, e-poçt ünvanınız, rolunuz və parolunuz (yalnız heş formasında saxlanılır). Google ilə daxil olsanız, Google-dan adınızı, e-poçt ünvanınızı və Google hesab identifikatorunuzu alırıq; Google parolunuzu heç vaxt görmürük.`,
              ru: `**Данные аккаунта.** Ваше имя, адрес электронной почты, роль и пароль (хранится только в хешированном виде). Если вы входите через Google, мы получаем от Google ваше имя, адрес электронной почты и идентификатор аккаунта Google; ваш пароль Google мы никогда не видим.`,
            },
            {
              en: `**Teacher profile.** If you open a public profile: your name, photo, headline, biography, subjects, programmes and grades, city and district, lesson formats and prices, work experience, certificates, an optional CV, and your contact details (a phone number is required; WhatsApp, Telegram, email and social links are optional).`,
              az: `**Müəllim profili.** Açıq profil açsanız: adınız, şəkliniz, başlıq, bioqrafiya, fənlər, proqramlar və siniflər, şəhər və rayon, dərs formatları və qiymətlər, iş təcrübəsi, sertifikatlar, istəyə bağlı CV və əlaqə məlumatlarınız (telefon nömrəsi tələb olunur; WhatsApp, Telegram, e-poçt və sosial şəbəkə keçidləri istəyə bağlıdır).`,
              ru: `**Профиль учителя.** Если вы открываете публичный профиль: ваше имя, фото, заголовок, биография, предметы, программы и классы, город и район, форматы и цены уроков, опыт работы, сертификаты, необязательное резюме (CV) и ваши контактные данные (номер телефона обязателен; WhatsApp, Telegram, e-mail и ссылки на соцсети – по желанию).`,
            },
            {
              en: `**Educational content.** The materials you upload (photos, PDFs, documents, slides or text), the tests, homework, questions, answer keys, figures and materials you create or edit, and what you share with others.`,
              az: `**Tədris məzmunu.** Yüklədiyiniz materiallar (şəkillər, PDF-lər, sənədlər, slaydlar və ya mətn), yaratdığınız və ya redaktə etdiyiniz testlər, ev tapşırıqları, suallar, cavab açarları, fiqurlar və materiallar, habelə başqaları ilə paylaşdıqlarınız.`,
              ru: `**Учебный контент.** Загружаемые вами материалы (фото, PDF, документы, слайды или текст), создаваемые или редактируемые вами тесты, домашние задания, вопросы, ключи ответов, рисунки и материалы, а также то, чем вы делитесь с другими.`,
            },
            {
              en: `**Test answers.** When a student takes a test shared by a teacher: the name they enter, their answers, their score and the time taken. To keep tests fair, the teacher also sees simple signals of how the test was taken – for example, switching to another tab or app, time away from the test, pasting text, or leaving full screen. A random device identifier and the answers in progress are kept in the student's browser so that a test is not lost on reload.`,
              az: `**Test cavabları.** Şagird müəllimin paylaşdığı testi həll etdikdə: daxil etdiyi ad, cavabları, balı və sərf etdiyi vaxt. Testlərin ədalətli olması üçün müəllim testin necə həll olunduğuna dair sadə siqnalları da görür – məsələn, başqa vərəqə və ya tətbiqə keçid, testdən kənarda keçən vaxt, mətnin yapışdırılması və ya tam ekrandan çıxış. Səhifə yenilənəndə test itməsin deyə təsadüfi cihaz identifikatoru və yarımçıq cavablar şagirdin brauzerində saxlanılır.`,
              ru: `**Ответы на тесты.** Когда ученик проходит тест, которым поделился учитель: введённое им имя, его ответы, балл и затраченное время. Чтобы тесты были честными, учитель также видит простые сигналы о том, как проходил тест, – например, переход на другую вкладку или в другое приложение, время вне теста, вставку текста или выход из полноэкранного режима. Случайный идентификатор устройства и ответы в процессе хранятся в браузере ученика, чтобы тест не терялся при перезагрузке.`,
            },
            {
              en: `**Photo checks.** When a teacher photographs students' written work to have it checked, we store the photos, the name written on the paper as it was read, the answers read from it, and the result.`,
              az: `**Şəkil ilə yoxlama.** Müəllim yoxlanılması üçün şagirdlərin yazılı işlərinin şəklini çəkdikdə, şəkilləri, vərəqdə yazılmış və oxunmuş adı, vərəqdən oxunan cavabları və nəticəni saxlayırıq.`,
              ru: `**Проверка по фото.** Когда учитель фотографирует письменные работы учеников для проверки, мы храним фотографии, имя, написанное на листе (в том виде, в каком оно распознано), распознанные ответы и результат.`,
            },
            {
              en: `**Class and organization data**, where these features are available: class lists (a student's name and, if the teacher adds them, email, phone and notes), membership and roles, organization profiles and logos, job posts and applications.`,
              az: `**Sinif və qurum məlumatları** – bu funksiyalar mövcud olduqda: sinif siyahıları (şagirdin adı və müəllim əlavə etdikdə e-poçt, telefon və qeydlər), üzvlük və rollar, qurum profilləri və loqoları, vakansiya elanları və müraciətlər.`,
              ru: `**Данные классов и организаций** – там, где эти функции доступны: списки классов (имя ученика и, если учитель их добавит, e-mail, телефон и заметки), членство и роли, профили и логотипы организаций, объявления о вакансиях и заявки.`,
            },
            {
              en: `**Usage and technical data.** Server logs, the time of your last activity, the IP address and browser of your last visit and of your active sign-in sessions, your credit balance and its history, and our site analytics (see section 14).`,
              az: `**İstifadə və texniki məlumatlar.** Server jurnalları, son fəaliyyət vaxtınız, son ziyarətinizin və aktiv giriş sessiyalarınızın IP ünvanı və brauzeri, kredit balansınız və onun tarixçəsi, habelə sayt analitikamız (14-cü bölməyə baxın).`,
              ru: `**Данные об использовании и технические данные.** Журналы сервера, время вашей последней активности, IP-адрес и браузер вашего последнего визита и активных сессий входа, баланс кредитов и его история, а также наша аналитика сайта (см. раздел 14).`,
            },
            {
              en: `**Communications.** Messages you send us, for example by email or WhatsApp.`,
              az: `**Yazışmalar.** Bizə göndərdiyiniz mesajlar, məsələn, e-poçt və ya WhatsApp vasitəsilə.`,
              ru: `**Обращения.** Сообщения, которые вы нам отправляете, например по e-mail или в WhatsApp.`,
            },
          ],
        },
      ],
    },
    {
      id: "how-we-use",
      h: {
        en: "4. How we use information",
        az: "4. Məlumatları necə istifadə edirik",
        ru: "4. Как мы используем информацию",
      },
      blocks: [
        {
          p: {
            en: `We use the information we collect to:`,
            az: `Topladığımız məlumatlardan aşağıdakı məqsədlərlə istifadə edirik:`,
            ru: `Мы используем собранную информацию для того, чтобы:`,
          },
        },
        {
          ul: [
            {
              en: `Provide the platform – prepare tests, homework and materials, check answers and photographed work, and store your content so you can edit, download and reuse it.`,
              az: `Platformanı təmin etmək – test, ev tapşırığı və materiallar hazırlamaq, cavabları və şəkli çəkilmiş işləri yoxlamaq, məzmununuzu saxlamaq ki, onu redaktə edə, yükləyə və yenidən istifadə edə biləsiniz.`,
              ru: `предоставлять платформу – готовить тесты, домашние задания и материалы, проверять ответы и сфотографированные работы, хранить ваш контент, чтобы вы могли его редактировать, скачивать и использовать повторно;`,
            },
            {
              en: `Show teacher profiles in the public directory, and show a teacher's contact details to visitors who ask for them.`,
              az: `Müəllim profillərini açıq kataloqda göstərmək və müəllimin əlaqə məlumatlarını onları soruşan ziyarətçilərə göstərmək.`,
              ru: `показывать профили учителей в публичном каталоге и показывать контактные данные учителя посетителям, которые их запрашивают;`,
            },
            {
              en: `Maintain your account and its credit balance.`,
              az: `Hesabınızı və onun kredit balansını saxlamaq.`,
              ru: `вести ваш аккаунт и его баланс кредитов;`,
            },
            {
              en: `Send you emails about your account – verification, password reset, account closure – and short notices about your profile or offers you take part in, such as the founding teachers offer.`,
              az: `Hesabınızla bağlı e-poçtlar göndərmək – təsdiq, parolun bərpası, hesabın bağlanması – habelə profiliniz və ya iştirak etdiyiniz təkliflər (məsələn, ilk müəllimlər təklifi) barədə qısa bildirişlər.`,
              ru: `отправлять вам письма об аккаунте – подтверждение, сброс пароля, закрытие аккаунта – и короткие уведомления о вашем профиле или о предложениях, в которых вы участвуете, например о предложении для первых учителей;`,
            },
            {
              en: `Understand how our websites are used, in aggregate, so we can improve them.`,
              az: `Saytlarımızın necə istifadə olunduğunu ümumi şəkildə anlamaq ki, onları təkmilləşdirə bilək.`,
              ru: `понимать в обобщённом виде, как используются наши сайты, чтобы улучшать их;`,
            },
            {
              en: `Keep the service secure, prevent abuse, and comply with our legal obligations.`,
              az: `Xidməti təhlükəsiz saxlamaq, sui-istifadənin qarşısını almaq və hüquqi öhdəliklərimizə əməl etmək.`,
              ru: `обеспечивать безопасность сервиса, предотвращать злоупотребления и соблюдать наши юридические обязанности.`,
            },
          ],
        },
        {
          p: {
            en: `**Payments.** ${B} does not take payments at the moment, and we do not collect or store payment card details. If we introduce paid features, payments will be handled by a payment provider under its own terms, and we will update this policy before then.`,
            az: `**Ödənişlər.** ${B} hazırda ödəniş qəbul etmir və biz ödəniş kartı məlumatlarını toplamır və saxlamırıq. Ödənişli funksiyalar təqdim etsək, ödənişlər ödəniş provayderi tərəfindən onun öz şərtləri əsasında aparılacaq və biz bundan əvvəl bu siyasəti yeniləyəcəyik.`,
            ru: `**Платежи.** ${B} сейчас не принимает платежи, и мы не собираем и не храним данные платёжных карт. Если мы введём платные функции, платежи будет обрабатывать платёжный провайдер на своих условиях, и мы заранее обновим настоящую политику.`,
          },
        },
        {
          p: {
            en: `We do not sell your personal data, and we do not use it for advertising or to build marketing profiles.`,
            az: `Biz fərdi məlumatlarınızı satmırıq və onları reklam üçün və ya marketinq profilləri qurmaq üçün istifadə etmirik.`,
            ru: `Мы не продаём ваши персональные данные и не используем их для рекламы или создания маркетинговых профилей.`,
          },
        },
      ],
    },
    {
      id: "legal-basis",
      h: {
        en: "5. Our legal basis",
        az: "5. Emalın hüquqi əsası",
        ru: "5. Правовое основание обработки",
      },
      blocks: [
        {
          p: {
            en: `Where the law requires a legal basis for processing, we rely on: your **consent** (which you can withdraw at any time, for example by publishing or unpublishing your profile, or by closing your account); the **performance of a contract** with you (providing the service you sign up for); our **legitimate interests** in operating, securing, and improving the platform; and **compliance with legal obligations** (such as accounting and tax record-keeping). Under Azerbaijani law, processing of personal data is generally based on the consent of the data subject, which you give by creating an account and using the relevant features.`,
            az: `Qanun emal üçün hüquqi əsas tələb etdikdə biz aşağıdakılara istinad edirik: **razılığınız** (istənilən vaxt geri götürə bilərsiniz, məsələn, profilinizi açmaqla və ya gizlətməklə, yaxud hesabınızı bağlamaqla); sizinlə **müqavilənin icrası** (qeydiyyatdan keçdiyiniz xidmətin göstərilməsi); platformanı işlətmək, qorumaq və təkmilləşdirmək üzrə **qanuni maraqlarımız**; və **hüquqi öhdəliklərə əməl** (məsələn, mühasibat və vergi uçotu). Azərbaycan qanunvericiliyinə görə, fərdi məlumatların emalı bir qayda olaraq subyektin razılığına əsaslanır və siz bu razılığı hesab yaratmaqla və müvafiq funksiyalardan istifadə etməklə verirsiniz.`,
            ru: `Когда закон требует правового основания для обработки, мы опираемся на: ваше **согласие** (которое вы можете отозвать в любое время – например, опубликовав или сняв с публикации свой профиль либо закрыв аккаунт); **исполнение договора** с вами (предоставление сервиса, на который вы зарегистрировались); наши **законные интересы** в работе, защите и улучшении платформы; и **соблюдение юридических обязанностей** (например, ведение бухгалтерского и налогового учёта). Согласно законодательству Азербайджана, обработка персональных данных, как правило, основывается на согласии субъекта данных, которое вы даёте, создавая аккаунт и пользуясь соответствующими функциями.`,
          },
        },
      ],
    },
    {
      id: "ai",
      h: { en: "6. AI processing", az: "6. Süni intellekt ilə emal", ru: "6. Обработка с помощью ИИ" },
      blocks: [
        {
          p: {
            en: `Several features use artificial intelligence. We send the AI provider only what a task needs:`,
            az: `Bir sıra funksiyalar süni intellektdən istifadə edir. AI provayderinə yalnız tapşırıq üçün lazım olanı göndəririk:`,
            ru: `Ряд функций использует искусственный интеллект. Поставщику ИИ мы передаём только то, что нужно для задачи:`,
          },
        },
        {
          ul: [
            {
              en: `**Preparing tests and materials:** your request, the materials you attach, and relevant passages from official school textbooks.`,
              az: `**Test və material hazırlamaq üçün:** sorğunuz, əlavə etdiyiniz materiallar və rəsmi məktəb dərsliklərindən uyğun hissələr.`,
              ru: `**Подготовка тестов и материалов:** ваш запрос, прикреплённые материалы и подходящие фрагменты официальных школьных учебников;`,
            },
            {
              en: `**Checking open answers:** the question, the answer key, and the student's answer.`,
              az: `**Açıq cavabları yoxlamaq üçün:** sual, cavab açarı və şagirdin cavabı.`,
              ru: `**Проверка развёрнутых ответов:** вопрос, ключ ответа и ответ ученика;`,
            },
            {
              en: `**Photo checks:** the photos of the student's paper, together with the questions and the answer key. The AI reads the answers and the name written on the paper.`,
              az: `**Şəkil ilə yoxlama:** şagirdin vərəqinin şəkilləri, suallar və cavab açarı ilə birlikdə. AI cavabları və vərəqdə yazılmış adı oxuyur.`,
              ru: `**Проверка по фото:** фотографии листа ученика вместе с вопросами и ключом ответов. ИИ распознаёт ответы и имя, написанное на листе.`,
            },
          ],
        },
        {
          p: {
            en: `We use OpenRouter, which passes these requests to the AI model provider – currently Google's Gemini models. The data is sent only to produce the requested result. Please do not include personal or sensitive information that the test or task does not need.`,
            az: `Biz OpenRouter-dən istifadə edirik; o, bu sorğuları AI model provayderinə – hazırda Google-un Gemini modellərinə – ötürür. Məlumat yalnız istənilən nəticəni almaq üçün göndərilir. Xahiş edirik test və ya tapşırıq üçün lazım olmayan şəxsi və ya həssas məlumatları daxil etməyin.`,
            ru: `Мы используем OpenRouter, который передаёт эти запросы поставщику моделей ИИ – сейчас это модели Gemini от Google. Данные передаются только для получения запрошенного результата. Пожалуйста, не включайте персональную или чувствительную информацию, которая не нужна для теста или задания.`,
          },
        },
        {
          p: {
            en: `To add pictures to questions, we send short search words taken from the question (never a person's data) to an image search – Google Images through Serper, or Openverse – and save the chosen picture on our own servers, so students' devices never contact those services.`,
            az: `Suallara şəkil əlavə etmək üçün sualdan götürülmüş qısa axtarış sözlərini (heç vaxt şəxsi məlumat deyil) şəkil axtarışına – Serper vasitəsilə Google Images və ya Openverse – göndəririk və seçilmiş şəkli öz serverlərimizdə saxlayırıq; beləliklə, şagirdlərin cihazları bu xidmətlərlə əlaqə qurmur.`,
            ru: `Чтобы добавить картинки к вопросам, мы отправляем короткие поисковые слова из вопроса (никогда не персональные данные) в поиск изображений – Google Images через Serper или Openverse – и сохраняем выбранную картинку на наших серверах, поэтому устройства учеников не обращаются к этим сервисам.`,
          },
        },
        {
          p: {
            en: `AI-made questions, answer keys, readings of photographed work, and grades may contain errors and should be reviewed. AI checking is **assistive**: the teacher sees and can change every result, so it is not a decision based solely on automated processing.`,
            az: `AI tərəfindən hazırlanan suallar, cavab açarları, şəkli çəkilmiş işlərin oxunuşu və qiymətlər səhv ola bilər və nəzərdən keçirilməlidir. AI ilə yoxlama **köməkçi xarakter daşıyır**: müəllim hər nəticəni görür və dəyişə bilər, buna görə də bu, yalnız avtomatlaşdırılmış emala əsaslanan qərar deyil.`,
            ru: `Созданные ИИ вопросы, ключи ответов, распознавание сфотографированных работ и оценки могут содержать ошибки и подлежат проверке. Проверка с помощью ИИ носит **вспомогательный характер**: учитель видит и может изменить любой результат, поэтому это не решение, основанное исключительно на автоматизированной обработке.`,
          },
        },
      ],
    },
    {
      id: "sharing",
      h: {
        en: "7. How we share information",
        az: "7. Məlumatları necə paylaşırıq",
        ru: "7. Как мы передаём информацию",
      },
      blocks: [
        {
          p: {
            en: `We share personal data only as described here:`,
            az: `Fərdi məlumatları yalnız burada təsvir olunan qaydada paylaşırıq:`,
            ru: `Мы передаём персональные данные только так, как описано ниже:`,
          },
        },
        {
          p: {
            en: `**Within the platform, by design.** A test you share can be opened by the students you give the link to; the answers and results go to the teacher who shared it; a published profile is visible to visitors (see section 8); and, where available, a class or organization library is visible to its members and a job application to the organization that posted the job.`,
            az: `**Platforma daxilində, dizayn gərəyi.** Paylaşdığınız testi keçidi verdiyiniz şagirdlər aça bilər; cavablar və nəticələr testi paylaşan müəllimə gedir; açılmış profil ziyarətçilərə görünür (8-ci bölməyə baxın); mövcud olduqda isə sinif və ya qurum kitabxanası onun üzvlərinə, vakansiya müraciəti isə vakansiyanı yerləşdirən quruma görünür.`,
            ru: `**Внутри платформы, по её устройству.** Тест, которым вы поделились, могут открыть ученики, которым вы дали ссылку; ответы и результаты получает учитель, поделившийся тестом; открытый профиль виден посетителям (см. раздел 8); а там, где это доступно, библиотека класса или организации видна её участникам, а заявка на вакансию – организации, разместившей вакансию.`,
          },
        },
        {
          p: {
            en: `**Service providers.** We use providers that process data on our behalf and on our instructions:`,
            az: `**Xidmət provayderləri.** Məlumatları bizim adımızdan və göstərişlərimizlə emal edən provayderlərdən istifadə edirik:`,
            ru: `**Поставщики услуг.** Мы используем поставщиков, которые обрабатывают данные от нашего имени и по нашим указаниям:`,
          },
        },
        {
          ul: [
            {
              en: `**Hetzner** (Germany) – the servers that run ${B}, its database, and the files you upload.`,
              az: `**Hetzner** (Almaniya) – ${B}-ni işlədən serverlər, onun məlumat bazası və yüklədiyiniz fayllar.`,
              ru: `**Hetzner** (Германия) – серверы, на которых работает ${B}, его база данных и загружаемые вами файлы.`,
            },
            {
              en: `**Cloudflare** – nightly backups (R2 storage) and our domain name system.`,
              az: `**Cloudflare** – gecəlik ehtiyat nüsxələr (R2 yaddaşı) və domen adları sistemimiz.`,
              ru: `**Cloudflare** – ночные резервные копии (хранилище R2) и система доменных имён.`,
            },
            {
              en: `**Vercel** – hosting our websites; it also gives us the coarse location used in our site analytics.`,
              az: `**Vercel** – saytlarımızın hostinqi; sayt analitikamızda istifadə olunan təxmini məkanı da o verir.`,
              ru: `**Vercel** – хостинг наших сайтов; он же определяет приблизительное местоположение для нашей аналитики сайта.`,
            },
            {
              en: `**OpenRouter** and the AI model provider it routes to (currently **Google**, Gemini models) – the AI features described in section 6.`,
              az: `**OpenRouter** və onun yönləndirdiyi AI model provayderi (hazırda **Google**, Gemini modelləri) – 6-cı bölmədə təsvir olunan AI funksiyaları.`,
              ru: `**OpenRouter** и поставщик моделей ИИ, к которому он направляет запросы (сейчас **Google**, модели Gemini), – функции ИИ, описанные в разделе 6.`,
            },
            {
              en: `**Resend** – sending our emails.`,
              az: `**Resend** – e-poçtlarımızın göndərilməsi.`,
              ru: `**Resend** – отправка наших писем.`,
            },
            {
              en: `**Google** – "Sign in with Google", if you choose it.`,
              az: `**Google** – seçdiyiniz halda "Google ilə daxil ol".`,
              ru: `**Google** – «Войти через Google», если вы его выбираете.`,
            },
            {
              en: `**Serper** and **Openverse** – picture search for questions; they receive search words only.`,
              az: `**Serper** və **Openverse** – suallar üçün şəkil axtarışı; onlar yalnız axtarış sözlərini alır.`,
              ru: `**Serper** и **Openverse** – поиск картинок для вопросов; они получают только поисковые слова.`,
            },
            {
              en: `**CodeCogs** – drawing math formulas as images for downloaded files; it receives the formula only.`,
              az: `**CodeCogs** – yüklənən fayllar üçün riyazi düsturların şəklə çevrilməsi; o, yalnız düsturu alır.`,
              ru: `**CodeCogs** – отрисовка математических формул в виде изображений для скачиваемых файлов; он получает только формулу.`,
            },
          ],
        },
        {
          p: {
            en: `The math editor loads its fonts from jsDelivr, a public content network, which, like any website, sees your device's IP address.`,
            az: `Riyazi redaktor şriftlərini açıq məzmun şəbəkəsi olan jsDelivr-dən yükləyir; o, hər bir sayt kimi cihazınızın IP ünvanını görür.`,
            ru: `Редактор формул загружает шрифты из jsDelivr – публичной сети доставки контента, которая, как и любой сайт, видит IP-адрес вашего устройства.`,
          },
        },
        {
          p: {
            en: `**Legal and safety.** We may disclose information where required by law, to respond to lawful requests from public authorities, or to protect the rights, safety, and security of our users, the public, or ${B}.`,
            az: `**Hüquqi və təhlükəsizlik səbəbləri.** Qanunla tələb olunduqda, dövlət orqanlarının qanuni sorğularına cavab vermək və ya istifadəçilərimizin, cəmiyyətin və ya ${B}-nin hüquqlarını, təhlükəsizliyini qorumaq üçün məlumatları açıqlaya bilərik.`,
            ru: `**Правовые причины и безопасность.** Мы можем раскрыть информацию, если этого требует закон, для ответа на законные запросы государственных органов или для защиты прав и безопасности наших пользователей, общества или ${B}.`,
          },
        },
        {
          p: {
            en: `**Business transfers.** If ${B} is involved in a merger, acquisition, or sale of assets, your information may be transferred as part of that transaction, subject to this policy.`,
            az: `**Biznesin ötürülməsi.** ${B} birləşmə, satınalma və ya aktivlərin satışında iştirak edərsə, məlumatlarınız bu siyasətə uyğun olaraq həmin əməliyyatın bir hissəsi kimi ötürülə bilər.`,
            ru: `**Передача бизнеса.** Если ${B} участвует в слиянии, поглощении или продаже активов, ваша информация может быть передана в рамках такой сделки в соответствии с настоящей политикой.`,
          },
        },
      ],
    },
    {
      id: "public",
      h: {
        en: "8. Information that is public",
        az: "8. Açıq olan məlumatlar",
        ru: "8. Общедоступная информация",
      },
      blocks: [
        {
          p: {
            en: `Some information is public by design. A teacher profile you open appears in the directory on jabish.az and can be found by search engines: your name, photo, headline, biography, subjects, programmes, city, lesson formats, prices, work experience and certificates, and your CV if you add one. Your contact details are not shown on the page itself: a visitor sees them after tapping "show contact". You can hide your profile at any time. A test shared by link can be opened by anyone who has the link. Please share only what you are comfortable making public, and do not include other people's personal data without their permission.`,
            az: `Bəzi məlumatlar dizayn gərəyi açıqdır. Açdığınız müəllim profili jabish.az-dakı kataloqda görünür və axtarış sistemlərində tapıla bilər: adınız, şəkliniz, başlıq, bioqrafiya, fənlər, proqramlar, şəhər, dərs formatları, qiymətlər, iş təcrübəsi və sertifikatlar, habelə əlavə etsəniz CV-niz. Əlaqə məlumatlarınız səhifənin özündə göstərilmir: ziyarətçi onları "əlaqəni göstər" düyməsinə toxunduqdan sonra görür. Profilinizi istənilən vaxt gizlədə bilərsiniz. Keçid ilə paylaşılan testi keçidi olan hər kəs aça bilər. Xahiş edirik yalnız açıq olmasından narahat olmadığınız məlumatları paylaşın və başqalarının fərdi məlumatlarını onların icazəsi olmadan daxil etməyin.`,
            ru: `Некоторая информация общедоступна по своей природе. Открытый вами профиль учителя отображается в каталоге на jabish.az и может находиться поисковыми системами: ваше имя, фото, заголовок, биография, предметы, программы, город, форматы уроков, цены, опыт работы и сертификаты, а также резюме, если вы его добавите. Ваши контакты на самой странице не показываются: посетитель видит их после нажатия «показать контакты». Вы можете скрыть профиль в любой момент. Тест, которым поделились по ссылке, может открыть любой, у кого есть ссылка. Пожалуйста, делитесь только тем, что готовы сделать общедоступным, и не указывайте персональные данные других людей без их разрешения.`,
          },
        },
      ],
    },
    {
      id: "transfers",
      h: {
        en: "9. International data transfers",
        az: "9. Beynəlxalq məlumat ötürülməsi",
        ru: "9. Международная передача данных",
      },
      blocks: [
        {
          p: {
            en: `Our servers are in Germany (European Union), and some of our providers are in the United States (for example OpenRouter, Google, Vercel, Resend and Cloudflare). This means your personal data is transferred to, and processed in, countries outside the Republic of Azerbaijan. We rely on your consent and on the transfer being necessary to provide the service, and we use providers that are bound by contract to protect the data and to process it only on our instructions.`,
            az: `Serverlərimiz Almaniyada (Avropa İttifaqı) yerləşir, bəzi provayderlərimiz isə Amerika Birləşmiş Ştatlarındadır (məsələn, OpenRouter, Google, Vercel, Resend və Cloudflare). Bu o deməkdir ki, fərdi məlumatlarınız Azərbaycan Respublikasından kənar ölkələrə ötürülür və orada emal olunur. Biz sizin razılığınıza və ötürmənin xidmətin göstərilməsi üçün zəruri olmasına əsaslanırıq və məlumatları qorumaq və yalnız bizim göstərişlərimizlə emal etmək üçün müqavilə ilə bağlı olan provayderlərdən istifadə edirik.`,
            ru: `Наши серверы находятся в Германии (Европейский союз), а некоторые поставщики – в США (например, OpenRouter, Google, Vercel, Resend и Cloudflare). Это означает, что ваши персональные данные передаются и обрабатываются за пределами Азербайджанской Республики. Мы опираемся на ваше согласие и на то, что передача необходима для предоставления сервиса, и используем поставщиков, которые по договору обязаны защищать данные и обрабатывать их только по нашим указаниям.`,
          },
        },
      ],
    },
    {
      id: "retention",
      h: {
        en: "10. How long we keep data",
        az: "10. Məlumatları nə qədər saxlayırıq",
        ru: "10. Сколько мы храним данные",
      },
      blocks: [
        {
          ul: [
            {
              en: `**Your account and content** – for as long as your account is open. When you delete an item, it is removed at once.`,
              az: `**Hesabınız və məzmununuz** – hesabınız açıq olduğu müddətdə. Bir elementi sildikdə o, dərhal silinir.`,
              ru: `**Ваш аккаунт и контент** – пока ваш аккаунт открыт. Удалённый вами элемент удаляется сразу.`,
            },
            {
              en: `**Closing your account** – you can do it yourself at app.jabish.az/delete-account (or Settings → Security). The account is closed at once and everything in it is permanently deleted after 14 days; signing in during those 14 days cancels the deletion. A student's answers in another teacher's results are kept for that teacher without a link to your account.`,
              az: `**Hesabın bağlanması** – bunu özünüz app.jabish.az/delete-account ünvanında (və ya Ayarlar → Təhlükəsizlik) edə bilərsiniz. Hesab dərhal bağlanır və içindəki hər şey 14 gündən sonra birdəfəlik silinir; həmin 14 gün ərzində daxil olmaq silinməni ləğv edir. Şagirdin başqa müəllimin nəticələrindəki cavabları həmin müəllim üçün hesabınızla əlaqəsiz saxlanılır.`,
              ru: `**Закрытие аккаунта** – вы можете сделать это сами на app.jabish.az/delete-account (или «Настройки → Безопасность»). Аккаунт закрывается сразу, а всё в нём безвозвратно удаляется через 14 дней; вход в течение этих 14 дней отменяет удаление. Ответы ученика в результатах другого учителя сохраняются для этого учителя без связи с вашим аккаунтом.`,
            },
            {
              en: `**Test answers and results** – for as long as the teacher keeps the test, or until the teacher's account is deleted.`,
              az: `**Test cavabları və nəticələr** – müəllim testi saxladığı müddətdə və ya müəllimin hesabı silinənədək.`,
              ru: `**Ответы и результаты тестов** – пока учитель хранит тест или до удаления аккаунта учителя.`,
            },
            {
              en: `**Photos of students' work** – deleted automatically after 90 days; the results stay with the teacher.`,
              az: `**Şagird işlərinin şəkilləri** – 90 gündən sonra avtomatik silinir; nəticələr müəllimdə qalır.`,
              ru: `**Фотографии работ учеников** – автоматически удаляются через 90 дней; результаты остаются у учителя.`,
            },
            {
              en: `**Backups** – nightly copies are kept for 30 days and then deleted.`,
              az: `**Ehtiyat nüsxələr** – gecəlik nüsxələr 30 gün saxlanılır, sonra silinir.`,
              ru: `**Резервные копии** – ночные копии хранятся 30 дней, затем удаляются.`,
            },
            {
              en: `**Site analytics** – up to 2 years, in the pseudonymous form described in section 14.`,
              az: `**Sayt analitikası** – 14-cü bölmədə təsvir olunan psevdonim formada 2 ilədək.`,
              ru: `**Аналитика сайта** – до 2 лет, в псевдонимизированном виде, описанном в разделе 14.`,
            },
          ],
        },
        {
          p: {
            en: `We may keep limited records for longer where the law requires it or to resolve a dispute.`,
            az: `Qanun tələb etdikdə və ya mübahisəni həll etmək üçün məhdud qeydləri daha uzun müddət saxlaya bilərik.`,
            ru: `Мы можем хранить ограниченные записи дольше, если этого требует закон или для разрешения спора.`,
          },
        },
      ],
    },
    {
      id: "security",
      h: { en: "11. Security", az: "11. Təhlükəsizlik", ru: "11. Безопасность" },
      blocks: [
        {
          p: {
            en: `We protect personal data with measures appropriate to the risk, including encryption in transit (HTTPS/TLS), storing passwords only in hashed form, a firewall and restricted access to our servers, files that are served only to the people allowed to see them, and backups kept in private storage. No method of transmission or storage is completely secure, so we cannot guarantee absolute security. If we become aware of a personal data breach that affects you, we will act in accordance with applicable law.`,
            az: `Fərdi məlumatları riskə uyğun tədbirlərlə qoruyuruq: ötürülmə zamanı şifrələmə (HTTPS/TLS), parolların yalnız heş formasında saxlanılması, serverlərimizə məhdud giriş və firewall, faylların yalnız onları görməyə icazəsi olanlara göstərilməsi və ehtiyat nüsxələrin qapalı yaddaşda saxlanılması. Heç bir ötürmə və ya saxlama üsulu tam təhlükəsiz deyil, buna görə mütləq təhlükəsizliyə zəmanət verə bilmərik. Sizə təsir edən fərdi məlumat pozuntusundan xəbər tutsaq, tətbiq olunan qanunvericiliyə uyğun hərəkət edəcəyik.`,
            ru: `Мы защищаем персональные данные мерами, соответствующими риску: шифрование при передаче (HTTPS/TLS), хранение паролей только в хешированном виде, межсетевой экран и ограниченный доступ к серверам, выдача файлов только тем, кому разрешено их видеть, и хранение резервных копий в закрытом хранилище. Ни один способ передачи или хранения не является полностью безопасным, поэтому мы не можем гарантировать абсолютную безопасность. Если мы узнаем об утечке персональных данных, которая вас затрагивает, мы будем действовать в соответствии с применимым законодательством.`,
          },
        },
      ],
    },
    {
      id: "children",
      h: {
        en: "12. Children and students",
        az: "12. Uşaqlar və şagirdlər",
        ru: "12. Дети и ученики",
      },
      blocks: [
        {
          p: {
            en: `${B} is made for teachers. Many of the students whose work passes through it are children, and we take their privacy seriously.`,
            az: `${B} müəllimlər üçün yaradılıb. İşləri platformadan keçən şagirdlərin çoxu uşaqdır və biz onların məxfiliyinə ciddi yanaşırıq.`,
            ru: `${B} создан для учителей. Многие ученики, чьи работы проходят через платформу, – дети, и мы серьёзно относимся к их конфиденциальности.`,
          },
        },
        {
          ul: [
            {
              en: `Only teachers can create an account, and you must be at least ${AGE} years old to do so. Students take tests without an account, by entering a name; we ask for nothing else.`,
              az: `Hesabı yalnız müəllimlər yarada bilər və bunun üçün ən azı ${AGE} yaşınız olmalıdır. Şagirdlər testləri hesabsız, sadəcə ad daxil etməklə həll edir; başqa heç nə soruşmuruq.`,
              ru: `Создать аккаунт могут только учителя, и для этого вам должно быть не менее ${AGE} лет. Ученики проходят тесты без аккаунта, просто вводя имя; больше мы ничего не запрашиваем.`,
            },
            {
              en: `A teacher, school, or organization that shares a test with students, photographs their work, or keeps a class list confirms that they are authorized to do so and have any parental or guardian consent their institution or the law requires, and is responsible for telling students and parents about it.`,
              az: `Testi şagirdlərlə paylaşan, onların işlərinin şəklini çəkən və ya sinif siyahısı aparan müəllim, məktəb və ya qurum buna səlahiyyəti olduğunu və təhsil müəssisəsinin və ya qanunun tələb etdiyi valideyn və ya qəyyum razılığının alındığını təsdiq edir və şagirdləri və valideynləri bu barədə məlumatlandırmağa görə məsuliyyət daşıyır.`,
              ru: `Учитель, школа или организация, которые делятся тестом с учениками, фотографируют их работы или ведут список класса, подтверждают, что имеют на это право и получили согласие родителей или опекунов, если его требует учебное заведение или закон, и отвечают за информирование учеников и родителей.`,
            },
            {
              en: `We use student data only to provide the educational features of the platform. We never sell it and never use it for advertising or marketing profiling.`,
              az: `Şagird məlumatlarından yalnız platformanın təhsil funksiyalarını təmin etmək üçün istifadə edirik. Onları heç vaxt satmırıq və reklam və ya marketinq profilləşdirməsi üçün istifadə etmirik.`,
              ru: `Мы используем данные учеников только для работы образовательных функций платформы. Мы никогда их не продаём и не используем для рекламы или маркетингового профилирования.`,
            },
            {
              en: `A parent or guardian can ask us to access, correct, or delete a child's personal data. Because student data is managed by the teacher or school, we may direct the request to them and will assist as needed.`,
              az: `Valideyn və ya qəyyum uşağın fərdi məlumatlarına giriş, onların düzəldilməsi və ya silinməsi üçün bizə müraciət edə bilər. Şagird məlumatları müəllim və ya məktəb tərəfindən idarə olunduğundan, sorğunu onlara yönəldə və lazım olduqda kömək edə bilərik.`,
              ru: `Родитель или опекун может обратиться к нам за доступом к персональным данным ребёнка, их исправлением или удалением. Поскольку данными учеников управляет учитель или школа, мы можем направить запрос им и при необходимости поможем.`,
            },
          ],
        },
      ],
    },
    {
      id: "your-rights",
      h: { en: "13. Your rights", az: "13. Hüquqlarınız", ru: "13. Ваши права" },
      blocks: [
        {
          p: {
            en: `Subject to applicable law, you have the right to be informed about how your data is used, and to access, correct, and delete your data; to object to or ask us to suspend certain processing; to withdraw consent; and to receive a copy of the data you provided. Many of these you can exercise directly in the app – for example, editing your profile, deleting materials, exams, and quizzes, or closing your account. To delete your whole account, go to app.jabish.az/delete-account.`,
            az: `Tətbiq olunan qanunvericilik çərçivəsində məlumatlarınızın necə istifadə olunduğu barədə məlumatlandırılmaq, məlumatlarınıza baxmaq, onları düzəltmək və silmək; müəyyən emala etiraz etmək və ya onun dayandırılmasını tələb etmək; razılığı geri götürmək; və təqdim etdiyiniz məlumatların surətini almaq hüququnuz var. Bunların çoxunu birbaşa tətbiqdə həyata keçirə bilərsiniz – məsələn, profilinizi redaktə etmək, materialları, imtahanları və testləri silmək və ya hesabınızı bağlamaq. Bütün hesabınızı silmək üçün app.jabish.az/delete-account ünvanına keçin.`,
            ru: `С учётом применимого законодательства вы имеете право быть информированными о том, как используются ваши данные, а также получать доступ к ним, исправлять и удалять их; возражать против определённой обработки или требовать её приостановки; отзывать согласие; и получать копию предоставленных вами данных. Многое из этого вы можете сделать прямо в приложении – например, отредактировать профиль, удалить материалы, экзамены и тесты или закрыть аккаунт. Чтобы удалить весь аккаунт, перейдите на app.jabish.az/delete-account.`,
          },
        },
        {
          p: {
            en: `To make a request about your entire account, contact us at [${PRIV}](mailto:${PRIV}). We may need to verify your identity, and we will respond within a reasonable period. If your data was provided by your teacher, school, or organization, you may need to direct the request to them.`,
            az: `Bütün hesabınızla bağlı sorğu üçün bizimlə [${PRIV}](mailto:${PRIV}) ünvanı vasitəsilə əlaqə saxlayın. Kimliyinizi təsdiqləməli ola bilərik və ağlabatan müddət ərzində cavab verəcəyik. Məlumatlarınız müəlliminiz, məktəbiniz və ya qurumunuz tərəfindən təqdim olunubsa, sorğunu onlara yönləndirməli ola bilərsiniz.`,
            ru: `Чтобы направить запрос по всему вашему аккаунту, напишите нам на [${PRIV}](mailto:${PRIV}). Нам может потребоваться подтвердить вашу личность, и мы ответим в разумный срок. Если ваши данные предоставлены вашим учителем, школой или организацией, запрос может потребоваться направить им.`,
          },
        },
        {
          p: {
            en: `If you have a concern we cannot resolve, you may contact the competent data protection authority in the Republic of Azerbaijan (currently within the Ministry of Digital Development and Transport of the Republic of Azerbaijan).`,
            az: `Həll edə bilmədiyimiz bir narahatlığınız varsa, Azərbaycan Respublikasının səlahiyyətli fərdi məlumatların qorunması orqanına (hazırda Azərbaycan Respublikasının Rəqəmsal İnkişaf və Nəqliyyat Nazirliyinin tərkibində) müraciət edə bilərsiniz.`,
            ru: `Если у вас есть претензия, которую мы не можем разрешить, вы можете обратиться в компетентный орган по защите персональных данных Азербайджанской Республики (в настоящее время в структуре Министерства цифрового развития и транспорта Азербайджанской Республики).`,
          },
        },
      ],
    },
    {
      id: "cookies",
      h: {
        en: "14. Cookies and local storage",
        az: "14. Kukilər və lokal yaddaş",
        ru: "14. Файлы cookie и локальное хранилище",
      },
      blocks: [
        {
          p: {
            en: `Apart from the optional analytics cookie described below, we use only the cookies and browser storage needed to run the service: to keep you signed in, to remember your interface language and similar settings, and – on a test – a random device identifier and the answers in progress, so a test survives a reload. We do not use advertising or third-party tracking cookies. You can clear this data in your browser settings, but doing so will sign you out.`,
            az: `Aşağıda təsvir olunan istəyə bağlı analitika kukisi istisna olmaqla, yalnız xidmətin işləməsi üçün lazım olan kukilərdən və brauzer yaddaşından istifadə edirik: sizi sistemdə saxlamaq, interfeys dilini və buna bənzər ayarları yadda saxlamaq, testdə isə – səhifə yenilənəndə test itməsin deyə – təsadüfi cihaz identifikatorunu və yarımçıq cavabları saxlamaq üçün. Reklam və ya üçüncü tərəf izləmə kukilərindən istifadə etmirik. Bu məlumatları brauzer ayarlarında silə bilərsiniz, lakin bu zaman sistemdən çıxmış olacaqsınız.`,
            ru: `Помимо необязательного cookie аналитики, описанного ниже, мы используем только те файлы cookie и хранилище браузера, которые нужны для работы сервиса: чтобы вы оставались в системе, чтобы запоминать язык интерфейса и подобные настройки, а в тесте – случайный идентификатор устройства и ответы в процессе, чтобы тест не терялся при перезагрузке. Мы не используем рекламные или сторонние отслеживающие файлы cookie. Вы можете удалить эти данные в настройках браузера, но тогда вы выйдете из системы.`,
          },
        },
        {
          p: {
            en: `**Site analytics.** We measure how our websites are used with our own privacy-friendly analytics, with no third-party trackers. On each page view our servers receive the page address, the referring page, your browser type, screen size and a coarse location derived from your IP address. If you choose "Accept" in the cookie banner, we also set one optional cookie, \`jb_vid\`, on jabish.az and app.jabish.az: a random ID with no personal data, kept for one year, which lets us count one device as one visitor across both sites. If you choose "Reject", no such cookie is set and we count visits without it. Either way, the ID or your IP address and browser signature are combined with a secret that changes every month into a one-way hash that cannot be traced back to you, and they are not stored in raw form. Your choice is remembered in the \`jb_consent\` cookie; delete your cookies to be asked again. Reports are aggregated and kept for up to two years. Browsers that send the Global Privacy Control signal are not counted and are not asked.`,
            az: `**Sayt analitikası.** Saytlarımızın necə istifadə olunduğunu üçüncü tərəf izləyiciləri olmadan, öz məxfiliyə hörmət edən analitika sistemimizlə ölçürük. Hər səhifə baxışında serverlərimiz səhifənin ünvanını, keçid edilən səhifəni, brauzerinizin növünü, ekran ölçüsünü və IP ünvanınızdan çıxarılan təxmini məkanı alır. Kuki bannerində "Qəbul et" seçsəniz, jabish.az və app.jabish.az üçün bir istəyə bağlı kuki – \`jb_vid\` – da yerləşdiririk: heç bir şəxsi məlumat daşımayan, bir il saxlanılan təsadüfi identifikator; o, bir cihazı hər iki saytda bir ziyarətçi kimi saymağımıza imkan verir. "Rədd et" seçsəniz, belə kuki yerləşdirilmir və ziyarətləri onsuz sayırıq. Hər iki halda identifikator və ya IP ünvanınız və brauzer imzanız hər ay dəyişən gizli açarla birləşdirilərək sizə qaytarıla bilməyən birtərəfli heşə çevrilir və xam şəkildə saxlanılmır. Seçiminiz \`jb_consent\` kukisində yadda saxlanılır; yenidən soruşulmaq üçün kukiləri silin. Hesabatlar ümumiləşdirilir və ən çox iki il saxlanılır. Global Privacy Control siqnalı göndərən brauzerlər sayılmır və onlardan soruşulmur.`,
            ru: `**Аналитика сайта.** Мы измеряем использование наших сайтов собственной аналитикой, уважающей приватность, без сторонних трекеров. При каждом просмотре страницы наши серверы получают адрес страницы, страницу перехода, тип браузера, размер экрана и приблизительное местоположение, определённое по IP-адресу. Если в баннере cookie вы выберете «Принять», мы также устанавливаем один необязательный cookie – \`jb_vid\` – для jabish.az и app.jabish.az: случайный идентификатор без персональных данных, хранящийся один год, который позволяет считать одно устройство одним посетителем на обоих сайтах. Если вы выберете «Отклонить», такой cookie не устанавливается, и мы считаем визиты без него. В обоих случаях идентификатор или ваш IP-адрес и сигнатура браузера объединяются с секретом, меняющимся каждый месяц, в необратимый хеш, который нельзя связать с вами, и в исходном виде не хранятся. Ваш выбор сохраняется в cookie \`jb_consent\`; удалите cookie, чтобы вопрос появился снова. Отчёты агрегируются и хранятся не более двух лет. Браузеры, отправляющие сигнал Global Privacy Control, не учитываются, и им вопрос не показывается.`,
          },
        },
      ],
    },
    {
      id: "changes",
      h: {
        en: "15. Changes to this policy",
        az: "15. Bu siyasətdəki dəyişikliklər",
        ru: "15. Изменения в политике",
      },
      blocks: [
        {
          p: {
            en: `We may update this Privacy Policy from time to time. When we make material changes, we will update the "Last updated" date above and, where appropriate, notify you within the service.`,
            az: `Bu Məxfilik siyasətini vaxtaşırı yeniləyə bilərik. Əhəmiyyətli dəyişikliklər etdikdə yuxarıdakı "Son yenilənmə" tarixini yeniləyəcək və müvafiq hallarda sizi xidmət daxilində məlumatlandıracağıq.`,
            ru: `Мы можем время от времени обновлять настоящую Политику конфиденциальности. При существенных изменениях мы обновим дату «Последнее обновление» выше и при необходимости уведомим вас в сервисе.`,
          },
        },
      ],
    },
    {
      id: "contact",
      h: { en: "16. Contact us", az: "16. Bizimlə əlaqə", ru: "16. Связаться с нами" },
      blocks: [
        {
          p: {
            en: `If you have questions about this Privacy Policy or your data, contact us at [${PRIV}](mailto:${PRIV}).`,
            az: `Bu Məxfilik siyasəti və ya məlumatlarınız barədə suallarınız varsa, bizimlə [${PRIV}](mailto:${PRIV}) ünvanı vasitəsilə əlaqə saxlayın.`,
            ru: `Если у вас есть вопросы о настоящей Политике конфиденциальности или ваших данных, напишите нам на [${PRIV}](mailto:${PRIV}).`,
          },
        },
      ],
    },
  ],
};

export const termsDoc: LegalDocContent = {
  title: { en: "Terms of Use", az: "İstifadə şərtləri", ru: "Условия использования" },
  lead: {
    en: `These Terms of Use ("Terms") form an agreement between you and ${LN} (${B}, "we", "us") and govern your use of the ${B} platform and website. Please also read our [Privacy Policy](/privacy).`,
    az: `Bu İstifadə şərtləri ("Şərtlər") sizinlə ${LN} (${B}, "biz") arasında razılaşma təşkil edir və ${B} platformasından və veb saytından istifadənizi tənzimləyir. Xahiş edirik həmçinin [Məxfilik siyasəti](/privacy) ilə tanış olun.`,
    ru: `Настоящие Условия использования («Условия») образуют соглашение между вами и ${LN} (${B}, «мы») и регулируют использование вами платформы и веб-сайта ${B}. Пожалуйста, ознакомьтесь также с нашей [Политикой конфиденциальности](/privacy).`,
  },
  sections: [
    {
      id: "acceptance",
      h: { en: "1. Acceptance of terms", az: "1. Şərtlərin qəbulu", ru: "1. Принятие условий" },
      blocks: [
        {
          p: {
            en: `By creating an account or using ${B}, you agree to these Terms. If you are using ${B} on behalf of a school or organization, you confirm that you are authorized to accept these Terms on its behalf. If you do not agree, please do not use the service.`,
            az: `Hesab yaratmaqla və ya ${B}-dən istifadə etməklə bu Şərtləri qəbul edirsiniz. ${B}-dən məktəb və ya qurum adından istifadə edirsinizsə, bu Şərtləri onun adından qəbul etməyə səlahiyyətli olduğunuzu təsdiq edirsiniz. Razı deyilsinizsə, xahiş edirik xidmətdən istifadə etməyin.`,
            ru: `Создавая аккаунт или используя ${B}, вы соглашаетесь с настоящими Условиями. Если вы используете ${B} от имени школы или организации, вы подтверждаете, что уполномочены принять эти Условия от её имени. Если вы не согласны, пожалуйста, не пользуйтесь сервисом.`,
          },
        },
      ],
    },
    {
      id: "definitions",
      h: { en: "2. Definitions", az: "2. Anlayışlar", ru: "2. Определения" },
      blocks: [
        {
          ul: [
            {
              en: `**Service** – the ${B} platform, website, and related features.`,
              az: `**Xidmət** – ${B} platforması, veb saytı və əlaqəli funksiyalar.`,
              ru: `**Сервис** – платформа ${B}, веб-сайт и связанные функции.`,
            },
            {
              en: `**User** – anyone who uses the Service, including teachers, students, and organization staff.`,
              az: `**İstifadəçi** – Xidmətdən istifadə edən istənilən şəxs, o cümlədən müəllimlər, şagirdlər və qurum əməkdaşları.`,
              ru: `**Пользователь** – любой, кто использует Сервис, включая учителей, учеников и сотрудников организаций.`,
            },
            {
              en: `**Organization ("qurum")** – a school or institution account and its approved members.`,
              az: `**Qurum** – məktəb və ya təhsil müəssisəsi hesabı və onun təsdiqlənmiş üzvləri.`,
              ru: `**Организация («qurum»)** – аккаунт школы или учреждения и его подтверждённые участники.`,
            },
            {
              en: `**Content** – material you upload and content you generate or edit using the Service, such as materials, exams, questions, answer keys, profiles, and job posts.`,
              az: `**Məzmun** – yüklədiyiniz material və Xidmətdən istifadə etməklə yaratdığınız və ya redaktə etdiyiniz məzmun, məsələn, materiallar, imtahanlar, suallar, cavab açarları, profillər və vakansiya elanları.`,
              ru: `**Контент** – загружаемые вами материалы и контент, который вы создаёте или редактируете с помощью Сервиса, например материалы, экзамены, вопросы, ключи ответов, профили и объявления о вакансиях.`,
            },
          ],
        },
      ],
    },
    {
      id: "eligibility",
      h: {
        en: "3. Eligibility and accounts",
        az: "3. Uyğunluq və hesablar",
        ru: "3. Право на использование и аккаунты",
      },
      blocks: [
        {
          p: {
            en: `You must be able to form a binding contract to use ${B}, and you must be at least ${AGE} years old to create your own account. If you are younger, you may use the Service only through your school or teacher, or with the consent of a parent or legal guardian, as described in our [Privacy Policy](/privacy).`,
            az: `${B}-dən istifadə etmək üçün bağlayıcı müqavilə bağlamaq qabiliyyətinə malik olmalısınız və öz hesabınızı yaratmaq üçün ən azı ${AGE} yaşınız olmalıdır. Daha kiçiksinizsə, Xidmətdən yalnız məktəbiniz və ya müəlliminiz vasitəsilə, yaxud valideyninizin və ya qanuni qəyyumunuzun razılığı ilə [Məxfilik siyasəti](/privacy)-ndə təsvir olunduğu kimi istifadə edə bilərsiniz.`,
            ru: `Чтобы пользоваться ${B}, вы должны быть способны заключить обязывающий договор, и вам должно быть не менее ${AGE} лет для создания собственного аккаунта. Если вы младше, вы можете использовать Сервис только через свою школу или учителя либо с согласия родителя или законного представителя, как описано в нашей [Политике конфиденциальности](/privacy).`,
          },
        },
        {
          p: {
            en: `You are responsible for the accuracy of the information you provide, for keeping your login credentials secure, and for all activity under your account. Notify us promptly if you believe your account has been used without your permission.`,
            az: `Təqdim etdiyiniz məlumatların doğruluğuna, giriş məlumatlarınızın təhlükəsizliyinə və hesabınız altında baş verən bütün fəaliyyətlərə görə məsuliyyət daşıyırsınız. Hesabınızın icazəniz olmadan istifadə edildiyini düşünürsünüzsə, dərhal bizə bildirin.`,
            ru: `Вы отвечаете за достоверность предоставляемой информации, за сохранность своих учётных данных и за все действия в вашем аккаунте. Немедленно уведомите нас, если считаете, что ваш аккаунт использовался без вашего разрешения.`,
          },
        },
      ],
    },
    {
      id: "service",
      h: { en: "4. The service", az: "4. Xidmət", ru: "4. Сервис" },
      blocks: [
        {
          p: {
            en: `${B} helps teachers prepare and check tests. Features include preparing editable tests, homework and materials from a short request or from your own material, with figures, maps and pictures where they help; grounding questions in the official school curriculum; sharing tests with students by link and checking their answers; checking photographed paper tests; downloading tests as PDF or Word; and a public teacher profile in the directory on jabish.az. Some features (such as classes, organizations and the job board) may be available only to some users or not yet at all. We may add, change, or remove features over time.`,
            az: `${B} müəllimlərə test hazırlamağa və yoxlamağa kömək edir. Funksiyalara aşağıdakılar daxildir: qısa sorğu və ya öz materialınız əsasında redaktə oluna bilən test, ev tapşırığı və materialların hazırlanması (lazım olduqda fiqur, xəritə və şəkillərlə); sualların rəsmi məktəb kurikulumuna əsaslanması; testlərin şagirdlərlə keçid vasitəsilə paylaşılması və cavabların yoxlanması; şəkli çəkilmiş kağız testlərin yoxlanması; testlərin PDF və ya Word formatında yüklənməsi; habelə jabish.az-dakı kataloqda açıq müəllim profili. Bəzi funksiyalar (məsələn, siniflər, qurumlar və vakansiya lövhəsi) yalnız bəzi istifadəçilər üçün mövcud ola və ya hələ ümumiyyətlə olmaya bilər. Zaman keçdikcə funksiyaları əlavə edə, dəyişə və ya ləğv edə bilərik.`,
            ru: `${B} помогает учителям готовить и проверять тесты. Среди функций: подготовка редактируемых тестов, домашних заданий и материалов по короткому запросу или по вашему материалу (при необходимости с рисунками, картами и картинками); опора вопросов на официальную школьную программу; отправка тестов ученикам по ссылке и проверка их ответов; проверка сфотографированных бумажных тестов; скачивание тестов в PDF или Word; а также публичный профиль учителя в каталоге на jabish.az. Некоторые функции (например, классы, организации и доска вакансий) могут быть доступны только части пользователей или пока недоступны вовсе. Мы можем добавлять, изменять или убирать функции.`,
          },
        },
      ],
    },
    {
      id: "roles",
      h: {
        en: "5. Roles and responsibilities",
        az: "5. Rollar və məsuliyyətlər",
        ru: "5. Роли и обязанности",
      },
      blocks: [
        {
          ul: [
            {
              en: `**Teachers** are responsible for the material they upload, for reviewing AI-made content before using it with students, and – when they share a test, photograph students' work, or keep a class list – for having the authority and any parental or institutional consent required. The signals shown about how a test was taken (such as switching tabs) are hints, not proof of cheating; please judge them fairly.`,
              az: `**Müəllimlər** yüklədikləri materiala, AI tərəfindən hazırlanmış məzmunu şagirdlərlə istifadə etməzdən əvvəl yoxlamağa, testi paylaşdıqda, şagird işlərinin şəklini çəkdikdə və ya sinif siyahısı apardıqda isə buna səlahiyyətə və tələb olunan valideyn və ya müəssisə razılığına malik olmağa görə məsuliyyət daşıyır. Testin necə həll olunduğuna dair göstərilən siqnallar (məsələn, vərəqlər arasında keçid) köçürmənin sübutu deyil, yalnız ipucudur; xahiş edirik onları ədalətlə qiymətləndirin.`,
              ru: `**Учителя** отвечают за загружаемые материалы, за проверку созданного ИИ контента перед использованием с учениками, а когда делятся тестом, фотографируют работы учеников или ведут список класса – за наличие полномочий и необходимого согласия родителей или учебного заведения. Сигналы о том, как проходил тест (например, переключение вкладок), – это подсказки, а не доказательство списывания; пожалуйста, оценивайте их справедливо.`,
            },
            {
              en: `**Students** agree to take tests honestly and to enter their own name.`,
              az: `**Şagirdlər** testləri dürüst həll etməyə və öz adlarını daxil etməyə razılaşırlar.`,
              ru: `**Ученики** соглашаются проходить тесты честно и указывать своё имя.`,
            },
            {
              en: `**Organizations and their staff**, where available, are responsible for managing their members and for ensuring that job posts and hiring activity are accurate, lawful, and non-discriminatory.`,
              az: `**Qurumlar və onların əməkdaşları** – mövcud olduqda – öz üzvlərinin idarə olunmasına, vakansiya elanlarının və işə qəbul fəaliyyətinin dəqiq, qanuni və ayrı-seçkiliksiz olmasına görə məsuliyyət daşıyır.`,
              ru: `**Организации и их сотрудники** – там, где это доступно, – отвечают за управление своими участниками и за то, чтобы объявления о вакансиях и найм были точными, законными и недискриминационными.`,
            },
          ],
        },
      ],
    },
    {
      id: "your-content",
      h: { en: "6. Your content", az: "6. Sizin məzmununuz", ru: "6. Ваш контент" },
      blocks: [
        {
          p: {
            en: `As between you and ${B}, you retain ownership of the material you upload and the Content you create and edit. You must own or have the rights and permissions needed to upload and process any material you submit, and you are responsible for respecting copyright and licensing terms. Do not upload material, or other people's personal data, that you are not authorized to use.`,
            az: `Sizinlə ${B} arasında yüklədiyiniz materialın və yaratdığınız və redaktə etdiyiniz Məzmunun mülkiyyəti sizdə qalır. Təqdim etdiyiniz istənilən materialı yükləmək və emal etmək üçün lazımi mülkiyyət hüququna, hüquqlara və icazələrə malik olmalısınız və müəllif hüququna və lisenziya şərtlərinə hörmət etməyə görə məsuliyyət daşıyırsınız. İstifadəsinə səlahiyyətiniz olmayan materialı və ya başqalarının şəxsi məlumatlarını yükləməyin.`,
            ru: `В отношениях между вами и ${B} право собственности на загружаемые вами материалы и создаваемый и редактируемый вами Контент остаётся за вами. Вы должны обладать правом собственности либо необходимыми правами и разрешениями для загрузки и обработки любого предоставляемого материала и отвечаете за соблюдение авторских прав и условий лицензий. Не загружайте материалы или персональные данные других людей, которые вы не вправе использовать.`,
          },
        },
        {
          p: {
            en: `You grant us a limited, non-exclusive license to host, store, process, display, and transmit your Content only as needed to operate and provide the Service to you and to the people you share it with (for example, storing files with our providers, sending material to our AI provider to generate questions, and showing a profile you publish in the directory).`,
            az: `Məzmununuzu yalnız Xidməti işlətmək və onu sizə və paylaşdığınız şəxslərə təqdim etmək üçün lazım olduğu qədər yerləşdirmək, saxlamaq, emal etmək, göstərmək və ötürmək üçün bizə məhdud, qeyri-müstəsna lisenziya verirsiniz (məsələn, faylları provayderlərimizdə saxlamaq, sualları yaratmaq üçün materialı AI provayderimizə göndərmək və açdığınız profili kataloqda göstərmək).`,
            ru: `Вы предоставляете нам ограниченную неисключительную лицензию на размещение, хранение, обработку, отображение и передачу вашего Контента только в объёме, необходимом для работы и предоставления Сервиса вам и тем, с кем вы делитесь (например, для хранения файлов у наших поставщиков, отправки материалов нашему поставщику ИИ для генерации вопросов и отображения публикуемого вами профиля в каталоге).`,
          },
        },
      ],
    },
    {
      id: "acceptable-use",
      h: { en: "7. Acceptable use", az: "7. Məqbul istifadə", ru: "7. Допустимое использование" },
      blocks: [
        {
          p: {
            en: `You agree not to:`,
            az: `Aşağıdakıları etməməyə razılıq verirsiniz:`,
            ru: `Вы соглашаетесь не:`,
          },
        },
        {
          ul: [
            {
              en: `Upload unlawful, infringing, harmful, or misleading content, or content you are not authorized to use.`,
              az: `Qanunsuz, hüquq pozan, zərərli və ya çaşdırıcı məzmun, yaxud istifadəsinə səlahiyyətiniz olmayan məzmun yükləmək.`,
              ru: `загружать незаконный, нарушающий права, вредоносный или вводящий в заблуждение контент либо контент, который вы не вправе использовать;`,
            },
            {
              en: `Upload other people's personal data without authority or consent, or use student data for any purpose other than education.`,
              az: `Başqalarının şəxsi məlumatlarını səlahiyyət və ya razılıq olmadan yükləmək, yaxud şagird məlumatlarından təhsildən başqa hər hansı məqsədlə istifadə etmək.`,
              ru: `загружать персональные данные других людей без полномочий или согласия либо использовать данные учеников в любых целях, кроме образовательных;`,
            },
            {
              en: `Harass, impersonate, or misrepresent yourself or your affiliation, or post false job listings or profiles.`,
              az: `Təqib etmək, özünüzü və ya mənsubiyyətinizi başqası kimi təqdim etmək və ya təhrif etmək, yaxud saxta vakansiya elanları və ya profillər yerləşdirmək.`,
              ru: `преследовать, выдавать себя за другого или искажать сведения о себе или своей принадлежности либо размещать ложные вакансии или профили;`,
            },
            {
              en: `Attempt to disrupt, overload, reverse engineer, scrape, or gain unauthorized access to the Service.`,
              az: `Xidməti pozmağa, həddindən artıq yükləməyə, tərs mühəndisliyə, məlumat toplamağa (scraping) və ya icazəsiz girişə cəhd etmək.`,
              ru: `пытаться нарушить работу, перегрузить, подвергнуть обратной разработке, парсить или получить несанкционированный доступ к Сервису;`,
            },
            {
              en: `Resell or redistribute access to the Service without our permission.`,
              az: `İcazəmiz olmadan Xidmətə girişi yenidən satmaq və ya paylamaq.`,
              ru: `перепродавать или распространять доступ к Сервису без нашего разрешения;`,
            },
            {
              en: `Use the Service in a way that violates applicable law or the rights of others.`,
              az: `Xidmətdən tətbiq olunan qanunu və ya başqalarının hüquqlarını pozan şəkildə istifadə etmək.`,
              ru: `использовать Сервис способом, нарушающим применимое право или права других лиц.`,
            },
          ],
        },
      ],
    },
    {
      id: "ai-disclaimer",
      h: {
        en: "8. AI-generated content",
        az: "8. AI tərəfindən yaradılan məzmun",
        ru: "8. Контент, созданный ИИ",
      },
      blocks: [
        {
          p: {
            en: `Questions, answer keys, feedback, grades, and other content produced with AI may contain errors, inaccuracies, or material that is not appropriate for your context. Automated grading is assistive, and a teacher can review and change any result. You are responsible for reviewing and verifying all AI-generated content before relying on it or using it with students. We do not guarantee the accuracy, completeness, or suitability of AI-generated content for any purpose.`,
            az: `AI ilə yaradılan suallar, cavab açarları, rəy, qiymətlər və digər məzmun səhvlər, qeyri-dəqiqliklər və ya kontekstinizə uyğun olmayan material ehtiva edə bilər. Avtomatlaşdırılmış qiymətləndirmə köməkçi xarakter daşıyır və müəllim istənilən nəticəni yoxlaya və dəyişdirə bilər. AI tərəfindən yaradılan bütün məzmuna etibar etməzdən və ya onu şagirdlərlə istifadə etməzdən əvvəl onu yoxlamağa və təsdiqləməyə görə məsuliyyət daşıyırsınız. AI tərəfindən yaradılan məzmunun hər hansı məqsəd üçün dəqiqliyinə, tamlığına və ya uyğunluğuna zəmanət vermirik.`,
            ru: `Вопросы, ключи ответов, отзывы, оценки и иной созданный с помощью ИИ контент могут содержать ошибки, неточности или материал, не подходящий для вашего контекста. Автоматическая проверка носит вспомогательный характер, и учитель может проверить и изменить любой результат. Вы отвечаете за проверку и подтверждение всего созданного ИИ контента, прежде чем полагаться на него или использовать его с учениками. Мы не гарантируем точность, полноту или пригодность созданного ИИ контента для каких-либо целей.`,
          },
        },
        {
          p: {
            en: `To keep questions close to what students study, ${B} draws on the official school textbooks published for the national curriculum. ${B} is an independent service and is not affiliated with or endorsed by the Ministry of Science and Education; the textbooks remain the property of their rights holders.`,
            az: `Sualların şagirdlərin öyrəndiklərinə yaxın olması üçün ${B} milli kurikulum üzrə nəşr olunmuş rəsmi məktəb dərsliklərinə əsaslanır. ${B} müstəqil xidmətdir, Elm və Təhsil Nazirliyi ilə əlaqəli deyil və onun tərəfindən təsdiqlənməyib; dərsliklər onların hüquq sahiblərinə məxsusdur.`,
            ru: `Чтобы вопросы соответствовали тому, что изучают ученики, ${B} опирается на официальные школьные учебники, изданные по национальной программе. ${B} – независимый сервис, не связанный с Министерством науки и образования и не одобренный им; учебники остаются собственностью их правообладателей.`,
          },
        },
      ],
    },
    {
      id: "payments",
      h: {
        en: "9. Credits, plans, and payments",
        az: "9. Kreditlər, planlar və ödənişlər",
        ru: "9. Кредиты, планы и платежи",
      },
      blocks: [
        {
          p: {
            en: `${B} is currently free for teachers, and we do not take payments. Some features may count **credits**, as shown in the app. The first 25 teachers who open a public profile (our "founding teachers") keep free use of the AI tools for life; we will honour this if paid plans are introduced.`,
            az: `${B} hazırda müəllimlər üçün pulsuzdur və biz ödəniş qəbul etmirik. Bəzi funksiyalar tətbiqdə göstərildiyi kimi **kredit** hesablaya bilər. Açıq profilini açan ilk 25 müəllim ("ilk müəllimlər") AI alətlərindən ömürlük pulsuz istifadə hüququnu saxlayır; ödənişli planlar təqdim olunsa belə, buna əməl edəcəyik.`,
            ru: `${B} сейчас бесплатен для учителей, и мы не принимаем платежи. Некоторые функции могут учитывать **кредиты**, как показано в приложении. Первые 25 учителей, открывших публичный профиль («первые учителя»), сохраняют бесплатное использование инструментов ИИ навсегда; мы будем соблюдать это и при появлении платных планов.`,
          },
        },
        {
          p: {
            en: `If we introduce paid features, we will announce the prices in advance, nothing will be charged without your clear agreement, and payments will be handled by a payment provider under its own terms. Paid digital services that are made available immediately are generally non-refundable once used, except where the law requires a refund; your mandatory consumer rights are not affected.`,
            az: `Ödənişli funksiyalar təqdim etsək, qiymətləri əvvəlcədən elan edəcəyik, açıq razılığınız olmadan heç bir ödəniş tutulmayacaq və ödənişlər ödəniş provayderi tərəfindən onun öz şərtləri əsasında aparılacaq. Dərhal təqdim olunan ödənişli rəqəmsal xidmətlər istifadə edildikdən sonra, qanunun geri qaytarma tələb etdiyi hallar istisna olmaqla, bir qayda olaraq geri qaytarılmır; istehlakçı kimi məcburi hüquqlarınıza bu təsir etmir.`,
            ru: `Если мы введём платные функции, мы заранее объявим цены, ничего не будет списано без вашего явного согласия, а платежи будет обрабатывать платёжный провайдер на своих условиях. Платные цифровые услуги, предоставляемые сразу, после использования, как правило, не возвращаются, кроме случаев, когда возврат требует закон; ваши обязательные права потребителя при этом не затрагиваются.`,
          },
        },
      ],
    },
    {
      id: "jobs",
      h: { en: "10. Job board", az: "10. Vakansiya lövhəsi", ru: "10. Доска вакансий" },
      blocks: [
        {
          p: {
            en: `Organizations and authorized users may post teaching positions, and teachers may apply. When you apply, your selected profile information and CV are shared with the organization that posted the job. Job posts must be genuine, lawful, and non-discriminatory. ${B} is not a party to any employment relationship, does not verify posts, applicants, or organizations, and does not guarantee any hiring outcome. You are responsible for your own hiring and application decisions.`,
            az: `Qurumlar və səlahiyyətli istifadəçilər müəllim vakansiyaları yerləşdirə bilər, müəllimlər isə müraciət edə bilər. Müraciət etdiyiniz zaman seçdiyiniz profil məlumatları və CV vakansiyanı yerləşdirən quruma ötürülür. Vakansiya elanları həqiqi, qanuni və ayrı-seçkiliyə yol verməyən olmalıdır. ${B} heç bir əmək münasibətinin tərəfi deyil, elanları, müraciət edənləri və ya qurumları yoxlamır və heç bir işə qəbul nəticəsinə zəmanət vermir. İşə qəbul və müraciət qərarlarınıza görə özünüz məsuliyyət daşıyırsınız.`,
            ru: `Организации и уполномоченные пользователи могут размещать преподавательские вакансии, а учителя – откликаться. Когда вы откликаетесь, выбранные вами данные профиля и резюме передаются организации, разместившей вакансию. Объявления о вакансиях должны быть подлинными, законными и недискриминационными. ${B} не является стороной каких-либо трудовых отношений, не проверяет объявления, кандидатов или организации и не гарантирует какой-либо результат найма. Вы сами отвечаете за свои решения о найме и отклике.`,
          },
        },
      ],
    },
    {
      id: "profiles",
      h: {
        en: "11. Public profiles and directory",
        az: "11. Açıq profillər və kataloq",
        ru: "11. Публичные профили и каталог",
      },
      blocks: [
        {
          p: {
            en: `If you open a teacher profile, it appears in the public directory on jabish.az and can be seen by anyone; your contact details are shown to visitors who tap "show contact". Keep your profile accurate and up to date – the subjects, prices and experience you list must be true. We may hide a profile that is incomplete, misleading, or breaks these Terms. We may organize, rank, or feature profiles; any featured or premium placement affects visibility only and does not guarantee students or any other result. ${B} only shows the listing: lessons and any payment for them are agreed directly between the teacher and the student or parent, and ${B} is not a party to that arrangement.`,
            az: `Müəllim profili açsanız, o, jabish.az-dakı açıq kataloqda görünür və hər kəs tərəfindən baxıla bilər; əlaqə məlumatlarınız "əlaqəni göstər" düyməsinə toxunan ziyarətçilərə göstərilir. Profilinizi dəqiq və aktual saxlayın – göstərdiyiniz fənlər, qiymətlər və təcrübə doğru olmalıdır. Natamam, yanıldıcı və ya bu Şərtləri pozan profili gizlədə bilərik. Profilləri sıralaya, təşkil edə və ya önə çıxara bilərik; istənilən önə çıxarma və ya premium yerləşdirmə yalnız görünürlüyə təsir edir və şagird və ya başqa nəticəyə zəmanət vermir. ${B} yalnız elanı göstərir: dərslər və onlara görə ödəniş müəllimlə şagird və ya valideyn arasında birbaşa razılaşdırılır və ${B} bu razılaşmanın tərəfi deyil.`,
            ru: `Если вы открываете профиль учителя, он отображается в публичном каталоге на jabish.az и доступен всем; ваши контакты показываются посетителям, которые нажимают «показать контакты». Поддерживайте профиль точным и актуальным – указанные предметы, цены и опыт должны соответствовать действительности. Мы можем скрыть неполный, вводящий в заблуждение или нарушающий настоящие Условия профиль. Мы можем упорядочивать, ранжировать или выделять профили; любое выделение или премиум-размещение влияет только на видимость и не гарантирует учеников или иной результат. ${B} лишь показывает объявление: уроки и оплата за них согласуются напрямую между учителем и учеником или родителем, и ${B} не является стороной этой договорённости.`,
          },
        },
      ],
    },
    {
      id: "ip",
      h: { en: "12. Intellectual property", az: "12. Əqli mülkiyyət", ru: "12. Интеллектуальная собственность" },
      blocks: [
        {
          p: {
            en: `${B} owns the Service itself, including its software, design, and branding. We do not claim ownership of your Content. If you send us feedback or suggestions, you grant us permission to use them to improve the Service without obligation to you.`,
            az: `${B} Xidmətin özünə, o cümlədən proqram təminatına, dizaynına və brendinə malikdir. Məzmununuza mülkiyyət iddia etmirik. Bizə rəy və ya təkliflər göndərsəniz, onları Xidməti təkmilləşdirmək üçün sizə qarşı heç bir öhdəlik olmadan istifadə etməyə icazə verirsiniz.`,
            ru: `${B} владеет самим Сервисом, включая его программное обеспечение, дизайн и брендинг. Мы не претендуем на право собственности на ваш Контент. Если вы направляете нам отзывы или предложения, вы разрешаете нам использовать их для улучшения Сервиса без каких-либо обязательств перед вами.`,
          },
        },
      ],
    },
    {
      id: "third-parties",
      h: {
        en: "13. Third-party services",
        az: "13. Üçüncü tərəf xidmətləri",
        ru: "13. Сторонние сервисы",
      },
      blocks: [
        {
          p: {
            en: `The Service relies on third-party providers (for example for hosting, AI processing, email, sign-in with Google, and picture search – see our [Privacy Policy](/privacy)), and it may link to third-party websites and apps such as WhatsApp or Telegram. Your use of those services may be subject to their own terms, and we are not responsible for third-party content or practices.`,
            az: `Xidmət üçüncü tərəf provayderlərinə əsaslanır (məsələn, hostinq, AI emalı, e-poçt, Google ilə giriş və şəkil axtarışı üçün – [Məxfilik siyasətimizə](/privacy) baxın) və WhatsApp və ya Telegram kimi üçüncü tərəf sayt və tətbiqlərinə keçidlər ehtiva edə bilər. Həmin xidmətlərdən istifadəniz onların öz şərtlərinə tabe ola bilər və biz üçüncü tərəflərin məzmununa və ya fəaliyyətinə görə məsuliyyət daşımırıq.`,
            ru: `Сервис использует сторонних поставщиков (например, для хостинга, обработки ИИ, электронной почты, входа через Google и поиска картинок – см. нашу [Политику конфиденциальности](/privacy)) и может содержать ссылки на сторонние сайты и приложения, такие как WhatsApp или Telegram. Использование этих сервисов может регулироваться их собственными условиями, и мы не отвечаем за сторонний контент или практики.`,
          },
        },
      ],
    },
    {
      id: "privacy",
      h: { en: "14. Privacy", az: "14. Məxfilik", ru: "14. Конфиденциальность" },
      blocks: [
        {
          p: {
            en: `Our [Privacy Policy](/privacy) explains how we handle personal data and forms part of these Terms.`,
            az: `[Məxfilik siyasəti](/privacy) fərdi məlumatları necə emal etdiyimizi izah edir və bu Şərtlərin bir hissəsini təşkil edir.`,
            ru: `Наша [Политика конфиденциальности](/privacy) объясняет, как мы обращаемся с персональными данными, и является частью настоящих Условий.`,
          },
        },
      ],
    },
    {
      id: "termination",
      h: {
        en: "15. Suspension and termination",
        az: "15. Dayandırma və ləğv",
        ru: "15. Приостановка и прекращение",
      },
      blocks: [
        {
          p: {
            en: `You may stop using ${B} and close your account at any time. We may suspend or terminate your access if you violate these Terms, if required by law, or if your use could harm ${B} or other users. On termination, your right to use the Service ends, and we handle your data as described in the Privacy Policy.`,
            az: `İstənilən vaxt ${B}-dən istifadəni dayandıra və hesabınızı bağlaya bilərsiniz. Bu Şərtləri pozsanız, qanun tələb etdikdə və ya istifadəniz ${B}-ə və ya digər istifadəçilərə zərər verə bilərsə, girişinizi dayandıra və ya ləğv edə bilərik. Ləğv edildikdən sonra Xidmətdən istifadə hüququnuz sona çatır və məlumatlarınızı Məxfilik siyasətində təsvir olunduğu kimi emal edirik.`,
            ru: `Вы можете в любое время прекратить использование ${B} и закрыть аккаунт. Мы можем приостановить или прекратить ваш доступ, если вы нарушаете настоящие Условия, если это требуется по закону или если ваше использование может нанести вред ${B} или другим пользователям. После прекращения ваше право на использование Сервиса заканчивается, и мы обращаемся с вашими данными так, как описано в Политике конфиденциальности.`,
          },
        },
      ],
    },
    {
      id: "disclaimers",
      h: { en: "16. Disclaimers", az: "16. Zəmanətlərdən imtina", ru: "16. Отказ от гарантий" },
      blocks: [
        {
          p: {
            en: `The Service is provided "as is" and "as available" without warranties of any kind, whether express or implied, to the fullest extent permitted by law. We do not warrant that the Service will be uninterrupted, error-free, or secure, or that content will be accurate.`,
            az: `Xidmət qanunla icazə verilən ən geniş həcmdə "olduğu kimi" və "mövcud olduğu kimi", açıq və ya nəzərdə tutulan hər hansı zəmanət olmadan təqdim olunur. Xidmətin fasiləsiz, səhvsiz və ya təhlükəsiz olacağına, yaxud məzmunun dəqiq olacağına zəmanət vermirik.`,
            ru: `Сервис предоставляется «как есть» и «по мере доступности» без каких-либо гарантий, явных или подразумеваемых, в максимально допустимой законом степени. Мы не гарантируем, что Сервис будет бесперебойным, безошибочным или безопасным, а контент – точным.`,
          },
        },
      ],
    },
    {
      id: "liability",
      h: {
        en: "17. Limitation of liability",
        az: "17. Məsuliyyətin məhdudlaşdırılması",
        ru: "17. Ограничение ответственности",
      },
      blocks: [
        {
          p: {
            en: `To the fullest extent permitted by law, ${B} is not liable for any indirect, incidental, special, or consequential damages, or for any loss of data, profits, or goodwill, arising from your use of the Service. Our total liability for any claim relating to the Service is limited to the amount you paid us, if any, for the Service in the three months before the event giving rise to the claim. Nothing in these Terms limits liability that cannot be limited under applicable law.`,
            az: `Qanunla icazə verilən ən geniş həcmdə ${B} Xidmətdən istifadənizdən yaranan hər hansı dolayı, təsadüfi, xüsusi və ya nəticə etibarı ilə dəyən zərərə, yaxud məlumat, mənfəət və ya işgüzar nüfuz itkisinə görə məsuliyyət daşımır. Xidmətlə bağlı hər hansı iddia üzrə ümumi məsuliyyətimiz iddiaya səbəb olan hadisədən əvvəlki üç ay ərzində Xidmət üçün bizə ödədiyiniz məbləğlə (əgər varsa) məhdudlaşır. Bu Şərtlərdə heç nə tətbiq olunan qanunla məhdudlaşdırıla bilməyən məsuliyyəti məhdudlaşdırmır.`,
            ru: `В максимально допустимой законом степени ${B} не несёт ответственности за любые косвенные, случайные, специальные или последующие убытки, а также за любую потерю данных, прибыли или деловой репутации, возникающие из вашего использования Сервиса. Наша совокупная ответственность по любому требованию, связанному с Сервисом, ограничена суммой, которую вы уплатили нам за Сервис (если уплачивали) за три месяца до события, послужившего основанием требования. Ничто в настоящих Условиях не ограничивает ответственность, которую нельзя ограничить по применимому праву.`,
          },
        },
      ],
    },
    {
      id: "indemnity",
      h: { en: "18. Indemnification", az: "18. Zərərin ödənilməsi", ru: "18. Возмещение ущерба" },
      blocks: [
        {
          p: {
            en: `You agree to indemnify and hold ${B} harmless from claims, losses, and expenses arising out of your Content, your use of the Service, or your violation of these Terms or of any law or third-party right.`,
            az: `Məzmununuzdan, Xidmətdən istifadənizdən və ya bu Şərtləri, yaxud hər hansı qanunu və ya üçüncü tərəf hüququnu pozmanızdan yaranan iddialar, itkilər və xərclər üçün ${B}-i zərərsizləşdirməyə və məsuliyyətdən azad etməyə razılıq verirsiniz.`,
            ru: `Вы соглашаетесь возместить ${B} убытки и оградить его от претензий, потерь и расходов, возникающих из вашего Контента, использования вами Сервиса или нарушения вами настоящих Условий либо любого закона или права третьих лиц.`,
          },
        },
      ],
    },
    {
      id: "changes",
      h: {
        en: "19. Changes to the service and terms",
        az: "19. Xidmət və şərtlərdəki dəyişikliklər",
        ru: "19. Изменения сервиса и условий",
      },
      blocks: [
        {
          p: {
            en: `We may update these Terms from time to time. When we make material changes, we will update the "Last updated" date above and, where appropriate, notify you within the service. Your continued use after the changes take effect means you accept the updated Terms.`,
            az: `Bu Şərtləri vaxtaşırı yeniləyə bilərik. Əhəmiyyətli dəyişikliklər etdikdə yuxarıdakı "Son yenilənmə" tarixini yeniləyəcək və müvafiq hallarda sizi xidmət daxilində məlumatlandıracağıq. Dəyişikliklər qüvvəyə mindikdən sonra istifadəni davam etdirməyiniz yenilənmiş Şərtləri qəbul etdiyiniz anlamına gəlir.`,
            ru: `Мы можем время от времени обновлять настоящие Условия. При существенных изменениях мы обновим дату «Последнее обновление» выше и при необходимости уведомим вас в сервисе. Продолжение использования после вступления изменений в силу означает, что вы принимаете обновлённые Условия.`,
          },
        },
      ],
    },
    {
      id: "governing-law",
      h: {
        en: "20. Governing law and jurisdiction",
        az: "20. Tətbiq olunan hüquq və yurisdiksiya",
        ru: "20. Применимое право и юрисдикция",
      },
      blocks: [
        {
          p: {
            en: `These Terms are governed by the laws of the Republic of Azerbaijan. The courts of Baku have jurisdiction over any dispute arising from or relating to these Terms or the Service, without prejudice to any mandatory consumer-protection rights you have in your place of residence.`,
            az: `Bu Şərtlər Azərbaycan Respublikasının qanunvericiliyi ilə tənzimlənir. Bu Şərtlərdən və ya Xidmətdən yaranan, yaxud onlarla bağlı hər hansı mübahisə üzrə Bakı məhkəmələri yurisdiksiyaya malikdir; bu, yaşadığınız yerdə malik olduğunuz məcburi istehlakçı hüquqlarına xələl gətirmir.`,
            ru: `Настоящие Условия регулируются законодательством Азербайджанской Республики. Суды города Баку обладают юрисдикцией в отношении любого спора, возникающего из настоящих Условий или Сервиса либо связанного с ними, без ущерба для обязательных прав потребителя по месту вашего жительства.`,
          },
        },
      ],
    },
    {
      id: "misc",
      h: { en: "21. General", az: "21. Ümumi müddəalar", ru: "21. Общие положения" },
      blocks: [
        {
          p: {
            en: `These Terms, together with the Privacy Policy, are the entire agreement between you and ${B} regarding the Service. If any provision is found unenforceable, the rest remains in effect. Our failure to enforce a provision is not a waiver. You may not assign these Terms without our consent; we may assign them in connection with a merger, acquisition, or sale of assets. We are not liable for delays or failures caused by events beyond our reasonable control. These Terms are written in English; if we provide a translation and there is a conflict, the English version governs unless applicable law requires otherwise.`,
            az: `Bu Şərtlər Məxfilik siyasəti ilə birlikdə Xidmətlə bağlı sizinlə ${B} arasında tam razılaşmadır. Hər hansı müddəa icra edilə bilməz sayılarsa, qalan hissə qüvvədə qalır. Hər hansı müddəanı icra etməməyimiz ondan imtina demək deyil. Bu Şərtləri razılığımız olmadan başqasına ötürə bilməzsiniz; biz onları birləşmə, satınalma və ya aktivlərin satışı ilə bağlı ötürə bilərik. Ağlabatan nəzarətimizdən kənar hadisələrin yaratdığı gecikmələrə və ya uğursuzluqlara görə məsuliyyət daşımırıq. Bu Şərtlər ingilis dilində tərtib olunub; tərcümə təqdim etsək və ziddiyyət olarsa, tətbiq olunan qanun başqa cür tələb etmədikcə ingilis dilindəki versiya əsas götürülür.`,
            ru: `Настоящие Условия вместе с Политикой конфиденциальности составляют полное соглашение между вами и ${B} в отношении Сервиса. Если какое-либо положение будет признано неисполнимым, остальные сохраняют силу. Неприменение нами какого-либо положения не является отказом от него. Вы не можете передавать настоящие Условия без нашего согласия; мы можем передать их в связи со слиянием, приобретением или продажей активов. Мы не несём ответственности за задержки или сбои, вызванные обстоятельствами вне нашего разумного контроля. Настоящие Условия составлены на английском языке; если мы предоставим перевод и возникнет противоречие, преимущественную силу имеет английская версия, если иное не требуется применимым правом.`,
          },
        },
      ],
    },
    {
      id: "contact",
      h: { en: "22. Contact us", az: "22. Bizimlə əlaqə", ru: "22. Связаться с нами" },
      blocks: [
        {
          p: {
            en: `If you have questions about these Terms, contact us at [${GEN}](mailto:${GEN}).`,
            az: `Bu Şərtlər barədə suallarınız varsa, bizimlə [${GEN}](mailto:${GEN}) ünvanı vasitəsilə əlaqə saxlayın.`,
            ru: `Если у вас есть вопросы по настоящим Условиям, напишите нам на [${GEN}](mailto:${GEN}).`,
          },
        },
      ],
    },
  ],
};
