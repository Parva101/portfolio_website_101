import type { MouseEvent, ReactNode } from "react";
import { career } from "../content";

type Open = (id: string, e: MouseEvent) => void;

type Line =
  | { k: "action"; text: ReactNode }
  | { k: "dialogue"; who: string; paren?: string; text: string }
  | { k: "transition"; text: string };

type Scene = { slug: string; lines: Line[]; note?: { role: string; dates: string; stack: string[] } };
type Act = { name: string; scenes: Scene[] };

const roleNote = (i: number) => {
  const r = career[i];
  return { role: r.title, dates: r.dates, stack: r.stack };
};

function acts(film: (id: string, label: string) => ReactNode): Act[] {
  return [
    {
      name: "Act one",
      scenes: [
        {
          slug: "INT. VELLORE INSTITUTE OF TECHNOLOGY, INDIA — APRIL 2021",
          lines: [
            { k: "action", text: <>A lecture hall. Rows of laptops. PARVA SHETA starts a B.Tech. in Computer Science that runs until May 2025.</> },
            { k: "action", text: <>Four years of algorithms, systems and machine learning. In the third, the internships start.</> },
          ],
          note: { role: "B.Tech. Computer Science", dates: "Apr 2021 – May 2025", stack: [] },
        },
        {
          slug: "INT. OPTIMAL STRATEGIX GROUP, BANGALORE — SEPTEMBER 2023",
          lines: [
            { k: "action", text: <>Hours of screen recordings: people shopping online, scrolling past products, prices and reviews. Nobody has time to watch them all.</> },
            { k: "action", text: <>PARVA, an advanced analytics intern, builds a pipeline that watches them instead. OpenCV and Pillow clean each frame so Tesseract can read it. Products, prices and reviews come out as rows an analyst can use.</> },
            { k: "transition", text: "Cut to:" },
          ],
          note: roleNote(0),
        },
      ],
    },
    {
      name: "Act two",
      scenes: [
        {
          slug: "INT. SOFTQUBE TECHNOLOGIES, AHMEDABAD — DECEMBER 2024",
          lines: [
            { k: "action", text: <>{film("mia", "MIA")} lets businesses set up their own voice and chat agents. Someone has to write the engine underneath. PARVA, AI/ML engineer intern, takes it.</> },
            { k: "action", text: <>He builds the agent runtime on LangGraph and LiveKit and loads it until it holds fifty live voice sessions and fifty chats at once. Tools are generated straight from API schemas. Calls route across OpenAI, Claude, Gemini and Llama. Documents flow from S3 into FAISS and Qdrant for hybrid retrieval.</> },
            { k: "dialogue", who: "Client", paren: "on the phone", text: "Can the agent call people back?" },
            { k: "action", text: <>It can now. Twilio SIP puts the agents on real phone lines, with recordings and transcripts.</> },
          ],
          note: roleNote(1),
        },
        {
          slug: "INT. SOFTQUBE TECHNOLOGIES, AHMEDABAD — JUNE 2025",
          lines: [
            { k: "action", text: <>Promoted to AI engineer. Clients now come from the US, Canada, Australia and Namibia.</> },
            { k: "action", text: <>With the team he co-develops {film("solara", "Solara Dental")}, an AI receptionist that answers calls, web chats and texts, and books, moves or cancels appointments in OpenDental. He sits with dentists and office managers and turns their front desk into prompts and tool schemas.</> },
            { k: "dialogue", who: "Office manager", text: "It can’t double-book. Not once." },
            { k: "dialogue", who: "Parva", text: "Every booking gets confirmed, and every write is idempotent." },
            { k: "action", text: <>Then {film("intellihire", "IntelliHire")}: resume parsing, candidate matching and an AI interviewer that calls. Then ZoomSync, which sends a client’s agent into Zoom meetings with the tools it already has.</> },
            { k: "transition", text: "Cut to:" },
          ],
          note: roleNote(2),
        },
      ],
    },
    {
      name: "Act three",
      scenes: [
        {
          slug: "EXT. ARIZONA STATE UNIVERSITY, TEMPE — AUGUST 2025",
          lines: [
            { k: "action", text: <>PARVA starts an M.S. in Computer Science. Coursework keeps turning into projects.</> },
            { k: "action", text: <>A controller that keeps LLM serving fast under bursty traffic ({film("adaptivetoken", "AdaptiveToken")}). A chess agent that plays half-blind ({film("fog", "Fog of War")}). A ledger for aircraft parts ({film("skychain", "SkyChain")}). A verifier that checks a spreadsheet agent’s every move ({film("sheetcopilot", "Second Opinion")}).</> },
          ],
          note: { role: "M.S. Computer Science, GPA 3.72", dates: "Aug 2025 – May 2027", stack: [] },
        },
        {
          slug: "INT. MIIHEALTH, PHOENIX — MAY 2026",
          lines: [
            { k: "action", text: <>A clinical voice agent talks to patients. Any protocol change could break it. PARVA, agentic AI development intern, builds the thing that checks.</> },
            { k: "action", text: <>A versioned protocol becomes reviewable requirements, a risk-based test battery and {film("governance", "synthetic patients")}. The mock patient talks to the real agent in a LiveKit room. Six evaluators read the evidence. Blockers decide whether it ships.</> },
            { k: "dialogue", who: "Parva", paren: "to the team", text: "Every failure stays as a scenario. We run it again on every change." },
          ],
          note: roleNote(3),
        },
        {
          slug: "INT. THE DESIGN SCHOOL, ASU, TEMPE — JUNE 2026",
          lines: [
            { k: "action", text: <>Design School staff need every meeting to end with decisions someone owns. PARVA, the only builder on the project, takes it from staff interviews to an AWS pilot.</> },
            { k: "action", text: <>Audio becomes a diarized transcript, then reviewed notes, decisions and action items that stay one record across meetings, agendas and a shared priority board ({film("tds", "The Follow-Up")}). 136 automated tests. Releases ship through GitHub Actions with no inbound SSH.</> },
          ],
          note: roleNote(4),
        },
        {
          slug: "INT. MIIHEALTH, PHOENIX — AUGUST 2026",
          lines: [
            { k: "action", text: <>Hired on as agentic AI engineer. The platform now runs a fixed campaign of 8,000 adversarial prompts.</> },
            { k: "action", text: <>It finds persona attacks and prompt injection that contaminate generated summaries. He fixes them with the product team. Then he benchmarks seven model alternatives: the chosen setup cuts conversation-model cost by 80% and average model-request time by 37% in controlled tests.</> },
            { k: "action", text: <>All of it runs on Azure AI Foundry and Azure OpenAI, to meet clinical data-privacy requirements.</> },
            { k: "transition", text: "To be continued." },
          ],
          note: roleNote(5),
        },
      ],
    },
  ];
}

