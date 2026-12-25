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
  version: "0.3.0",
  apps: [
    {
      name: "Teacher app",
      download: {
        href: "/products/offline-cbt/Offline-CBT-Teacher-Setup.exe",
        size: "5.8 MB",
        sha256: "a562c9f49995b371ed436c5cf2ddaa5020c61b304f664a1c4947a2704fa7464b",
      },
      text: "For the teacher's or school's computer.",
      points: [
        "Set up classes from Nursery to Senior Secondary, with subjects and academic sessions",
        "Write questions with images and labelled diagrams",
        "Import questions from Word or Excel, and check them before saving",
        "Generate an exam file for every candidate in a class",
        "Mark essays and short answers, and review marks given automatically",
        "Approve and publish results, then print reports or export them for Excel",
      ],
    },
    {
      name: "Student app",
      download: {
        href: "/products/offline-cbt/Offline-CBT-Student-Setup.exe",
        size: "5.0 MB",
        sha256: "630c787875fc413a5ee58fc23cfeaa0ff54c6d7583b2a37f6ca0f93027ab7c5c",
      },
      text: "For the computers candidates sit at.",
      points: [
        "Open the exam file and answer at the candidate's own pace, against a timer",
        "Answers save as the candidate works, and return if the app is closed and reopened",
        "The exam submits itself when time runs out",
        "Export the answers for the teacher",
        "See a result only after the teacher has published it",
      ],
    },
  ],
  steps: [
    { title: "Prepare", text: "The teacher builds the exam and assigns it to candidates." },
    { title: "Hand out", text: "Each candidate's exam file is copied to a USB drive. It holds no answer key." },
    { title: "Sit the exam", text: "The candidate opens the file in the Student app and answers without a connection." },
    { title: "Collect and mark", text: "The answers go back by USB. The teacher imports, marks and approves them." },
    { title: "Publish", text: "The teacher publishes the result and gives the candidate a result file to open." },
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
    { term: "File protection", value: "Files are checked for damage when opened. They are not encrypted, so USB drives must be kept safe" },
    { term: "Availability", value: "Test version only. Not yet ready for real exams" },
  ] satisfies readonly Fact[],
} as const;
