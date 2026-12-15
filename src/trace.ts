// The career as one agent run. Spans carry real dates from content.ts, the
// ASU semester folders and the public GitHub history. Where only a year is
// known, `when` says only the year; the bar sits inside the parent's months.

import { career, coursework, moreProjects, projects, type Project } from "./content.ts";

// ---- Time --------------------------------------------------------------------

// Month index 0 is April 2021. A month i is the span [i, i + 1).
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const at = (s: string) => {
  const [y, m] = s.split("-").map(Number);
  return (y - 2021) * 12 + (m - 4);
};
const end = (s: string) => at(s) + 1;

export const NOW = at("2026-12");
/** Today sits mid-month; spans that are still going end here. */
export const TODAY = NOW + 0.5;
export const END = end("2027-12");
export const START_YEAR = 2021;

export const monthLabel = (i: number) => {
  const k = 3 + Math.floor(i);
  return `${MONTHS[k % 12]} ${START_YEAR + Math.floor(k / 12)}`;
};

/** Month index of the first month of a calendar year. */
export const yearStart = (y: number) => at(`${y}-01`);

// ---- Services ------------------------------------------------------------------

export type Service = "root" | "vit" | "optimal" | "softqube" | "independent" | "asu" | "miihealth" | "design";

// Colour encodes the service, as in a trace viewer. Slots follow the validated
// categorical order, assigned by start date.
export const SERVICES: Record<Service, { name: string; color: string }> = {
  root: { name: "Parva Sheta", color: "#15171c" },
  vit: { name: "VIT", color: "#257de0" },
  optimal: { name: "Optimal Strategix", color: "#f47230" },
  softqube: { name: "Softqube", color: "#00b894" },
  independent: { name: "Independent", color: "#f2a600" },
  asu: { name: "ASU M.S.", color: "#ee7fac" },
  miihealth: { name: "MiiHealth", color: "#008a17" },
  design: { name: "Design School", color: "#6a4ce2" },
};
export const SERVICE_ORDER: Service[] = ["vit", "optimal", "softqube", "independent", "asu", "miihealth", "design"];

// ---- Spans -----------------------------------------------------------------------

export type Kind = "run" | "education" | "org" | "role" | "group" | "semester" | "project" | "pending";

export type Span = {
  id: string;
  name: string;
  sub?: string;
  kind: Kind;
  service: Service;
  from: number;
  to: number;
  /** Planned end beyond today, for spans that are still running. */
  planned?: number;
  status: "done" | "running" | "pending";
  when: string;
  parent: string | null;
  depth: number;
  project?: string;
  role?: number;
  tags: string[];
  note?: string;
};

export const allProjects: Project[] = [...projects, ...moreProjects];
export const projectById = (id: string) => allProjects.find((p) => p.id === id);

type Def = Omit<Span, "parent" | "depth" | "tags" | "service" | "status"> & {
  service?: Service;
  status?: Span["status"];
  tags?: string[];
  children?: Def[];
};

const running = { to: TODAY, status: "running" as const };

const proj = (id: string, from: number, to: number, when: string, extra: Partial<Def> = {}): Def => {
  const p = projectById(id);
  if (!p) throw new Error(`Unknown project ${id}`);
  return { id, name: p.name, kind: "project", from, to, when, project: id, tags: p.tags, ...extra };
};

const role = (id: string, i: number, name: string, from: number, to: number, extra: Partial<Def> = {}): Def => ({
  id,
  name,
  kind: "role",
  role: i,
  from,
  to,
  when: career[i].dates.replace("present", "now"),
  ...extra,
});