export default function Script({ onOpen }: { onOpen: Open }) {
  const film = (id: string, label: string) => (
    <a href={`#film-${id}`} className="script__film" onClick={(e) => onOpen(id, e)}>
      {label}
    </a>
  );
  let n = 0;
  return (
    <div className="script">
      <div className="script__row script__row--top">
        <div className="page page--top">
          <span className="page__no" aria-hidden="true">1.</span>
          <p className="script__fade">Fade in:</p>
        </div>
        <div className="script__margin" />
      </div>
      {acts(film).map((act) => (
        <section key={act.name} className="script__act" aria-label={act.name}>
          <div className="script__row">
            <div className="page">
              <h3 className="script__actname">{act.name}</h3>
            </div>
            <div className="script__margin" />
          </div>
          {act.scenes.map((scene) => {
            n += 1;
            return (
              <article key={scene.slug} className="script__row scene">
                <div className="page">
                  <h4 className="scene__slug">
                    <span className="scene__n" aria-hidden="true">{n}</span>
                    {scene.slug}
                    <span className="scene__n scene__n--r" aria-hidden="true">{n}</span>
                  </h4>
                  {scene.lines.map((l, i) =>
                    l.k === "action" ? (
                      <p key={i} className="scene__action">{l.text}</p>
                    ) : l.k === "dialogue" ? (
                      <div key={i} className="scene__dialogue">
                        <p className="scene__who">{l.who}</p>
                        {l.paren && <p className="scene__paren">({l.paren})</p>}
                        <p className="scene__line">{l.text}</p>
                      </div>
                    ) : (
                      <p key={i} className="scene__transition">{l.text}</p>
                    ),
                  )}
                </div>
                {scene.note && (
                  <aside className="script__margin note">
                    <p className="note__role">{scene.note.role}</p>
                    <p className="note__dates">{scene.note.dates}</p>
                    {scene.note.stack.length > 0 && <p className="note__stack">{scene.note.stack.join(", ")}</p>}
                  </aside>
                )}
              </article>
            );
          })}
        </section>
      ))}
      <div className="script__row script__row--end">
        <div className="page page--end" />
        <div className="script__margin" />
      </div>
    </div>
  );
}
