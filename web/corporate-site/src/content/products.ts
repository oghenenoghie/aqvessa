/**
 * Products and the five-stage status ladder. A product never shows a later stage than its own
 * repository and documentation support. Update `asOf` whenever a product's facts are re-checked.
 */

export const STAGES = [
  { stage: 1, name: "Proposed", text: "Defined and scoped. Development has not started." },
  { stage: 2, name: "Under development", text: "Being built. Features, scope and dates can still change." },
  { stage: 3, name: "Completed", text: "Feature-complete for the scope of its release." },
  { stage: 4, name: "Tested and verified", text: "Passed testing against its specification." },
  { stage: 5, name: "Production-ready", text: "Supported for use in live business operations." },
] as const;

export type StageNumber = (typeof STAGES)[number]["stage"];

export type Product = {
  slug: string;
  name: string;
  summary: string;
  stage: StageNumber;
  /** ISO date the facts below were last checked against the product's repositories. */
  asOf: string;
  areas: readonly string[];
  status: readonly { term: string; value: string }[];
  url: string | null;
  urlLabel?: string;
};

export const PRODUCTS: readonly Product[] = [
  {
    slug: "plutus",
    name: "Plutus",
    summary:
      "An accounting, payroll, HR and business management platform for businesses in Nigeria and across Africa, in Cloud and Desktop editions.",
    stage: 3,
    asOf: "2026-11-24",
    areas: [
      "Human resource management",
      "Payroll and wage administration",
      "Payroll in six countries: Nigeria, the Gambia, Rwanda, Kenya, Ghana and Côte d'Ivoire",
      "Accounting and compliance",
      "Inventory and stock control",
      "Recruitment and applicant tracking",
      "Learning management",
      "Analytics and reporting",
      "Cloud and desktop delivery",
    ],
    status: [
      {
        term: "Availability",
        value: "Early access. We set up each customer directly, and recommend running Plutus alongside current payroll until the figures agree",
      },
      { term: "Desktop edition", value: "Completed. Installers for Windows, macOS and Linux are published, and updates install over the previous version" },
      { term: "Cloud edition", value: "Completed and deployed for testing. Access is by request, through the Plutus website" },
      {
        term: "Codebases",
        value: "Wagebook is the Supabase codebase for Plutus. Plutus Cloud is a parallel build of the same product on FastAPI and PostgreSQL",
      },
    ],
    url: "https://www.plutusbiztech.com",
    urlLabel: "Visit the Plutus website",
  },
  {
    slug: "intelligent-cbt",
    name: "Intelligent CBT Lab",
    summary:
      "A Windows desktop computer-based testing application for schools. Teachers prepare and manage exams, candidates sit them offline in school computer labs, and staff review and export results.",
    stage: 2,
    asOf: "2026-12-26",
    areas: [
      "Teacher and school exam management",
      "Question banks and exam creation",
      "Candidate exam sessions",
      "Offline exam delivery in computer labs",
      "Local answer journaling and recovery",
      "Kiosk mode for supervised exams",
      "Result review and export",
      "USB-based exam and result transfer",
    ],
    status: [
      {
        term: "Desktop app",
        value: "A single Windows desktop application built with Electron, TypeScript and React. A Windows installer has been packaged successfully in CI; hands-on Windows installation and exam acceptance testing are still required.",
      },
      {
        term: "Availability",
        value: "Test build only. Not approved for live examinations. A stable public download will be added after Windows acceptance testing and release approval.",
      },
      {
        term: "Offline operation",
        value: "Designed for school computer labs without a continuous internet connection. Exam packages and result transfers can use removable storage.",
      },
    ],
    url: "https://github.com/oghenenoghie/cbt",
    urlLabel: "View the development repository",
  },
];

export function stageOf(stage: StageNumber) {
  const found = STAGES.find((s) => s.stage === stage);
  if (!found) throw new Error(`Unknown stage ${stage}`);
  return found;
}