const TREE: Def = {
  id: "root",
  name: "Parva Sheta",
  sub: "AI engineer",
  kind: "run",
  service: "root",
  from: 0,
  ...running,
  planned: END,
  when: "Apr 2021 – now",
  children: [
    {
      id: "vit",
      name: "B.Tech. Computer Science, VIT",
      sub: "Vellore Institute of Technology",
      kind: "education",
      service: "vit",
      from: at("2021-04"),
      to: end("2025-05"),
      when: "Apr 2021 – May 2025",
    },
    role("optimal", 0, "Optimal Strategix Group", at("2023-09"), end("2023-12"), {
      sub: "Advanced Analytics Intern",
      service: "optimal",
      tags: ["Vision", "ML"],
    }),
    {
      id: "softqube",
      name: "Softqube Technologies",
      sub: "Ahmedabad, India",
      kind: "org",
      service: "softqube",
      from: at("2024-12"),
      to: end("2025-12"),
      when: "Dec 2024 – Dec 2025",
      children: [
        role("sq-intern", 1, "AI/ML Engineer Intern", at("2024-12"), end("2025-05"), { tags: ["Agents", "Voice", "RAG"] }),
        proj("mia", at("2024-12"), end("2025-05"), "Dec 2024 – May 2025"),
        role("sq-engineer", 2, "AI Engineer", at("2025-06"), end("2025-12"), { tags: ["Agents", "Voice", "Healthcare"] }),
        proj("solara", at("2025-06"), end("2025-12"), "2025"),
        proj("intellihire", at("2025-06"), end("2025-12"), "2025"),
        proj("zoomsync", at("2025-06"), end("2025-12"), "2025"),
        proj("hotel", at("2025-06"), end("2025-12"), "2025"),
      ],
    },
    {
      id: "independent",
      name: "Independent work",
      sub: "Open source, hackathons and personal builds",
      kind: "group",
      service: "independent",
      from: at("2025-06"),
      ...running,
      when: "Jun 2025 – now",
      note: "Dates for these come from each repository's history on GitHub.",
      children: [
        proj("diarization", at("2025-06"), end("2025-07"), "Jun – Jul 2025"),
        proj("pandasai", at("2025-07"), end("2025-07"), "Jul 2025"),
        proj("voice-image", at("2025-09"), end("2025-09"), "Sep 2025"),
        proj("donna", at("2025-09"), end("2026-11"), "Sep 2025 – Nov 2026"),
        proj("absa", at("2026-01"), end("2026-02"), "2026"),
        proj("accesscheck", at("2026-03"), end("2026-03"), "Mar 2026"),
        proj("clarity", at("2026-03"), end("2026-03"), "Mar 2026"),
        proj("video2dataset", at("2026-03"), end("2026-09"), "Mar – Sep 2026"),
        proj("coverage", at("2026-04"), end("2026-04"), "Apr 2026"),
        proj("xr", at("2026-04"), end("2026-04"), "Apr 2026"),
        proj("video-search", at("2026-11"), TODAY, "Nov 2026 – now", { status: "running" }),
      ],
    },
    {
      id: "asu",
      name: "M.S. Computer Science, ASU",
      sub: "Arizona State University, GPA 3.72",
      kind: "education",
      service: "asu",
      from: at("2025-08"),
      ...running,
      planned: end("2027-05"),
      when: "Aug 2025 – May 2027",
      children: [
        {
          id: "fall25",
          name: "Fall 2025",
          sub: "CSE 507, CSE 575, CSE 579",
          kind: "semester",
          from: at("2025-08"),
          to: end("2025-12"),
          when: "Aug – Dec 2025",
          children: [
            proj("swincxr", at("2025-08"), end("2025-12"), "Fall 2025"),
            proj("nba", at("2025-08"), end("2025-12"), "Fall 2025"),
          ],
        },
        {
          id: "spring26",
          name: "Spring 2026",
          sub: "CSE 511, CSE 566, CSE 598",
          kind: "semester",
          from: at("2026-01"),
          to: end("2026-05"),
          when: "Jan – May 2026",
          children: [
            proj("sheetcopilot", at("2026-01"), end("2026-05"), "Spring 2026"),
            proj("stackoverflow-graph", at("2026-01"), end("2026-05"), "Spring 2026"),
          ],
        },
        {
          id: "fall26",
          name: "Fall 2026",
          sub: "CSE 540, two CSE 598 courses",
          kind: "semester",
          from: at("2026-08"),
          ...running,
          planned: end("2026-12"),
          when: "Aug – Dec 2026",
          children: [
            proj("adaptivetoken", at("2026-08"), TODAY, "Fall 2026"),
            proj("fog", at("2026-08"), TODAY, "Fall 2026"),
            proj("skychain", at("2026-08"), TODAY, "Fall 2026"),
          ],
        },
      ],
    },
    {
      id: "miihealth",
      name: "MiiHealth",
      sub: "Phoenix, Arizona",
      kind: "org",
      service: "miihealth",
      from: at("2026-05"),
      ...running,
      when: "May 2026 – now",
      children: [
        role("mh-intern", 3, "Agentic AI Development Intern", at("2026-05"), end("2026-07"), {
          tags: ["Agents", "Evaluation", "Voice", "Healthcare"],
        }),
        proj("governance", at("2026-05"), TODAY, "May 2026 – now", { status: "running" }),
        role("mh-engineer", 5, "Agentic AI Engineer", at("2026-08"), TODAY, {
          status: "running",
          tags: ["Agents", "Evaluation", "Healthcare"],
        }),
      ],
    },
    role("design", 4, "ASU Design School", at("2026-06"), TODAY, {
      sub: "Automation & AI Integration Assistant",
      service: "design",
      status: "running",
      tags: ["Full stack", "Agents", "Voice"],
      children: [
        proj("tds", at("2026-06"), TODAY, "Jun 2026 – now", { status: "running" }),
        proj("transfer-credit", at("2026-06"), end("2026-11"), "2026"),
      ],
    }),
    {
      id: "available",
      name: "Open to full-time AI engineering roles",
      sub: "From May 2027",
      kind: "pending",
      service: "root",
      status: "pending",
      from: at("2027-05"),
      to: END,
      when: "From May 2027",
    },
  ],
};

