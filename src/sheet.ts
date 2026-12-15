// Datasheet content. Every figure here comes from content.ts and the resume
// source records it is built on; nothing is estimated.

import { career, coursework, moreProjects, projects, type Project } from "./content";

export const allProjects: Project[] = [...projects, ...moreProjects];
export const projectById = (id: string) => allProjects.find((p) => p.id === id);

export const features = [
  "Voice and chat agents on LiveKit and LangGraph, from prototype to real phone lines over Twilio SIP",
  "50 concurrent voice sessions plus 50 chat sessions in a production agent runtime",
  "Evaluation built in: synthetic patients, six evidence-backed evaluators and blocker-first release gates",
  "80% lower conversation-model cost on a clinical agent, in controlled tests",
  "Full-stack delivery on FastAPI, React, AWS and Azure, with CI/CD and audit trails",
  "Vision and ML when the problem needs it: 0.813 mean ROC-AUC on chest X-rays, 74.4 on NA-VMR video search",
];

export const applications = [
  "Clinical voice agents and their QA",
  "Front-desk automation for clinics",
  "Meeting capture, notes and action items",
  "Agent evaluation and red-teaming",
  "Search over private video archives",
  "LLM serving under bursty traffic",
];

export type Row = {
  param: string;
  cond: string;
  project?: string;
  min?: string;
  typ?: string;
  max?: string;
  unit: string;
  note?: number;
};

export const characteristics: { group: string; rows: Row[] }[] = [
  {
    group: "Agent runtime",
    rows: [
      { param: "Concurrent voice sessions", cond: "MIA agent runtime, production", project: "mia", typ: "50", unit: "sessions" },
      { param: "Concurrent chat sessions", cond: "Same runtime, alongside voice", project: "mia", typ: "50", unit: "sessions" },
      { param: "Countries with shipped client agents", cond: "Softqube: US, Canada, Australia, Namibia", typ: "4", unit: "countries" },
    ],
  },
  {
    group: "Evaluation and cost",
    rows: [
      { param: "Conversation-model cost", cond: "Clinical voice agent, chosen setup against the previous one", project: "governance", typ: "−80", unit: "%", note: 1 },
      { param: "Average model-request time", cond: "Same comparison", project: "governance", typ: "−37", unit: "%", note: 1 },
      { param: "Model alternatives benchmarked", cond: "Before choosing that setup", project: "governance", typ: "7", unit: "models" },
      { param: "Adversarial prompts per campaign", cond: "Fixed campaign, resumable runs", project: "governance", typ: "8,000", unit: "prompts" },
      { param: "Evaluators per scenario run", cond: "QA governance platform", project: "governance", typ: "6", unit: "evaluators" },
      { param: "Automated tests", cond: "Design School operations platform", project: "tds", typ: "136", unit: "tests" },
      { param: "Contract tests", cond: "SkyChain, 100% statement coverage", project: "skychain", typ: "46", unit: "tests" },
    ],
  },
  {
    group: "Models",
    rows: [
      { param: "Balanced score, NA-VMR", cond: "Local Video Search, all 8,990 test rows", project: "video-search", typ: "74.4", unit: "score", note: 2 },
      { param: "Mean ROC-AUC, 14 findings", cond: "SwinCXR on NIH ChestX-ray14", project: "swincxr", typ: "0.813", unit: "AUC" },
      { param: "Parameters", cond: "Fog-of-War tournament entry", project: "fog", max: "993,234", unit: "params", note: 3 },
      { param: "Win prediction accuracy", cond: "NBA predictor, logistic regression", project: "nba", typ: "82.6", unit: "%", note: 4 },
      { param: "Equivalency records to canonical rules", cond: "Transfer credit review", project: "transfer-credit", typ: "343 → 256", unit: "records" },
    ],
  },
  {
    group: "Education",
    rows: [{ param: "Grade point average", cond: "M.S. Computer Science, Arizona State University", typ: "3.72", max: "4.00", unit: "GPA" }],
  },
];

export const notes = [
  "Measured in controlled tests against the previous model configuration.",
  "The best published result on the benchmark was 63.35. The evaluation protocol was frozen before the first model call.",
  "The class tournament favoured entries under one million parameters.",
  "Group project.",
];

// ---- Timing diagram -----------------------------------------------------------

export const T0 = { y: 2021, m: 1 };
export const T1 = { y: 2027, m: 12 };
export const NOW = { y: 2026, m: 12 };
export const monthIndex = (y: number, m: number) => (y - T0.y) * 12 + (m - T0.m);
export const SPAN = monthIndex(T1.y, T1.m) + 1;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (i: number) => `${MONTHS[(T0.m - 1 + i) % 12]} ${T0.y + Math.floor((T0.m - 1 + i) / 12)}`;

export type Seg = { from: number; to: number; value?: string; role?: number; future?: boolean };
export type Signal = { name: string; bus?: boolean; segs: Seg[]; describe: string };

// A month is the span [i, i + 1). Segments are half-open: `at` is the first
// month in, `end` closes after the last month in.
const at = (s: string) => {
  const [y, m] = s.split("-").map(Number);
  return monthIndex(y, m);
};
const end = (s: string) => at(s) + 1;
const now = monthIndex(NOW.y, NOW.m);
// Today sits mid-month, so roles that are still going end there.
const today = now + 0.5;

