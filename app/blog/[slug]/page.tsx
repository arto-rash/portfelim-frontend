import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Post = {
  slug: string;
  title: string;
  date: string;
  readingTime: string;
  body: string;
};

const POSTS: Record<string, Post> = {
  "getting-started-with-portfelim": {
    slug: "getting-started-with-portfelim",
    title: "Getting started with Portfelim",
    date: "June 2026",
    readingTime: "4 min read",
    body: `Portfelim is built around a simple idea: the material you already teach with is the best source for the questions you give your students. Instead of writing an exam from a blank page, you upload what you have, choose what you want, and let the AI produce a first draft you can refine. Most teachers go from material to a finished, exportable exam in about five minutes.

Start by gathering your source material. That might be a chapter from a textbook, a few photos of your handwritten notes, a slide deck, or a PDF you hand out in class. Upload it to your resources, or paste a link if the material lives online. You do not need to clean anything up first — Portfelim reads the content and works out what it can ask about.

Next, tell Portfelim what you want. Choose how many multiple-choice questions and how many open questions to generate, pick the language, and set the difficulty to match your class. These choices shape the draft, so it is worth thinking about the exam you actually want to give rather than accepting the defaults. A short, focused quiz and a full end-of-unit exam start from very different settings.

When you generate, you get a complete draft: questions, answer options, the correct answers, and an answer key. This is a starting point, not a final product. Read through every question, fix anything that does not fit your class, reword a stem that reads awkwardly, and delete questions that miss the mark. Editing a good draft is far faster than writing from scratch, and you stay in control of the final content.

Once the exam reads the way you want, export it. Portfelim produces clean PDF and DOCX files you can print or share, with a separate answer key for yourself. If you would rather have students answer online, you can turn the same questions into an auto-graded quiz and share a link instead.

That is the whole loop: upload, choose, generate, refine, export. The more specific you are about what you want, the better your first draft will be — and the less editing you will have to do.`,
  },
  "writing-better-multiple-choice-questions": {
    slug: "writing-better-multiple-choice-questions",
    title: "Writing better multiple-choice questions",
    date: "June 2026",
    readingTime: "5 min read",
    body: `Multiple-choice questions are quick to grade, but they are surprisingly hard to write well. A weak question can be guessed without understanding the material, or it can confuse strong students who read too closely. A good one measures exactly what you intended. The difference usually comes down to a few habits.

Start with the stem — the part that asks the question. A good stem poses one clear problem and gives enough context to answer it without reading the options first. Avoid negatives like "which of the following is NOT" when you can, because they trip up students who understand the content but misread the wording. If you must use a negative, make it stand out so it is impossible to miss.

The options are where most questions succeed or fail. Keep them parallel in length, grammar, and structure so that no single answer stands out for the wrong reason. The classic giveaway is the correct answer being noticeably longer or more detailed than the rest. Distractors — the wrong options — should be plausible, ideally based on common mistakes or misconceptions, so a student who has not learned the material cannot rule them out by logic alone.

Test each question against a simple bar: could a student who knows the topic answer it confidently, and could a student who does not be genuinely tempted by a wrong option? If every distractor is obviously absurd, the question is too easy and measures nothing. If even you have to squint at two options, the question may be ambiguous and needs tightening. Aim for one clearly correct answer and three believable wrong ones.

This is where Portfelim helps. When you generate multiple-choice questions from your material, it drafts the stem, the correct answer, and a set of distractors drawn from the content itself — which gives you plausible wrong options instead of filler. You get a full set of questions in seconds, then refine them using the principles above: tighten a stem, swap a weak distractor, or balance the option lengths.

Treat the generated questions as a strong first draft, not a final exam. Read each one as a student would, fix anything ambiguous, and make sure the correct answer is genuinely the best one. You will still apply your own judgment — but you will spend your time editing good questions instead of inventing them from nothing.`,
  },
  "auto-graded-quizzes-for-your-class": {
    slug: "auto-graded-quizzes-for-your-class",
    title: "Auto-graded quizzes for your class",
    date: "June 2026",
    readingTime: "4 min read",
    body: `Grading a stack of quizzes by hand is one of the least rewarding parts of teaching. Auto-graded quizzes in Portfelim let you skip the repetitive marking and spend your time on what the results actually tell you. Once you have an exam you are happy with, turning it into a quiz takes just a few clicks.

Begin with a set of questions — generated from your material and refined the way you like. From there, you can publish those questions as an auto-graded quiz. Multiple-choice questions are scored automatically against the answer key you already have, so students get an immediate, consistent result the moment they submit.

Sharing is built around a simple link. Students do not need to create accounts; they open the link on a phone, tablet, or laptop, enter their name, and answer the questions. Because everything runs in the browser, a quiz works just as well for a quick in-class check as it does for homework students complete at home. You decide when to share the link and when to stop accepting responses.

As submissions come in, you get a clear view of how the class did. You can see each student's score and answers, and — just as usefully — which questions tripped up the most people. A question that almost everyone missed often points to a topic worth revisiting, or occasionally to a question that needs rewording. This turns a quiz from a grading chore into a quick read on what your class has actually understood.

Open questions are part of the picture too. They are not scored automatically, since they call for your judgment, but they sit alongside the auto-graded results so you can review written answers in one place. You get the speed of automatic marking where it makes sense and keep a human eye where it matters.

The result is a faster loop between teaching and feedback: build a quiz from material you already have, share a link, and read the results without marking a single paper by hand.`,
  },
};

export function generateStaticParams() {
  return Object.keys(POSTS).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = POSTS[slug];
  if (!post) {
    return { title: "Post not found — Portfelim" };
  }
  return {
    title: `${post.title} — Portfelim`,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = POSTS[slug];

  if (!post) {
    notFound();
  }

  const paragraphs = post.body.split("\n\n");

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
      <Link
        href="/blog"
        className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
      >
        ← Back to blog
      </Link>

      <article className="mt-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {post.title}
          </h1>
          <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
            <span>{post.date}</span>
            <span aria-hidden="true">·</span>
            <span>{post.readingTime}</span>
          </div>
        </header>

        <div className="mt-8 space-y-5 text-base leading-7 text-slate-700">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </article>

      <div className="mt-12 border-t border-slate-200 pt-6">
        <Link
          href="/blog"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          ← Back to blog
        </Link>
      </div>
    </div>
  );
}
