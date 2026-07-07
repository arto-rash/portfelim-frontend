import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy – Portfelim",
  description:
    "How Portfelim collects, uses, and protects the data of teachers and students who use our AI exam generator.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-slate-500">Last updated: June 2026</p>

      <div className="mt-8 space-y-8 text-slate-700">
        <section>
          <p>
            This Privacy Policy explains how Portfelim (&quot;Portfelim&quot;, &quot;we&quot;,
            &quot;us&quot;) collects, uses, and protects your information when you use our AI exam
            generator for teachers. By creating an account or using the service, you agree to the
            practices described below.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">Information we collect</h2>
          <p className="mt-3">We collect the following categories of information:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong>Account information.</strong> Your name, email address, and an optional school
              or institution name that you provide when you register.
            </li>
            <li>
              <strong>Uploaded teaching materials.</strong> The documents, images, PDFs, or text you
              upload so that Portfelim can generate questions from them.
            </li>
            <li>
              <strong>Generated exams.</strong> The multiple-choice and open questions, answer keys,
              and edits you make within the platform.
            </li>
            <li>
              <strong>Student quiz submissions.</strong> When you share an auto-graded quiz, students
              submit a name and their answers, which we store so you can review results.
            </li>
            <li>
              <strong>Usage and technical data.</strong> Basic information such as log records and
              your credit balance that we need to operate and secure the service.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">How we use your information</h2>
          <p className="mt-3">We use the information we collect to:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Generate exams and questions from the materials you upload.</li>
            <li>Store your exams so you can edit, export, and reuse them.</li>
            <li>Run auto-graded quizzes and present the results to you.</li>
            <li>Maintain your account, track your credit balance, and provide support.</li>
            <li>Keep the service secure and prevent abuse.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">AI processing by a third party</h2>
          <p className="mt-3">
            To generate questions, the teaching materials you upload are processed by a third-party
            AI provider, <strong>OpenRouter</strong>, which routes requests to the underlying
            language models. The relevant content of your uploads and prompts is sent to that
            provider solely to produce the requested exam content. We do not sell your materials, and
            we only share what is necessary to generate your exams. We encourage you to avoid
            uploading sensitive personal information that is not needed to create an exam.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">Students taking quizzes</h2>
          <p className="mt-3">
            Quizzes shared by a teacher are accessed through a link and do not require a student
            account. When a student takes a quiz, they submit a name and their answers. This data is
            associated with the teacher&apos;s quiz so the teacher can review submissions and scores.
            Teachers are responsible for following their own institution&apos;s rules when sharing
            quizzes with students.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">Cookies and local storage</h2>
          <p className="mt-3">
            We use cookies and browser local storage to keep you signed in and to remember basic
            preferences, such as your interface language. These are essential to providing the
            service. We do not use them to build advertising profiles. You can clear this data
            through your browser settings, but doing so will sign you out.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">Data retention</h2>
          <p className="mt-3">
            We keep your account information, uploaded materials, generated exams, and quiz
            submissions for as long as your account is active so that your content remains available
            to you. If you delete a specific item, we remove it from active storage. When you close
            your account, we delete or anonymize your personal data within a reasonable period,
            except where we must retain limited records to comply with legal obligations.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">How to request deletion</h2>
          <p className="mt-3">
            You can delete individual materials, exams, and quizzes from within the app at any time.
            To request deletion of your entire account and the personal data associated with it,
            contact us at the address below and we will process your request.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">Changes to this policy</h2>
          <p className="mt-3">
            We may update this Privacy Policy from time to time. When we make material changes, we
            will update the &quot;Last updated&quot; date above and, where appropriate, notify you
            within the service.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">Contact us</h2>
          <p className="mt-3">
            If you have questions about this Privacy Policy or your data, contact us at{" "}
            <a
              href="mailto:support@portfelim.com"
              className="font-medium text-indigo-600 hover:text-indigo-700"
            >
              support@portfelim.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