// Role indexes point into career (oldest first).
export const signals: Signal[] = [
  { name: "VIT_BTECH", describe: "B.Tech. Computer Science, Vellore Institute of Technology", segs: [{ from: at("2021-04"), to: end("2025-05") }] },
  { name: "OPTIMAL_STRATEGIX", describe: "Advanced Analytics Intern, Bangalore", segs: [{ from: at("2023-09"), to: end("2023-12"), role: 0 }] },
  {
    name: "SOFTQUBE[1:0]",
    bus: true,
    describe: "Softqube Technologies, Ahmedabad",
    segs: [
      { from: at("2024-12"), to: end("2025-05"), value: "INTERN", role: 1 },
      { from: at("2025-06"), to: end("2025-12"), value: "ENGINEER", role: 2 },
    ],
  },
  {
    name: "ASU_MSCS",
    describe: "M.S. Computer Science, Arizona State University",
    segs: [
      { from: at("2025-08"), to: today },
      { from: today, to: end("2027-05"), future: true },
    ],
  },
  {
    name: "MIIHEALTH[1:0]",
    bus: true,
    describe: "MiiHealth, Phoenix",
    segs: [
      { from: at("2026-05"), to: end("2026-07"), value: "INT", role: 3 },
      { from: at("2026-08"), to: today, value: "ENG", role: 5 },
    ],
  },
  { name: "DESIGN_SCHOOL", describe: "Automation & AI Integration Assistant, ASU", segs: [{ from: at("2026-06"), to: today, role: 4 }] },
  { name: "AVAILABLE", describe: "Open to full-time AI engineering roles", segs: [{ from: at("2027-05"), to: SPAN, future: true }] },
];

export const NOW_INDEX = now;
export const TODAY = today;

export const timingRows = career
  .map((r, i) => ({ ...r, i }))
  .reverse();

// ---- Pin configuration ----------------------------------------------------------

export const pinGroups: { name: string; pins: string[] }[] = [
  {
    name: "Agents and voice",
    pins: ["LangGraph", "LiveKit", "Twilio", "MCP", "LangSmith", "Whisper", "SpeechBrain", "AssemblyAI", "FastRTC", "Gradio", "Zoom SDK", "OpenDental", "Microsoft Graph", "Google Calendar", "Anthropic SDK", "Azure AI Foundry"],
  },
  {
    name: "Models and ML",
    pins: ["PyTorch", "timm", "vLLM", "Azure OpenAI", "OpenAI", "Gemini", "Llama", "Qwen3-VL", "SigLIP2", "scikit-learn", "XGBoost", "OpenCV", "Tesseract", "FiftyOne", "Embeddings", "Slurm"],
  },
  {
    name: "Data and back end",
    pins: ["Python", "FastAPI", "Pydantic", "SQLAlchemy", "Celery", "Redis", "PostgreSQL", "SQLite", "Qdrant", "FAISS", "Neo4j", "pandas", "Streamlit", "Playwright", "yt-dlp", "Excel COM"],
  },
  {
    name: "Front end, cloud and chain",
    pins: ["React", "Next.js", "React Flow", "AWS", "GCP", "Docker", "GitHub Actions", "Solidity", "Hardhat", "ethers.js", "IPFS", "Unity 6", "OpenXR", "C#", "Replicate", "Cypher"],
  },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const special: Record<string, RegExp> = {
  OpenAI: /(?<!Azure )OpenAI/,
  React: /\bReact\b(?! Flow)/,
  "C#": /C#/,
  Gemini: /Gemini/,
  Embeddings: /embedding/i,
  "OpenDental": /OpenDental/,
};

// Where each pin is used: the projects and roles that mention it.
export function usesOf(pin: string): string[] {
  const re = special[pin] ?? new RegExp(`\\b${escape(pin)}\\b`);
  const out: string[] = [];
  for (const p of allProjects) if (re.test([p.name, p.line, p.body, ...p.stack].join(" "))) out.push(p.name);
  for (const r of career) if (re.test([r.summary, ...r.points, ...r.stack].join(" "))) out.push(`${r.org}, ${r.title}`);
  return [...new Set(out)];
}

// ---- Instruction set and interrupts -----------------------------------------------

const MNEMONIC = ["AGNT", "SERV", "DEEP", "BLKC", "STML", "KREP", "DPAS", "SPQM", "IMGP"];
const COURSE_PROJECT: Record<number, string> = { 0: "sheetcopilot", 1: "adaptivetoken", 2: "fog", 3: "skychain", 4: "nba", 8: "swincxr" };
export const instructions = coursework.map((c, i) => ({ ...c, op: MNEMONIC[i], project: COURSE_PROJECT[i] }));

export const interrupts = [
  { irq: "IRQ0", source: "SunHacks", handler: "Donna, a voice assistant that calls you about your inbox", project: "donna" },
  { irq: "IRQ1", source: "Voxel51 Visual AI Hackathon at ASU", handler: "AccessCheck, ADA audits from a property tour video", project: "accesscheck" },
  { irq: "IRQ2", source: "Hackathon, 2026", handler: "Clarity, a trust score for LLM answers", project: "clarity" },
  { irq: "IRQ3", source: "Hackathon, 2026", handler: "CoverageAtlas, insurance policies answered by voice", project: "coverage" },
  { irq: "IRQ4", source: "ASU DevLabs hackathon", handler: "Third place with my team" },
];
