/**
 * Offline CBT product page. Every statement here matches the product's own repository.
 * The downloads are a test version. Keep the test notice, and do not raise the stage, until
 * docs/RELEASE_CHECKLIST.md in that repository is complete. When a file changes, update the version, its size and its checksum.
 */
import type { Fact } from "@/content/company";
import type { StageNumber } from "@/content/products";

export const OFFLINE_CBT = {
  stage: 2 satisfies StageNumber as StageNumber,
  /** ISO date the facts below were last checked against the product's repository. */
  asOf: "2026-12-27",
  /** Shown in both apps. */
  version: "0.6.0",
  apps: [
    {
      name: "Teacher app",
      download: {
        /** Counted link: /download/<slug> adds one to the daily count, then sends the file at href. */
        slug: "offline-cbt-teacher",
        href: "/products/offline-cbt/Offline-CBT-Teacher-Setup.exe",
        size: "6.2 MB",
        sha256: "e47ee349593f01a259b8d4dcb964fc76fd804ec62f29710cdad55e0db4a7de0d",
      },
      text: "For the teacher's or school's computer.",
      points: [
        "Log in with an administrator or teacher account. The app locks when nobody is using it",
        "Set up classes from Nursery to Senior Secondary, with subjects and academic sessions",
        "Write questions with images and labelled diagrams",
        "Import questions from Word or Excel, and check them before saving",
        "Generate an exam file for every candidate in a class",
        "Import candidates' answers to create results automatically, then mark essays and short answers",
        "Review and re-mark any answer, and give out a corrected result",
        "Print the answer key, every candidate's answer script and every result for an exam",
        "Print results with the school's name and logo, and export reports for Excel",
      ],
    },
    {
      name: "Student app",
      download: {
        /** Counted link: /download/<slug> adds one to the daily count, then sends the file at href. */
        slug: "offline-cbt-student",
        href: "/products/offline-cbt/Offline-CBT-Student-Setup.exe",
        size: "5.4 MB",
        sha256: "921dd5d2f32d5259403ea4cf1d7cd253a39f485fc7a2116a3b6d4d630ef5a778",
      },
      text: "For the computers candidates sit at.",
      points: [
        "Open the exam file and answer at the candidate's own pace, against a timer",
        "Answers save as the candidate works, and return if the app is closed and reopened",
        "The exam submits itself when time runs out",
        "Export the answers for the teacher",
        "See the result the teacher gives out, or a provisional score straight away if the teacher allows it",
      ],
    },
  ],
  steps: [
    { title: "Prepare", text: "The teacher builds the exam and assigns it to candidates." },
    { title: "Hand out", text: "Each candidate's exam file is copied to a USB drive. It holds no answers unless the teacher chose to show a provisional score." },
    { title: "Sit the exam", text: "The candidate opens the file in the Student app and answers without a connection." },
    { title: "Collect and mark", text: "The answers go back by USB. The Teacher app marks them on import, and the teacher marks essays and short answers." },
    { title: "Give out results", text: "The teacher prints the result, or gives the candidate a result file to open." },
  ],
  questionTypes: [
    "Single choice",
    "Multiple select",
    "True or false",
    "Short answer",
    "Essay",
    "Image choice",
    "Diagram labelling",
    "Matching",
    "Ordering",
  ],
  installNotes: [
    "Use a 64-bit Windows 10 or 11 computer, and stay online while installing",
    "Open the downloaded setup file and follow the steps",
    "The installers are not code-signed, so your browser or Windows may show a warning. Compare the checksum before you choose to run one",
    "If you already have an earlier version, make a backup in both apps before you install this one. The Teacher app then asks you to create an administrator account",
    "Use made-up names and questions. Do not use this version for a real exam",
  ],
  facts: [
    { term: "Computers", value: "Windows 10 or 11, 64-bit" },
    { term: "Internet", value: "Not needed to run an exam. It may be needed once, during installation" },
    { term: "Where data is kept", value: "On the school's own computers, with backup and restore in both apps" },
    { term: "Moving files", value: "By USB drive. There is no live view of candidates during an exam" },
    { term: "File protection", value: "Files are checked for damage when opened. They are not encrypted, so USB drives must be kept safe. An exam that shows a provisional score has its answers in the exam file, scrambled but not secret, so use that setting for practice tests" },
    { term: "Availability", value: "Test version only. Not yet ready for real exams" },
  ] satisfies readonly Fact[],
} as const;