function flatten(def: Def, parent: Span | null, out: Span[]) {
  const { children, ...rest } = def;
  const span: Span = {
    ...rest,
    service: def.service ?? parent?.service ?? "root",
    status: def.status ?? "done",
    tags: def.tags ?? [],
    parent: parent?.id ?? null,
    depth: parent ? parent.depth + 1 : 0,
  };
  out.push(span);
  const kids = [...(children ?? [])].sort((a, b) => a.from - b.from);
  for (const k of kids) flatten(k, span, out);
  return out;
}

export const SPANS: Span[] = flatten(TREE, null, []);
const BY_ID = new Map(SPANS.map((s) => [s.id, s]));
export const spanById = (id: string) => BY_ID.get(id);
export const childrenOf = (id: string) => SPANS.filter((s) => s.parent === id);
export const ancestorsOf = (id: string) => {
  const out: Span[] = [];
  let s = spanById(id);
  while (s?.parent) {
    s = spanById(s.parent);
    if (s) out.unshift(s);
  }
  return out;
};
/** The span that holds a project, by project id. */
export const spanOfProject = (id: string) => SPANS.find((s) => s.project === id);

/** Everything the span says, for search and tool matching. */
export function spanText(s: Span): string {
  if (s.project) {
    const p = projectById(s.project)!;
    return [p.name, p.line, p.body, ...p.stack].join(" ");
  }
  if (s.role !== undefined) {
    const r = career[s.role];
    return [r.summary, ...r.points, ...r.stack].join(" ");
  }
  return "";
}

// ---- Scroll playback -----------------------------------------------------------------

