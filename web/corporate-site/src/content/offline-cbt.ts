/**
 * Offline CBT product page. Every statement here matches the product's own repository.
 * There is no download link: the apps have not been tested on a school's Windows computers yet.
 * Add one, and raise the stage, only when docs/RELEASE_CHECKLIST.md in that repository is complete.
 */
import type { Fact } from "@/content/company";
import type { StageNumber } from "@/content/products";

export const OFFLINE_CBT = {
  stage: 2 satisfies StageNumber as StageNumber,
  /** ISO date the facts below were last checked against the product's repository. */
  asOf: "2026-12-25",
  apps: [
    {
      name: "Teacher app",
      text: "For the teacher's or school's computer.",
      points: [
        "Set up classes from Nursery to Senior Secondary, with subjects and academic sessions",
        "Write questions with images and labelled diagrams",
        "Give each candidate an exam file",
        "Mark essays and short answers, and review marks given automatically",
        "Approve and publish results, then print reports or export them for Excel",
      ],
    },
    {
      name: "Student app",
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
  facts: [
    { term: "Computers", value: "Windows 10 or 11, 64-bit" },
    { term: "Internet", value: "Not needed to run an exam. It may be needed once, during installation" },
    { term: "Where data is kept", value: "On the school's own computers, with backup and restore in both apps" },
    { term: "Moving files", value: "By USB drive. There is no live view of candidates during an exam" },
    { term: "File protection", value: "Files are checked for damage when opened. They are not encrypted, so USB drives must be kept safe" },
    { term: "Availability", value: "Not yet available to download. Testing on Windows computers comes first" },
  ] satisfies readonly Fact[],
} as const;
