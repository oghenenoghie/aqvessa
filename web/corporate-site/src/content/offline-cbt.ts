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
  asOf: "2026-12-25",
  /** Shown at the top of both apps. */
  version: "0.4.0",
  apps: [
    {
      name: "Teacher app",
      download: {
        href: "/products/offline-cbt/Offline-CBT-Teacher-Setup.exe",
        size: "5.8 MB",
        sha256: "0bd5f6a3459ab232109ca667fc4a131f740ca536e03ac9a50ae821ecfaa7e978",
      },
      text: "For the teacher's or school's computer.",
      points: [
        "Set up classes from Nursery to Senior Secondary, with subjects and academic sessions",
        "Write questions with images and labelled diagrams",
        "Import questions from Word or Excel, and check them before saving",
        "Generate an exam file for every candidate in a class",
        "Import candidates' answers to create results automatically, then mark essays and short answers",
        "Review and re-mark any answer, and give out a corrected result",
        "Print results with the school's name and logo, and export reports for Excel",
      ],
    },
    {
      name: "Student app",
      download: {
        href: "/products/offline-cbt/Offline-CBT-Student-Setup.exe",
        size: "5.0 MB",
        sha256: "14cb97cab86f758b78407f9a9266178ffb6cb1906ce7ba981f784ad91d87b0ea",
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