// Playback pauses on the moments things start, so quiet years pass quickly.
export const KEYS: number[] = [
  ...new Set([
    0,
    ...childrenOf("root").map((s) => s.from),
    ...childrenOf("asu").map((s) => s.from),
    TODAY,
  ]),
]
  .filter((t) => t <= TODAY)
  .sort((a, b) => a - b);

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Scroll progress 0..1 to a month index, clamped and never decreasing. */
export function timeAt(p: number): number {
  const q = Math.min(1, Math.max(0, Number.isFinite(p) ? p : 0));
  const s = q * (KEYS.length - 1);
  const i = Math.min(KEYS.length - 2, Math.floor(s));
  const f = smooth(s - i);
  return KEYS[i] + (KEYS[i + 1] - KEYS[i]) * f;
}

// ---- Filters and tools -----------------------------------------------------------------

export const TAGS = ["All", "Agents", "Voice", "Evaluation", "Vision", "ML", "Healthcare", "Research", "Open source", "Hackathon"];

export const TOOL_GROUPS: { name: string; tools: string[] }[] = [
  {
    name: "Agents and voice",
    tools: ["LangGraph", "LiveKit", "Twilio", "MCP", "LangSmith", "Whisper", "SpeechBrain", "AssemblyAI", "FastRTC", "Gradio", "Zoom SDK", "OpenDental", "Microsoft Graph", "Google Calendar", "Anthropic SDK", "Azure AI Foundry"],
  },
  {
    name: "Models and ML",
    tools: ["PyTorch", "timm", "vLLM", "Azure OpenAI", "OpenAI", "Gemini", "Llama", "Qwen3-VL", "SigLIP2", "scikit-learn", "XGBoost", "OpenCV", "Tesseract", "FiftyOne", "Embeddings", "Slurm"],
  },
  {
    name: "Data and back end",
    tools: ["Python", "FastAPI", "Pydantic", "SQLAlchemy", "Celery", "Redis", "PostgreSQL", "SQLite", "Qdrant", "FAISS", "Neo4j", "pandas", "Streamlit", "Playwright", "yt-dlp", "Excel COM"],
  },
  {
    name: "Front end, cloud and chain",
    tools: ["React", "Next.js", "React Flow", "AWS", "GCP", "Docker", "GitHub Actions", "Solidity", "Hardhat", "ethers.js", "IPFS", "Unity 6", "OpenXR", "C#", "Replicate", "Cypher"],
  },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SPECIAL: Record<string, RegExp> = {
  OpenAI: /(?<!Azure )OpenAI/,
  React: /\bReact\b(?! Flow)/,
  "C#": /C#/,
  Gemini: /Gemini/,
  Embeddings: /embedding/i,
  OpenDental: /OpenDental/,
};
const toolRe = (tool: string) => SPECIAL[tool] ?? new RegExp(`\\b${escape(tool)}\\b`);

const USES = new Map<string, string[]>();
/** Ids of the project and role spans that use a tool. */
export function usesOf(tool: string): string[] {
  let hit = USES.get(tool);
  if (!hit) {
    const re = toolRe(tool);
    hit = SPANS.filter((s) => (s.kind === "project" || s.kind === "role") && re.test(spanText(s))).map((s) => s.id);
    USES.set(tool, hit);
  }
  return hit;
}

/** Project and role spans that match, plus their ancestors, in trace order. */
export function filterSpans(spans: Span[], tag: string, tool: string | null): Span[] {
  if (tag === "All" && !tool) return spans;
  const used = tool ? new Set(usesOf(tool)) : null;
  const keep = new Set<string>();
  for (const s of spans) {
    if (s.kind !== "project" && s.kind !== "role") continue;
    if (tag !== "All" && !s.tags.includes(tag)) continue;
    if (used && !used.has(s.id)) continue;
    keep.add(s.id);
    for (const a of ancestorsOf(s.id)) keep.add(a.id);
  }
  return spans.filter((s) => keep.has(s.id));
}

// ---- Scores ------------------------------------------------------------------------------

export type Score = { key: string; metric: string; value: string; unit: string; cond: string; span?: string; note?: number };

export const SCORES: { group: string; rows: Score[] }[] = [
  {
    group: "Agent runtime",
    rows: [
      { key: "concurrent_voice_sessions", metric: "Concurrent voice sessions", value: "50", unit: "sessions", cond: "MIA agent runtime, production", span: "mia" },
      { key: "concurrent_chat_sessions", metric: "Concurrent chat sessions", value: "50", unit: "sessions", cond: "Same runtime, alongside voice", span: "mia" },
      { key: "client_countries", metric: "Countries with shipped client agents", value: "4", unit: "countries", cond: "Softqube: US, Canada, Australia, Namibia", span: "sq-engineer" },
    ],
  },
  {
    group: "Evaluation and cost",
    rows: [
      { key: "model_cost", metric: "Conversation-model cost", value: "−80", unit: "%", cond: "Clinical voice agent, chosen setup against the previous one", span: "governance", note: 1 },
      { key: "request_time", metric: "Average model-request time", value: "−37", unit: "%", cond: "Same comparison", span: "governance", note: 1 },
      { key: "models_benchmarked", metric: "Model alternatives benchmarked", value: "7", unit: "models", cond: "Before choosing that setup", span: "governance" },
      { key: "adversarial_prompts", metric: "Adversarial prompts per campaign", value: "8,000", unit: "prompts", cond: "Fixed campaign, resumable runs", span: "governance" },
      { key: "evaluators", metric: "Evaluators per scenario run", value: "6", unit: "evaluators", cond: "QA governance platform", span: "governance" },
      { key: "automated_tests", metric: "Automated tests", value: "136", unit: "tests", cond: "Design School operations platform", span: "tds" },
      { key: "contract_tests", metric: "Contract tests", value: "46", unit: "tests", cond: "SkyChain, 100% statement coverage", span: "skychain" },
    ],
  },
  {
    group: "Models",
    rows: [
      { key: "na_vmr_balanced", metric: "Balanced score, NA-VMR", value: "74.4", unit: "score", cond: "Local Video Search, all 8,990 test rows", span: "video-search", note: 2 },
      { key: "roc_auc", metric: "Mean ROC-AUC, 14 findings", value: "0.813", unit: "AUC", cond: "SwinCXR on NIH ChestX-ray14", span: "swincxr" },
      { key: "parameters", metric: "Parameters", value: "993,234", unit: "params", cond: "Fog-of-War tournament entry", span: "fog", note: 3 },
      { key: "win_accuracy", metric: "Win prediction accuracy", value: "82.6", unit: "%", cond: "NBA predictor, logistic regression", span: "nba", note: 4 },
      { key: "rules", metric: "Equivalency records to canonical rules", value: "343 → 256", unit: "records", cond: "Transfer credit review", span: "transfer-credit" },
    ],
  },
  {
    group: "Education",
    rows: [{ key: "gpa", metric: "Grade point average", value: "3.72", unit: "of 4.00", cond: "M.S. Computer Science, Arizona State University", span: "asu" }],
  },
];

export const NOTES = [
  "Measured in controlled tests against the previous model configuration.",
  "The best published result on the benchmark was 63.35. The evaluation protocol was frozen before the first model call.",
  "The class tournament favoured entries under one million parameters.",
  "Group project.",
];

/** The four scores the run reports up front. */
export const HEADLINE = [
  { key: "model_cost", value: "−80%", label: "conversation-model cost on a clinical voice agent", span: "governance" },
  { key: "concurrent_sessions", value: "50 + 50", label: "concurrent voice and chat sessions in production", span: "mia" },
  { key: "adversarial_prompts", value: "8,000", label: "adversarial prompts in one red-team campaign", span: "governance" },
  { key: "roc_auc", value: "0.813", label: "mean ROC-AUC on chest X-rays, 14 findings", span: "swincxr" },
];

// ---- Events -------------------------------------------------------------------------------

export type EventRow = { when: string; t: number; type: "education" | "course" | "hackathon"; text: string; span?: string };

const SEMESTER: Record<string, { when: string; t: number; span: string }> = {
  fall25: { when: "Fall 2025", t: at("2025-08"), span: "fall25" },
  spring26: { when: "Spring 2026", t: at("2026-01"), span: "spring26" },
  fall26: { when: "Fall 2026", t: at("2026-08"), span: "fall26" },
};
// Which semester each course in content.ts was taken, from the ASU folders.
const COURSE_TERM = ["spring26", "fall26", "fall26", "fall26", "fall25", "fall25", "spring26", "spring26", "fall25"];
const COURSE_PROJECT: Record<number, string> = { 0: "sheetcopilot", 1: "adaptivetoken", 2: "fog", 3: "skychain", 4: "nba", 6: "stackoverflow-graph", 8: "swincxr" };

export const EVENTS: EventRow[] = [
  { when: "Apr 2021", t: at("2021-04"), type: "education" as const, text: "Started B.Tech. Computer Science at Vellore Institute of Technology", span: "vit" },
  { when: "May 2025", t: at("2025-05"), type: "education" as const, text: "Finished B.Tech. Computer Science", span: "vit" },
  { when: "Aug 2025", t: at("2025-08"), type: "education" as const, text: "Started M.S. Computer Science at Arizona State University", span: "asu" },
  { when: "May 2027", t: at("2027-05"), type: "education" as const, text: "M.S. Computer Science expected, GPA 3.72 so far", span: "asu" },
  ...coursework.map((c, i) => {
    const term = SEMESTER[COURSE_TERM[i]];
    return {
      when: term.when,
      t: term.t,
      type: "course" as const,
      text: `${c.code} ${c.name}${c.note ? `: ${c.note}` : ""}`,
      span: COURSE_PROJECT[i] ?? term.span,
    };
  }),
  { when: "Sep 2025", t: at("2025-09"), type: "hackathon" as const, text: "SunHacks: Donna, a voice assistant that calls you about your inbox", span: "donna" },
  { when: "Mar 2026", t: at("2026-03"), type: "hackathon" as const, text: "Voxel51 Visual AI Hackathon at ASU: AccessCheck, ADA audits from a property tour video", span: "accesscheck" },
  { when: "Mar 2026", t: at("2026-03"), type: "hackathon" as const, text: "Hackathon: Clarity, a trust score for LLM answers", span: "clarity" },
  { when: "Apr 2026", t: at("2026-04"), type: "hackathon" as const, text: "Hackathon: CoverageAtlas, insurance policies answered by voice", span: "coverage" },
  { when: "2025–26", t: at("2025-08"), type: "hackathon" as const, text: "ASU DevLabs hackathon: third place with my team, a 24-hour build", span: "independent" },
].sort((a, b) => b.t - a.t);

// ---- Live session --------------------------------------------------------------------------

export type Turn = { kind: "listening" | "thinking" | "speaking"; start: number; end: number | null; text?: string };
const TURN_KINDS = new Set(["listening", "thinking", "speaking"]);

/** Fold a change of the agent's `lk.agent.state` into the list of turns. */
export function stepTurns(turns: Turn[], state: string, at: number): Turn[] {
  const last = turns.at(-1);
  const open = last && last.end === null ? last : null;
  if (open && open.kind === state) return turns;
  const closed = open ? [...turns.slice(0, -1), { ...open, end: at }] : turns;
  if (!TURN_KINDS.has(state)) return closed;
  return [...closed, { kind: state as Turn["kind"], start: at, end: null }];
}

export const JOIN_TIMEOUT = 20_000;
/** Whether an agent that hasn't joined yet should be given up on. */
export function joinDeadline(startedAt: number, now: number, joined: boolean): "joined" | "waiting" | "timeout" {
  if (joined) return "joined";
  return now - startedAt > JOIN_TIMEOUT ? "timeout" : "waiting";
}
