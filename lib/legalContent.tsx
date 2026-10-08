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
              en: `**Teachers** create accounts, generate and store educational content, manage classes and students, publish a public profile, and apply to jobs.`,
              az: `**Müəllimlər** hesab yaradır, tədris məzmunu hazırlayır və saxlayır, sinifləri və şagirdləri idarə edir, açıq profil dərc edir və vakansiyalara müraciət edir.`,
              ru: `**Учителя** создают аккаунты, создают и хранят учебные материалы, управляют классами и учениками, публикуют публичный профиль и откликаются на вакансии.`,
            },
            {
              en: `**Students** take part in classes, submit homework and quizzes, and may have their own account or be added to a teacher's roster.`,
              az: `**Şagirdlər** siniflərdə iştirak edir, ev tapşırıqlarını və testləri təqdim edir və öz hesabına malik ola bilər və ya müəllimin siyahısına əlavə oluna bilər.`,
              ru: `**Ученики** участвуют в классах, сдают домашние задания и тесты и могут иметь собственный аккаунт или быть добавленными в список учеников учителя.`,
            },
            {
              en: `**Organizations ("qurums") and their staff** manage members, share a library, post jobs, and review applications.`,
              az: `**Qurumlar və onların əməkdaşları** üzvləri idarə edir, kitabxananı paylaşır, vakansiyalar yerləşdirir və müraciətləri nəzərdən keçirir.`,
              ru: `**Организации («qurum») и их сотрудники** управляют участниками, ведут общую библиотеку, размещают вакансии и рассматривают заявки.`,
            },
            {
              en: `**Visitors** browse public pages such as the teacher directory, job board, and shared quizzes.`,
              az: `**Ziyarətçilər** müəllim kataloqu, vakansiya lövhəsi və paylaşılan testlər kimi açıq səhifələrə baxır.`,
              ru: `**Посетители** просматривают публичные страницы, такие как каталог учителей, доска вакансий и общедоступные тесты.`,
            },
          ],
        },
        {
          p: {
            en: `When a teacher, school, or organization uploads or manages information about other people (for example, adding students to a class roster, sharing a quiz, or reviewing job applications), that teacher, school, or organization decides how that information is used and is responsible for having any consents required. In those cases we process the data on their behalf, and requests about it may need to be directed to them. We will help where we can.`,
            az: `Müəllim, məktəb və ya qurum başqa şəxslər haqqında məlumat yüklədikdə və ya idarə etdikdə (məsələn, şagirdləri sinif siyahısına əlavə etmək, test paylaşmaq və ya vakansiya müraciətlərini nəzərdən keçirmək), həmin məlumatın necə istifadə olunacağını həmin müəllim, məktəb və ya qurum müəyyən edir və tələb olunan razılıqların alınmasına görə məsuliyyət daşıyır. Belə hallarda biz məlumatları onların adından emal edirik və bununla bağlı sorğular onlara yönəldilməli ola bilər. Bacardığımız yerdə kömək edəcəyik.`,
            ru: `Когда учитель, школа или организация загружает информацию о других людях или управляет ею (например, добавляет учеников в список класса, делится тестом или рассматривает заявки на вакансии), именно этот учитель, школа или организация определяет, как используется эта информация, и отвечает за получение необходимых согласий. В таких случаях мы обрабатываем данные по их поручению, и запросы об этих данных может потребоваться направлять им. Мы поможем, насколько это возможно.`,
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
              en: `**Account information.** Your name, email address, role (teacher, student, or organization staff), password (stored only in hashed form), and, where you provide them, your school or organization name.`,
              az: `**Hesab məlumatları.** Adınız, e-poçt ünvanınız, rolunuz (müəllim, şagird və ya qurum əməkdaşı), parolunuz (yalnız heş formasında saxlanılır) və təqdim etdiyiniz halda məktəb və ya qurumunuzun adı.`,
              ru: `**Данные аккаунта.** Ваше имя, адрес электронной почты, роль (учитель, ученик или сотрудник организации), пароль (хранится только в хешированном виде) и, если вы их указываете, название вашей школы или организации.`,
            },
            {
              en: `**Teacher profile and CV.** If you build a public profile, the headline, biography, subjects, location, profile photo, and any CV/résumé file you upload. A CV you upload can be viewed and downloaded by organizations you apply to.`,
              az: `**Müəllim profili və CV.** Açıq profil yaratdığınız halda: başlıq, bioqrafiya, fənlər, məkan, profil şəkli və yüklədiyiniz CV/tərcümeyi-hal faylı. Yüklədiyiniz CV müraciət etdiyiniz qurumlar tərəfindən baxıla və yüklənə bilər.`,
              ru: `**Профиль учителя и резюме.** Если вы создаёте публичный профиль – заголовок, биография, предметы, местоположение, фотография профиля и загруженный вами файл резюме (CV). Загруженное резюме могут просматривать и скачивать организации, в которые вы подаёте заявку.`,
            },
            {
              en: `**Roster and student information.** Teachers may add students to a roster, including a student's name, email, phone number, and notes, and may create classes that students join with a code.`,
              az: `**Siyahı və şagird məlumatları.** Müəllimlər şagirdləri siyahıya əlavə edə bilər – şagirdin adı, e-poçtu, telefon nömrəsi və qeydlər daxil olmaqla – və şagirdlərin kodla qoşulduğu siniflər yarada bilər.`,
              ru: `**Список и данные учеников.** Учителя могут добавлять учеников в список – включая имя, электронную почту, номер телефона и заметки – и создавать классы, к которым ученики присоединяются по коду.`,
            },
            {
              en: `**Educational content.** The teaching materials you upload (photos, PDFs, slides, documents, or text), the exams, questions, answer keys, and materials generated or edited on the platform, and items shared to a class or an organization library.`,
              az: `**Tədris məzmunu.** Yüklədiyiniz tədris materialları (şəkillər, PDF-lər, slaydlar, sənədlər və ya mətn), platformada yaradılan və ya redaktə edilən imtahanlar, suallar, cavab açarları və materiallar, habelə sinfə və ya qurum kitabxanasına paylaşılan elementlər.`,
              ru: `**Учебный контент.** Загружаемые вами учебные материалы (фотографии, PDF, слайды, документы или текст), созданные или отредактированные на платформе экзамены, вопросы, ключи ответов и материалы, а также элементы, которыми вы делитесь с классом или библиотекой организации.`,
            },
            {
              en: `**Homework and quiz submissions.** Answers, scores, and any AI-assisted feedback and grades. A quiz shared by link can be taken without an account; in that case the student submits a name and their answers.`,
              az: `**Ev tapşırığı və test cavabları.** Cavablar, ballar və AI-nin köməyi ilə verilən rəy və qiymətlər. Keçid ilə paylaşılan test hesab olmadan həll edilə bilər; bu halda şagird ad və cavablarını təqdim edir.`,
              ru: `**Ответы на домашние задания и тесты.** Ответы, баллы и любые отзывы и оценки, сформированные с помощью ИИ. Тест, которым поделились по ссылке, можно пройти без аккаунта; в этом случае ученик указывает имя и свои ответы.`,
            },
            {
              en: `**Organization data.** Membership, roles, approval status, and the organization's profile, logo, and location.`,
              az: `**Qurum məlumatları.** Üzvlük, rollar, təsdiq statusu, habelə qurumun profili, loqosu və məkanı.`,
              ru: `**Данные организации.** Членство, роли, статус подтверждения, а также профиль, логотип и местоположение организации.`,
            },
            {
              en: `**Jobs and applications.** Job posts and, when you apply, your application (cover message and status) together with the profile and CV you have chosen to share.`,
              az: `**Vakansiyalar və müraciətlər.** Vakansiya elanları və müraciət etdiyiniz zaman müraciətiniz (müşayiət mesajı və status), habelə paylaşmağı seçdiyiniz profil və CV.`,
              ru: `**Вакансии и заявки.** Объявления о вакансиях и – когда вы откликаетесь – ваша заявка (сопроводительное сообщение и статус) вместе с профилем и резюме, которыми вы решили поделиться.`,
            },
            {
              en: `**Transaction records.** Records of paid features you obtain (such as premium placement or an organization plan), including the amount in AZN, the purpose, and the date. We do not collect or store payment card details.`,
              az: `**Ödəniş qeydləri.** Əldə etdiyiniz ödənişli funksiyaların (məsələn, premium yerləşdirmə və ya qurum planı) qeydləri – AZN ilə məbləğ, məqsəd və tarix daxil olmaqla. Biz ödəniş kartı məlumatlarını toplamır və saxlamırıq.`,
              ru: `**Записи об операциях.** Записи о приобретённых вами платных функциях (например, премиум-размещение или план организации), включая сумму в AZN, назначение и дату. Мы не собираем и не храним данные платёжных карт.`,
            },
            {
              en: `**Usage and technical data.** Log records, IP address, device and browser information, your credit balance, and activity timestamps that we need to operate, secure, and support the service.`,
              az: `**İstifadə və texniki məlumatlar.** Xidməti işlətmək, qorumaq və dəstəkləmək üçün lazım olan jurnal qeydləri, IP ünvanı, cihaz və brauzer məlumatları, kredit balansınız və fəaliyyət vaxt möhürləri.`,
              ru: `**Данные об использовании и технические данные.** Журналы, IP-адрес, сведения об устройстве и браузере, ваш баланс кредитов и отметки времени действий, которые необходимы для работы, защиты и поддержки сервиса.`,
            },
            {
              en: `**Communications.** Messages you send us, for example support requests.`,
              az: `**Yazışmalar.** Bizə göndərdiyiniz mesajlar, məsələn, dəstək sorğuları.`,
              ru: `**Обращения.** Сообщения, которые вы нам направляете, например запросы в поддержку.`,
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
              en: `Provide the platform – generate exams and homework, grade quizzes, and store your content so you can edit, export, and reuse it.`,
              az: `Platformanı təmin etmək – imtahan və ev tapşırıqları yaratmaq, testləri qiymətləndirmək və məzmununuzu saxlamaq ki, onu redaktə edə, ixrac edə və yenidən istifadə edə biləsiniz.`,
              ru: `предоставлять платформу – создавать экзамены и домашние задания, проверять тесты и хранить ваш контент, чтобы вы могли его редактировать, экспортировать и повторно использовать;`,
            },
            {
              en: `Run classes, rosters, calendars, and organization libraries.`,
              az: `Sinifləri, şagird siyahılarını, təqvimləri və qurum kitabxanalarını işlətmək.`,
              ru: `обеспечивать работу классов, списков учеников, календарей и библиотек организаций;`,
            },
            {
              en: `Publish teacher profiles in the directory and operate the job board and applications, where you choose to use those features.`,
              az: `Bu funksiyalardan istifadə etməyi seçdiyiniz halda müəllim profillərini kataloqda dərc etmək və vakansiya lövhəsi ilə müraciətləri işlətmək.`,
              ru: `публиковать профили учителей в каталоге и обеспечивать работу доски вакансий и заявок, если вы решите пользоваться этими функциями;`,
            },
            {
              en: `Maintain your account, track your credit balance, and record transactions for accounting.`,
              az: `Hesabınızı saxlamaq, kredit balansınızı izləmək və mühasibat üçün əməliyyatları qeyd etmək.`,
              ru: `вести ваш аккаунт, отслеживать баланс кредитов и фиксировать операции для бухгалтерского учёта;`,
            },
            {
              en: `Communicate with you about your account, security, and support.`,
              az: `Hesabınız, təhlükəsizlik və dəstək barədə sizinlə əlaqə saxlamaq.`,
              ru: `связываться с вами по вопросам аккаунта, безопасности и поддержки;`,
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
            en: `**Payments.** Paid features are currently arranged directly with us, and we record only the amount and purpose of each transaction. We do not collect or store your payment card details on our systems. If we introduce online card payments in future, they will be handled by a third-party payment provider under its own terms, and we will update this policy.`,
            az: `**Ödənişlər.** Ödənişli funksiyalar hazırda birbaşa bizimlə razılaşdırılır və biz yalnız hər əməliyyatın məbləğini və məqsədini qeyd edirik. Ödəniş kartı məlumatlarınızı sistemlərimizdə toplamır və saxlamırıq. Gələcəkdə onlayn kart ödənişləri təqdim etsək, bunlar üçüncü tərəf ödəniş provayderi tərəfindən onun öz şərtləri əsasında idarə olunacaq və biz bu siyasəti yeniləyəcəyik.`,
            ru: `**Платежи.** Платные функции сейчас оформляются напрямую с нами, и мы фиксируем только сумму и назначение каждой операции. Мы не собираем и не храним данные ваших платёжных карт в наших системах. Если в будущем мы введём онлайн-оплату картой, она будет осуществляться сторонним платёжным провайдером на его собственных условиях, и мы обновим настоящую политику.`,
          },
        },
        {
          p: {
            en: `We do not sell your personal data, and we do not use it for third-party advertising or to build marketing profiles.`,
            az: `Biz fərdi məlumatlarınızı satmırıq və onları üçüncü tərəf reklamı üçün və ya marketinq profilləri qurmaq üçün istifadə etmirik.`,
            ru: `Мы не продаём ваши персональные данные и не используем их для сторонней рекламы или создания маркетинговых профилей.`,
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
            az: `Qanun emal üçün hüquqi əsas tələb etdikdə biz aşağıdakılara istinad edirik: **razılığınız** (istənilən vaxt geri götürə bilərsiniz, məsələn, profilinizi dərc etməklə və ya dərcdən çıxarmaqla, yaxud hesabınızı bağlamaqla); sizinlə **müqavilənin icrası** (qeydiyyatdan keçdiyiniz xidmətin göstərilməsi); platformanı işlətmək, qorumaq və təkmilləşdirmək üzrə **qanuni maraqlarımız**; və **hüquqi öhdəliklərə əməl** (məsələn, mühasibat və vergi uçotu). Azərbaycan qanunvericiliyinə görə, fərdi məlumatların emalı bir qayda olaraq subyektin razılığına əsaslanır və siz bu razılığı hesab yaratmaqla və müvafiq funksiyalardan istifadə etməklə verirsiniz.`,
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
            en: `Some features rely on artificial intelligence. To generate questions, the teaching materials and prompts you provide are sent to a third-party AI provider, and to grade open-ended answers, the questions and the submitted answers are sent to that provider. The content is shared only to produce the requested result. We encourage you not to upload personal or sensitive information that is not needed for the exam or assignment.`,
            az: `Bəzi funksiyalar süni intellektə əsaslanır. Sualları yaratmaq üçün təqdim etdiyiniz tədris materialları və göstərişlər üçüncü tərəf AI provayderinə göndərilir, açıq tipli cavabları qiymətləndirmək üçün isə suallar və təqdim olunan cavablar həmin provayderə göndərilir. Məzmun yalnız istənilən nəticəni almaq üçün paylaşılır. İmtahan və ya tapşırıq üçün lazım olmayan şəxsi və ya həssas məlumatları yükləməməyinizi tövsiyə edirik.`,
            ru: `Некоторые функции работают на основе искусственного интеллекта. Для создания вопросов предоставляемые вами учебные материалы и запросы отправляются стороннему поставщику ИИ, а для проверки развёрнутых ответов этому поставщику отправляются вопросы и присланные ответы. Контент передаётся только для получения запрошенного результата. Рекомендуем не загружать персональную или чувствительную информацию, которая не нужна для экзамена или задания.`,
          },
        },
        {
          p: {
            en: `AI-generated questions, answer keys, feedback, and grades may contain errors and should be reviewed. Automated grading is **assistive**: a teacher can review and change any result, so it does not amount to a decision based solely on automated processing.`,
            az: `AI tərəfindən yaradılan suallar, cavab açarları, rəy və qiymətlər səhvlər ehtiva edə bilər və nəzərdən keçirilməlidir. Avtomatlaşdırılmış qiymətləndirmə **köməkçi xarakter daşıyır**: müəllim istənilən nəticəni yoxlaya və dəyişdirə bilər, buna görə də bu, yalnız avtomatlaşdırılmış emala əsaslanan qərar sayılmır.`,
            ru: `Сгенерированные ИИ вопросы, ключи ответов, отзывы и оценки могут содержать ошибки и подлежат проверке. Автоматическая проверка носит **вспомогательный характер**: учитель может проверить и изменить любой результат, поэтому она не является решением, основанным исключительно на автоматизированной обработке.`,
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
            en: `**Within the platform, by design.** Content is shared according to how you use the features – for example, a quiz you share is visible to the students you share it with; a class or organization library is visible to its members; a job application you submit is shared with the organization that posted the job; and organization administrators can see their members.`,
            az: `**Platforma daxilində, dizayn gərəyi.** Məzmun funksiyalardan necə istifadə etdiyinizə uyğun paylaşılır – məsələn, paylaşdığınız test onu paylaşdığınız şagirdlərə görünür; sinif və ya qurum kitabxanası onun üzvlərinə görünür; təqdim etdiyiniz vakansiya müraciəti vakansiyanı yerləşdirən quruma ötürülür; qurum administratorları isə öz üzvlərini görə bilər.`,
            ru: `**Внутри платформы, по её устройству.** Контент передаётся в зависимости от того, как вы используете функции: например, тест, которым вы делитесь, виден ученикам, которым вы его отправили; библиотека класса или организации видна её участникам; поданная вами заявка на вакансию передаётся организации, разместившей вакансию; а администраторы организации видят её участников.`,
          },
        },
        {
          p: {
            en: `**Service providers (subprocessors).** We use trusted providers that process data on our behalf and under our instructions:`,
            az: `**Xidmət provayderləri (alt-emalçılar).** Məlumatları bizim adımızdan və göstərişlərimizlə emal edən etibarlı provayderlərdən istifadə edirik:`,
            ru: `**Поставщики услуг (субобработчики).** Мы используем доверенных поставщиков, которые обрабатывают данные от нашего имени и по нашим указаниям:`,
          },
        },
        {
          ul: [
            {
              en: `**OpenRouter** and the AI model providers it routes to (currently Google, for the Gemini models) – generating questions from uploaded material and grading open-ended answers.`,
              az: `**OpenRouter** və onun yönləndirdiyi AI model provayderləri (hazırda Gemini modelləri üçün Google) – yüklənmiş materialdan sualların yaradılması və açıq tipli cavabların qiymətləndirilməsi.`,
              ru: `**OpenRouter** и поставщики ИИ-моделей, к которым он направляет запросы (сейчас Google, для моделей Gemini) – создание вопросов из загруженных материалов и проверка развёрнутых ответов.`,
            },
            {
              en: `**Cloudflare (R2 object storage)** – storing uploaded files (materials, images, PDFs, profile photos, CVs, organization logos) and encrypted backups.`,
              az: `**Cloudflare (R2 obyekt saxlama)** – yüklənmiş faylların (materiallar, şəkillər, PDF-lər, profil şəkilləri, CV-lər, qurum loqoları) və şifrələnmiş ehtiyat nüsxələrin saxlanması.`,
              ru: `**Cloudflare (объектное хранилище R2)** – хранение загруженных файлов (материалы, изображения, PDF, фотографии профиля, резюме, логотипы организаций) и зашифрованных резервных копий.`,
            },
            {
              en: `**Resend** – sending account, verification, and notification emails.`,
              az: `**Resend** – hesab, təsdiq və bildiriş e-poçtlarının göndərilməsi.`,
              ru: `**Resend** – отправка писем об аккаунте, подтверждении и уведомлениях.`,
            },
            {
              en: `**DigitalOcean** – cloud hosting for our application servers and database.`,
              az: `**DigitalOcean** – tətbiq serverlərimiz və verilənlər bazası üçün bulud hostinqi.`,
              ru: `**DigitalOcean** – облачный хостинг для наших серверов приложения и базы данных.`,
            },
            {
              en: `**Optical character recognition providers (e.g. Mistral, Cloudflare), where used** – extracting text from scanned PDFs when that feature is used.`,
              az: `**Optik simvol tanıma provayderləri (məsələn, Mistral, Cloudflare), istifadə olunduqda** – həmin funksiya istifadə edildikdə skan edilmiş PDF-lərdən mətnin çıxarılması.`,
              ru: `**Поставщики оптического распознавания символов (например, Mistral, Cloudflare), при использовании** – извлечение текста из отсканированных PDF, когда используется эта функция.`,
            },
          ],
        },
        {
          p: {
            en: `**Legal and safety.** We may disclose information where required by law, to respond to lawful requests from public authorities, or to protect the rights, safety, and security of our users, the public, or ${B}.`,
            az: `**Hüquq və təhlükəsizlik.** Qanunla tələb olunduqda, dövlət orqanlarının qanuni sorğularına cavab vermək üçün və ya istifadəçilərimizin, ictimaiyyətin və ya ${B}-in hüquqlarını və təhlükəsizliyini qorumaq üçün məlumatı açıqlaya bilərik.`,
            ru: `**Право и безопасность.** Мы можем раскрывать информацию, когда это требуется по закону, для ответа на законные запросы государственных органов или для защиты прав, безопасности и защищённости наших пользователей, общества или ${B}.`,
          },
        },
        {
          p: {
            en: `**Business transfers.** If ${B} is involved in a merger, acquisition, or sale of assets, your information may be transferred as part of that transaction, subject to this policy.`,
            az: `**Biznesin ötürülməsi.** ${B} birləşmə, satınalma və ya aktivlərin satışında iştirak edərsə, məlumatlarınız bu əməliyyatın bir hissəsi kimi bu siyasətə uyğun ötürülə bilər.`,
            ru: `**Передача бизнеса.** Если ${B} участвует в слиянии, приобретении или продаже активов, ваша информация может быть передана в рамках такой сделки с соблюдением настоящей политики.`,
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
            en: `Some information is public by design. A teacher profile you publish (including your name, headline, subjects, location, and photo) appears in the public teacher directory; job posts are public; and quizzes shared by link can be opened by anyone with the link. Please share only what you are comfortable making public, and do not include others' personal data without their permission.`,
            az: `Bəzi məlumatlar dizayn gərəyi açıqdır. Dərc etdiyiniz müəllim profili (adınız, başlıq, fənlər, məkan və şəkil daxil olmaqla) açıq müəllim kataloqunda görünür; vakansiya elanları açıqdır; keçidlə paylaşılan testləri isə keçidə malik hər kəs aça bilər. Xahiş edirik yalnız açıq etməkdə rahat olduğunuz məlumatları paylaşın və başqalarının şəxsi məlumatlarını icazələri olmadan daxil etməyin.`,
            ru: `Часть информации является общедоступной по устройству сервиса. Публикуемый вами профиль учителя (включая имя, заголовок, предметы, местоположение и фото) отображается в публичном каталоге учителей; объявления о вакансиях общедоступны; а тесты, которыми поделились по ссылке, может открыть любой, у кого есть ссылка. Пожалуйста, публикуйте только то, что готовы сделать общедоступным, и не включайте персональные данные других людей без их разрешения.`,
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
            en: `Some of our providers are located outside the Republic of Azerbaijan (for example in the European Union and the United States). This means your personal data may be transferred to, and processed in, other countries. Where we transfer data internationally, we rely on your consent and on the transfer being necessary to provide the service, and we use providers that are bound by contract to protect the data and to process it only on our instructions.`,
            az: `Provayderlərimizin bəziləri Azərbaycan Respublikasından kənarda yerləşir (məsələn, Avropa İttifaqında və Amerika Birləşmiş Ştatlarında). Bu o deməkdir ki, fərdi məlumatlarınız başqa ölkələrə ötürülə və orada emal edilə bilər. Məlumatı beynəlxalq səviyyədə ötürdükdə razılığınıza və ötürülmənin xidmətin göstərilməsi üçün zəruri olmasına istinad edirik, həmçinin məlumatı qorumaq və yalnız bizim göstərişlərimizlə emal etmək üçün müqavilə ilə bağlı olan provayderlərdən istifadə edirik.`,
            ru: `Некоторые из наших поставщиков находятся за пределами Азербайджанской Республики (например, в Европейском союзе и США). Это означает, что ваши персональные данные могут передаваться и обрабатываться в других странах. При международной передаче данных мы опираемся на ваше согласие и на то, что передача необходима для предоставления сервиса, и используем поставщиков, которые по договору обязаны защищать данные и обрабатывать их только по нашим указаниям.`,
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
          p: {
            en: `We keep your account information and content for as long as your account is active so that it remains available to you. When you delete a specific item, we remove it from our active systems; residual copies may remain in encrypted backups for a limited period before they are overwritten. We keep transaction records for as long as required by applicable accounting and tax law. When you close your account, we delete or anonymize your personal data within a reasonable period, except where we must retain limited records to comply with a legal obligation or to resolve disputes. You can delete your account yourself at app.jabish.az/delete-account (or Settings → Security). The account is closed at once and everything in it is permanently deleted after 14 days; signing in during those 14 days cancels the deletion.`,
            az: `Hesab məlumatlarınızı və məzmununuzu hesabınız aktiv olduğu müddətdə saxlayırıq ki, sizin üçün əlçatan qalsın. Konkret bir elementi sildiyiniz zaman onu aktiv sistemlərimizdən çıxarırıq; qalıq nüsxələr üzərinə yazılana qədər müəyyən müddət şifrələnmiş ehtiyat nüsxələrdə qala bilər. Əməliyyat qeydlərini tətbiq olunan mühasibat və vergi qanunvericiliyinin tələb etdiyi müddətdə saxlayırıq. Hesabınızı bağladığınız zaman fərdi məlumatlarınızı ağlabatan müddət ərzində silir və ya anonimləşdiririk; istisna, hüquqi öhdəliyə əməl etmək və ya mübahisələri həll etmək üçün məhdud qeydləri saxlamalı olduğumuz hallardır. Hesabınızı özünüz app.jabish.az/delete-account ünvanında (və ya Parametrlər → Təhlükəsizlik bölməsində) silə bilərsiniz. Hesab dərhal bağlanır və içindəki hər şey 14 gündən sonra birdəfəlik silinir; bu 14 gün ərzində daxil olsanız, silinmə ləğv olunur.`,
            ru: `Мы храним данные вашего аккаунта и контент, пока аккаунт активен, чтобы они оставались вам доступны. Когда вы удаляете конкретный элемент, мы удаляем его из наших действующих систем; остаточные копии могут сохраняться в зашифрованных резервных копиях в течение ограниченного времени до их перезаписи. Записи об операциях мы храним столько, сколько требует применимое бухгалтерское и налоговое законодательство. При закрытии аккаунта мы удаляем или обезличиваем ваши персональные данные в разумный срок, за исключением случаев, когда мы обязаны сохранить ограниченные записи для соблюдения юридической обязанности или разрешения споров. Вы можете сами удалить аккаунт на странице app.jabish.az/delete-account (или в разделе Настройки → Безопасность). Аккаунт сразу закрывается, а всё его содержимое безвозвратно удаляется через 14 дней; если войти в течение этих 14 дней, удаление отменяется.`,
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
            en: `We protect personal data using measures appropriate to the risk, including encryption of data in transit (HTTPS/TLS), storing passwords only in hashed form, access controls, and encrypted backups. No method of transmission or storage is completely secure, so we cannot guarantee absolute security. If we become aware of a personal data breach that affects you, we will act in accordance with applicable law.`,
            az: `Fərdi məlumatları riskə uyğun tədbirlərlə qoruyuruq: ötürülmə zamanı məlumatın şifrələnməsi (HTTPS/TLS), parolların yalnız heş formasında saxlanması, girişə nəzarət və şifrələnmiş ehtiyat nüsxələr. Ötürmənin və ya saxlamanın heç bir üsulu tam təhlükəsiz deyil, buna görə mütləq təhlükəsizliyə zəmanət verə bilmərik. Sizə təsir edən fərdi məlumat pozuntusundan xəbərdar olsaq, tətbiq olunan qanunvericiliyə uyğun hərəkət edəcəyik.`,
            ru: `Мы защищаем персональные данные мерами, соответствующими рискам, включая шифрование данных при передаче (HTTPS/TLS), хранение паролей только в хешированном виде, контроль доступа и зашифрованные резервные копии. Ни один способ передачи или хранения не является полностью безопасным, поэтому мы не можем гарантировать абсолютную безопасность. Если нам станет известно о нарушении, затрагивающем ваши персональные данные, мы будем действовать в соответствии с применимым законодательством.`,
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
            en: `${B} is intended for teachers, schools and organizations, and their students. We take the privacy of younger users seriously.`,
            az: `${B} müəllimlər, məktəb və qurumlar, habelə onların şagirdləri üçün nəzərdə tutulub. Kiçikyaşlı istifadəçilərin məxfiliyinə ciddi yanaşırıq.`,
            ru: `${B} предназначен для учителей, школ и организаций, а также их учеников. Мы серьёзно относимся к конфиденциальности несовершеннолетних пользователей.`,
          },
        },
        {
          ul: [
            {
              en: `To create your own account you must be at least ${AGE} years old. If you are younger, you may use ${B} only through your school or teacher, or with the consent of a parent or legal guardian. We do not knowingly allow children under 13 to register their own accounts.`,
              az: `Öz hesabınızı yaratmaq üçün ən azı ${AGE} yaşınız olmalıdır. Daha kiçiksinizsə, ${B}-dən yalnız məktəbiniz və ya müəlliminiz vasitəsilə, yaxud valideyninizin və ya qanuni qəyyumunuzun razılığı ilə istifadə edə bilərsiniz. 13 yaşdan kiçik uşaqların öz hesablarını qeydiyyatdan keçirməsinə bilərəkdən icazə vermirik.`,
              ru: `Чтобы создать собственный аккаунт, вам должно быть не менее ${AGE} лет. Если вы младше, вы можете пользоваться ${B} только через свою школу или учителя либо с согласия родителя или законного представителя. Мы сознательно не разрешаем детям младше 13 лет самостоятельно регистрировать аккаунты.`,
            },
            {
              en: `A teacher, school, or organization that adds students to a roster, creates a class, or shares a quiz confirms that they are authorized to do so and have obtained any parental or guardian consent required by their institution or by law, and is responsible for informing students and parents about this processing.`,
              az: `Şagirdləri siyahıya əlavə edən, sinif yaradan və ya test paylaşan müəllim, məktəb və ya qurum bunu etməyə səlahiyyətli olduğunu və müəssisəsinin və ya qanunun tələb etdiyi valideyn və ya qəyyum razılığını aldığını təsdiq edir və şagirdləri və valideynləri bu emal barədə məlumatlandırmağa görə məsuliyyət daşıyır.`,
              ru: `Учитель, школа или организация, добавляющая учеников в список, создающая класс или делящаяся тестом, подтверждает, что уполномочена это делать и получила согласие родителей или опекунов, требуемое её учреждением или законом, и отвечает за информирование учеников и родителей об этой обработке.`,
            },
            {
              en: `We use student data only to provide the educational features of the platform. We never sell it and never use it for advertising or marketing profiling.`,
              az: `Şagird məlumatlarından yalnız platformanın təhsil funksiyalarını təmin etmək üçün istifadə edirik. Onu heç vaxt satmırıq və heç vaxt reklam və ya marketinq profilləşdirməsi üçün istifadə etmirik.`,
              ru: `Мы используем данные учеников только для предоставления образовательных функций платформы. Мы никогда их не продаём и не используем для рекламы или маркетингового профилирования.`,
            },
            {
              en: `A parent or guardian can ask us to access, correct, or delete a child's personal data. Because much student data is managed by the teacher or school, we may direct the request to them and will assist as needed.`,
              az: `Valideyn və ya qəyyum uşağın fərdi məlumatlarına baxmaq, onları düzəltmək və ya silmək üçün bizə müraciət edə bilər. Şagird məlumatlarının çoxu müəllim və ya məktəb tərəfindən idarə olunduğundan, sorğunu onlara yönləndirə və lazım olduqda kömək edə bilərik.`,
              ru: `Родитель или опекун может обратиться к нам за доступом, исправлением или удалением персональных данных ребёнка. Поскольку значительная часть данных учеников управляется учителем или школой, мы можем перенаправить запрос им и окажем необходимую помощь.`,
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
            en: `Apart from the optional analytics cookie described below, we use only the cookies and browser local storage needed to run the service – principally to keep you signed in and to remember basic preferences such as your interface language and selected organization. We do not use advertising or third-party tracking cookies. You can clear this data through your browser settings, but doing so will sign you out.`,
            az: `Aşağıda təsvir olunan istəyə bağlı analitika kukisi istisna olmaqla, yalnız xidmətin işləməsi üçün lazım olan kukilərdən və brauzerin lokal yaddaşından istifadə edirik – əsasən sizi sistemdə saxlamaq və interfeys dili və seçilmiş qurum kimi əsas seçimləri yadda saxlamaq üçün. Reklam və ya üçüncü tərəf izləmə kukilərindən istifadə etmirik. Bu məlumatları brauzer parametrləri vasitəsilə təmizləyə bilərsiniz, lakin bu, sizi sistemdən çıxaracaq.`,
            ru: `Помимо необязательного cookie аналитики, описанного ниже, мы используем только те файлы cookie и локальное хранилище браузера, которые необходимы для работы сервиса – главным образом, чтобы вы оставались в системе и чтобы запоминать базовые настройки, такие как язык интерфейса и выбранная организация. Мы не используем рекламные или сторонние отслеживающие файлы cookie. Вы можете очистить эти данные в настройках браузера, но тогда вы выйдете из системы.`,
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
            en: `${B} helps teachers, students, and organizations work together. Depending on your role, features may include generating editable exams and homework from your material, AI-assisted grading, storing and sharing materials, managing classes, rosters, and a calendar, publishing a public teacher profile, running an organization and its library, and a job board for posting and applying to teaching positions. We may add, change, or remove features over time.`,
            az: `${B} müəllimlərə, şagirdlərə və qurumlara birlikdə işləməyə kömək edir. Rolunuzdan asılı olaraq funksiyalara aşağıdakılar daxil ola bilər: materialınızdan redaktə edilə bilən imtahan və ev tapşırıqları yaratmaq, AI köməyi ilə qiymətləndirmə, materialları saxlamaq və paylaşmaq, sinifləri, şagird siyahılarını və təqvimi idarə etmək, açıq müəllim profili dərc etmək, qurumu və onun kitabxanasını idarə etmək və müəllim vakansiyalarını yerləşdirmək və onlara müraciət etmək üçün vakansiya lövhəsi. Zamanla funksiyalar əlavə edə, dəyişdirə və ya silə bilərik.`,
            ru: `${B} помогает учителям, ученикам и организациям работать вместе. В зависимости от вашей роли функции могут включать создание редактируемых экзаменов и домашних заданий из ваших материалов, проверку с помощью ИИ, хранение и совместное использование материалов, управление классами, списками учеников и календарём, публикацию публичного профиля учителя, ведение организации и её библиотеки, а также доску вакансий для размещения и отклика на преподавательские вакансии. Со временем мы можем добавлять, изменять или удалять функции.`,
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
              en: `**Teachers** are responsible for the material they upload, for reviewing AI-generated content before using it with students, and – when they add students to a roster, create a class, or share a quiz – for having the authority and any parental or institutional consent required.`,
              az: `**Müəllimlər** yüklədikləri materiala, AI tərəfindən yaradılan məzmunu şagirdlərlə istifadə etməzdən əvvəl yoxlamağa və – şagirdləri siyahıya əlavə etdikdə, sinif yaratdıqda və ya test paylaşdıqda – tələb olunan səlahiyyətə və valideyn və ya müəssisə razılığına malik olmağa görə məsuliyyət daşıyırlar.`,
              ru: `**Учителя** отвечают за загружаемые материалы, за проверку сгенерированного ИИ контента перед его использованием с учениками и – при добавлении учеников в список, создании класса или предоставлении теста – за наличие необходимых полномочий и согласия родителей или учреждения.`,
            },
            {
              en: `**Students** agree to use the Service honestly and lawfully and not to disrupt classes, assignments, or other users.`,
              az: `**Şagirdlər** Xidmətdən dürüst və qanuni şəkildə istifadə etməyə və sinifləri, tapşırıqları və ya digər istifadəçiləri pozmamağa razılıq verirlər.`,
              ru: `**Ученики** обязуются использовать Сервис честно и законно и не мешать занятиям, заданиям или другим пользователям.`,
            },
            {
              en: `**Organizations and their staff** are responsible for managing their members and for ensuring that job posts and hiring activity are accurate, lawful, and non-discriminatory.`,
              az: `**Qurumlar və onların əməkdaşları** üzvlərini idarə etməyə və vakansiya elanlarının və işə qəbul fəaliyyətinin dəqiq, qanuni və ayrı-seçkiliyə yol verməyən olmasını təmin etməyə görə məsuliyyət daşıyırlar.`,
              ru: `**Организации и их сотрудники** отвечают за управление своими участниками и за то, чтобы объявления о вакансиях и наём были точными, законными и недискриминационными.`,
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
            az: `Məzmununuzu yalnız Xidməti işlətmək və onu sizə və paylaşdığınız şəxslərə təqdim etmək üçün lazım olduğu qədər yerləşdirmək, saxlamaq, emal etmək, göstərmək və ötürmək üçün bizə məhdud, qeyri-müstəsna lisenziya verirsiniz (məsələn, faylları provayderlərimizdə saxlamaq, sualları yaratmaq üçün materialı AI provayderimizə göndərmək və dərc etdiyiniz profili kataloqda göstərmək).`,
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
            en: `Some features use **credits**; each generation consumes credits as described in the app. Other features are paid, such as **premium placement** in the teacher directory and **organization plans**, at the prices shown in the app (for example, premium placement is currently 5 AZN per month). Paid features are currently arranged directly with us; we record the amount and purpose of each transaction and do not store your payment card details. If we introduce online card payments, they will be handled by a third-party payment provider under its own terms.`,
            az: `Bəzi funksiyalar **kredit** istifadə edir; hər yaratma tətbiqdə təsvir olunduğu kimi kredit sərf edir. Digər funksiyalar ödənişlidir, məsələn, müəllim kataloqunda **premium yerləşdirmə** və **qurum planları**, tətbiqdə göstərilən qiymətlərlə (məsələn, premium yerləşdirmə hazırda ayda 5 AZN-dir). Ödənişli funksiyalar hazırda birbaşa bizimlə razılaşdırılır; hər əməliyyatın məbləğini və məqsədini qeyd edirik və ödəniş kartı məlumatlarınızı saxlamırıq. Onlayn kart ödənişləri təqdim etsək, bunlar üçüncü tərəf ödəniş provayderi tərəfindən onun öz şərtləri əsasında idarə olunacaq.`,
            ru: `Некоторые функции используют **кредиты**; каждая генерация расходует кредиты, как описано в приложении. Другие функции платные, например **премиум-размещение** в каталоге учителей и **планы организаций**, по ценам, указанным в приложении (например, премиум-размещение сейчас стоит 5 AZN в месяц). Платные функции сейчас оформляются напрямую с нами; мы фиксируем сумму и назначение каждой операции и не храним данные ваших платёжных карт. Если мы введём онлайн-оплату картой, она будет осуществляться сторонним платёжным провайдером на его собственных условиях.`,
          },
        },
        {
          p: {
            en: `Because credits and paid features provide digital content and services that are made available immediately, they are generally **non-refundable once used**, except where a refund is required by applicable law. If you are a consumer, your mandatory statutory rights are not affected. We may change pricing, credit costs, and allowances, and we will reflect changes in the app.`,
            az: `Kreditlər və ödənişli funksiyalar dərhal əlçatan olan rəqəmsal məzmun və xidmətlər təqdim etdiyi üçün, istifadə edildikdən sonra bir qayda olaraq **geri qaytarılmır**, tətbiq olunan qanunun geri qaytarma tələb etdiyi hallar istisna olmaqla. İstehlakçısınızsa, məcburi qanuni hüquqlarınıza toxunulmur. Qiymətləri, kredit dəyərlərini və limitləri dəyişə bilərik və dəyişiklikləri tətbiqdə əks etdirəcəyik.`,
            ru: `Поскольку кредиты и платные функции предоставляют цифровой контент и услуги, доступные немедленно, они, как правило, **не подлежат возврату после использования**, за исключением случаев, когда возврат требуется применимым законом. Если вы потребитель, ваши обязательные законные права не затрагиваются. Мы можем изменять цены, стоимость кредитов и лимиты и отразим изменения в приложении.`,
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
            en: `If you publish a teacher profile, it appears in the public directory and can be seen by anyone. Keep your profile accurate and appropriate. We may organize, rank, or feature profiles, including through premium placement; premium placement affects visibility only and does not guarantee jobs, students, or any other result.`,
            az: `Müəllim profili dərc etsəniz, o, açıq kataloqda görünür və hər kəs tərəfindən görülə bilər. Profilinizi dəqiq və uyğun saxlayın. Profilləri, o cümlədən premium yerləşdirmə vasitəsilə təşkil edə, sıralaya və ya önə çıxara bilərik; premium yerləşdirmə yalnız görünürlüyə təsir edir və iş, şagird və ya hər hansı digər nəticəyə zəmanət vermir.`,
            ru: `Если вы публикуете профиль учителя, он появляется в публичном каталоге и доступен для просмотра любому. Поддерживайте профиль точным и корректным. Мы можем упорядочивать, ранжировать или выделять профили, в том числе через премиум-размещение; премиум-размещение влияет только на видимость и не гарантирует работу, учеников или иной результат.`,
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
            en: `The Service relies on third-party providers (for example, for AI processing, file storage, email, and hosting), and it may link to third-party websites. Your use of those services and sites may be subject to their own terms, and we are not responsible for third-party content or practices.`,
            az: `Xidmət üçüncü tərəf provayderlərindən istifadə edir (məsələn, AI emalı, fayl saxlama, e-poçt və hostinq üçün) və üçüncü tərəf veb saytlarına keçidlər verə bilər. Bu xidmətlərdən və saytlardan istifadəniz onların öz şərtlərinə tabe ola bilər və biz üçüncü tərəf məzmununa və ya təcrübələrinə görə məsuliyyət daşımırıq.`,
            ru: `Сервис использует сторонних поставщиков (например, для обработки ИИ, хранения файлов, электронной почты и хостинга) и может ссылаться на сторонние сайты. Использование вами этих сервисов и сайтов может регулироваться их собственными условиями, и мы не несём ответственности за сторонний контент или практики.`,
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
