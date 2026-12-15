// Each project is billed as a film. The project facts live in content.ts;
// this file only decides how each one is billed: title, tagline, poster inks.

import { projects, type Project } from "./content";

export const INK = {
  paper: "#EFE8DA",
  bone: "#F6F1E6",
  black: "#1C1417",
  cyan: "#1E9FC4",
  magenta: "#D93B78",
  yellow: "#F2C230",
  red: "#E1472E",
  cobalt: "#2B4CC9",
  green: "#1F8A63",
  night: "#12203B",
  plum: "#3B1631",
  fog: "#C9CFD3",
};

export type Palette = { bg: string; a: string; b: string; title: string; text: string };

export type Film = {
  id: string;
  title: string[]; // one entry per poster line, each line is fitted to the full width
  tagline: string;
  laurel?: { big: string; small: string };
  palette: Palette;
  layout: "title-bottom" | "title-top";
  project: Project;
  genres: string[];
};

type Billing = Omit<Film, "project" | "genres">;

// Genres beyond the project's own tags, for the filmography filter.
const extraGenres: Record<string, string[]> = { governance: ["Healthcare"] };

const billing: Billing[] = [
  {
    id: "governance",
    title: ["Synthetic", "patients"],
    tagline: "Synthetic patients first. Real ones after.",
    laurel: { big: "80%", small: "lower model cost" },
    palette: { bg: INK.black, a: INK.paper, b: INK.magenta, title: INK.bone, text: INK.paper },
    layout: "title-bottom",
  },
  {
    id: "mia",
    title: ["MIA"],
    tagline: "Fifty calls at once. Fifty chats on top.",
    laurel: { big: "50+50", small: "concurrent sessions" },
    palette: { bg: INK.magenta, a: INK.yellow, b: INK.bone, title: INK.bone, text: INK.bone },
    layout: "title-top",
  },
  {
    id: "tds",
    title: ["The", "follow-up"],
    tagline: "Every meeting ends with an owner.",
    laurel: { big: "136", small: "automated tests" },
    palette: { bg: INK.paper, a: INK.cobalt, b: INK.red, title: INK.black, text: INK.black },
    layout: "title-bottom",
  },
  {
    id: "solara",
    title: ["Solara"],
    tagline: "Answers the phone. Books the chair.",
    palette: { bg: INK.night, a: INK.yellow, b: INK.red, title: INK.yellow, text: INK.paper },
    layout: "title-top",
  },
  {
    id: "video-search",
    title: ["The", "archive"],
    tagline: "It finds the moment, or admits it isn’t there.",
    laurel: { big: "74.4", small: "on NA-VMR" },
    palette: { bg: "#0E1A2C", a: INK.cyan, b: INK.yellow, title: INK.bone, text: INK.paper },
    layout: "title-bottom",
  },
  {
    id: "adaptivetoken",
    title: ["Adaptive", "token"],
    tagline: "Fast, even when traffic isn’t polite.",
    palette: { bg: INK.paper, a: INK.black, b: INK.magenta, title: INK.black, text: INK.black },
    layout: "title-top",
  },
  {
    id: "fog",
    title: ["Fog", "of war"],
    tagline: "It can’t see the board. It still makes a move.",
    laurel: { big: "993,234", small: "parameters" },
    palette: { bg: INK.fog, a: INK.black, b: INK.bone, title: INK.black, text: INK.black },
    layout: "title-bottom",
  },
  {
    id: "skychain",
    title: ["Skychain"],
    tagline: "Every part has a past.",
    laurel: { big: "46", small: "contract tests" },
    palette: { bg: INK.cyan, a: INK.bone, b: INK.black, title: INK.black, text: INK.black },
    layout: "title-top",
  },
  {
    id: "intellihire",
    title: ["Intelli", "hire"],
    tagline: "It reads the resume. Then it calls.",
    palette: { bg: INK.red, a: INK.bone, b: INK.black, title: INK.bone, text: INK.bone },
    layout: "title-bottom",
  },
  {
    id: "donna",
    title: ["Donna"],
    tagline: "Your inbox, read to you over the phone.",
    laurel: { big: "SunHacks", small: "built at" },
    palette: { bg: INK.plum, a: INK.magenta, b: INK.yellow, title: INK.bone, text: INK.paper },
    layout: "title-top",
  },
  {
    id: "video2dataset",
    title: ["video2", "dataset"],
    tagline: "One link in. A dataset out.",
    palette: { bg: INK.yellow, a: INK.black, b: INK.red, title: INK.black, text: INK.black },
    layout: "title-bottom",
  },
  {
    id: "swincxr",
    title: ["SwinCXR"],
    tagline: "Fourteen findings. One X-ray.",
    laurel: { big: "0.813", small: "mean AUC" },
    palette: { bg: "#0D1B38", a: INK.bone, b: INK.cyan, title: INK.bone, text: INK.paper },
    layout: "title-top",
  },
  {
    id: "accesscheck",
    title: ["Access", "check"],
    tagline: "It notices the step nobody else did.",
    laurel: { big: "Voxel51", small: "hackathon" },
    palette: { bg: INK.green, a: INK.bone, b: INK.yellow, title: INK.bone, text: INK.bone },
    layout: "title-bottom",
  },
  {
    id: "clarity",
    title: ["Clarity"],
    tagline: "How much should you trust that answer?",
    palette: { bg: INK.black, a: INK.cyan, b: INK.magenta, title: INK.bone, text: INK.paper },
    layout: "title-top",
  },
  {
    id: "sheetcopilot",
    title: ["Second", "opinion"],
    tagline: "Every spreadsheet edit, checked first.",
    palette: { bg: INK.bone, a: INK.cyan, b: INK.magenta, title: INK.black, text: INK.black },
    layout: "title-bottom",
  },
  {
    id: "diarization",
    title: ["Who spoke", "when"],
    tagline: "And which of them was who.",
    palette: { bg: INK.cobalt, a: INK.yellow, b: INK.bone, title: INK.bone, text: INK.bone },
    layout: "title-top",
  },
];

const byId = new Map(projects.map((p) => [p.id, p]));

export const films: Film[] = billing.map((b) => {
  const project = byId.get(b.id);
  if (!project) throw new Error(`No project for film ${b.id}`);
  return { ...b, project, genres: [...project.tags, ...(extraGenres[b.id] ?? [])] };
});

export const filmById = new Map(films.map((f) => [f.id, f]));

export const filmTitle = (f: Film) => f.title.join(" ");

// Where the film can be watched: the source, a product site, or nowhere public.
export function screening(p: Project): { text: string; href?: string } {
  if (!p.link) return { text: "Private screening" };
  if (p.link.includes("github.com")) return { text: "Now streaming on GitHub", href: p.link };
  return { text: `Now showing at ${new URL(p.link).hostname}`, href: p.link };
}

export const GENRES = [
  "All",
  "Agents",
  "Voice",
  "Evaluation",
  "Vision",
  "ML",
  "Healthcare",
  "Research",
  "Open source",
  "Hackathon",
];

export type Stretch =
  | "ultra-condensed"
  | "extra-condensed"
  | "condensed"
  | "semi-condensed"
  | "normal"
  | "semi-expanded"
  | "expanded"
  | "extra-expanded";

// Long titles get narrow letters, short ones get wide letters, the way a
// poster designer would fit them.
export function stretchFor(text: string): Stretch {
  const n = text.length;
  if (n <= 4) return "extra-expanded";
  if (n <= 6) return "expanded";
  if (n <= 8) return "normal";
  if (n <= 10) return "condensed";
  return "extra-condensed";
}
