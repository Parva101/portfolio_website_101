# v5: the agent run, design

Branch `v5-agent-run`, built from `v4-silicon` so it can reuse the voice-call code, the build setup and `content.ts`. `v4-silicon` stays untouched.

## Intent

Parva rejected v4 because a chip says "semiconductor engineer", and Parva builds AI agents. v5 sets the whole site in the world Parva works in every day. The career is shown as one long **agent run**, viewed the way a trace viewer like LangSmith or Langfuse shows it:

- The run's input is "Introduce Parva Sheta".
- The run's output is the bio.
- Roles, degrees and projects are spans, with real dates.
- Results are feedback scores.
- Skills are the tools the agent can call.
- The voice twin is a live session that is traced as it happens.

The site is for hiring managers, recruiters and engineers at AI companies. Within five seconds a visitor should know that Parva builds AI agents (voice, evaluation). Within thirty seconds they should have seen the major projects, the numbers, and how to get in touch.

## Goals

- At a glance it says "AI agent engineer", with no hobby and no hardware.
- It is the most ambitious of v2 to v4: a 3D hero nobody has seen before, plus a trace viewer that actually works.
- Every date, number and claim comes from `content.ts`, the resume source records, the ASU semester folders or the public GitHub history.

## Non-goals

- No real LLM calls on the site. Everything is free and nothing is paid per request. The only live AI is the existing LiveKit voice twin.
- No CMS and no backend beyond `api/agentic-call.js`, which stays unchanged.

## Anti-goals (a failure even if it works)

- It reads as a VS Code or terminal template.
- It uses dark neon "AI network" visuals.
- It invents precise dates, token counts, costs or durations. Fake telemetry passed off as real fails the site.
- It names clients, Mayo or the security partner, implies clinical certification, or shows the phone number.

## Approaches considered

1. **Agent run (picked by Parva).** The career is a trace: spans, scores, tools, and a live session for the voice twin. It is closest to the actual work. Non-technical readers need plain labels, so every trace term gets a plain heading.
2. **3D IDE.** Floating editor panes. It reads as code instantly, but "portfolio as VS Code" is a common template.
3. **Career as a git repo.** A commit graph with branches, PRs and releases. Every developer gets it, but GitHub-style portfolios are common.

## The trace (data, `src/trace.ts`)

Spans form a tree. Each span has an id, name, kind, service, start, end, status and children. The list below goes from parent to child, with siblings sorted by start date. Months are inclusive. "now" means mid-December 2026.

- **Parva Sheta** (run, root): Apr 2021 to now, running.
  - **B.Tech. Computer Science, VIT** (education): Apr 2021 to May 2025.
  - **Optimal Strategix Group, Advanced Analytics Intern** (role): Sep 2023 to Dec 2023.
  - **Softqube Technologies** (organization): Dec 2024 to Dec 2025.
    - AI/ML Engineer Intern (role): Dec 2024 to May 2025.
    - MIA agent runtime: Dec 2024 to May 2025.
    - AI Engineer (role): Jun 2025 to Dec 2025.
    - Solara Dental, IntelliHire, ZoomSync AI, Hotel revenue copilot. Each is shown as "2025", and the bar sits inside the AI Engineer months.
  - **Independent work** (group span): Jun 2025 to now, running. Each child takes its dates from the repo's creation and last push on GitHub:
    - speaker diarization: Jun to Jul 2025
    - PandasAI: Jul 2025
    - realtime voice image editor: Sep 2025
    - Donna: Sep 2025 to Nov 2026
    - ABSA: shown as "2026", bar Jan to Feb 2026
    - AccessCheck: Mar 2026
    - Clarity: Mar 2026
    - video2dataset: Mar to Sep 2026
    - CoverageAtlas: Apr 2026
    - XR Time Mechanic: Apr 2026
    - Local Video Search: Nov 2026 to now, running
    - Event on this span: ASU DevLabs hackathon, third place with the team.
  - **M.S. Computer Science, ASU** (education): Aug 2025 to May 2027. Executed up to today, pending after. GPA 3.72 is an attribute.
    - Fall 2025 (semester): SwinCXR (CSE 507), NBA win predictor (CSE 575). CSE 579 is an event.
    - Spring 2026 (semester): SheetCopilot verifier (CSE 598 Agentic AI), Stack Overflow graph (CSE 511). CSE 566 is an event.
    - Fall 2026 (semester): AdaptiveToken (CSE 598 DIS), Fog-of-War (CSE 598 DL), SkyChain (CSE 540).
  - **MiiHealth** (organization): May 2026 to now, running.
    - Agentic AI Development Intern (role): May to Jul 2026.
    - Clinical agent QA governance: May 2026 to now, running.
    - Agentic AI Engineer (role): Aug 2026 to now, running.
  - **ASU Design School, Automation & AI Integration Assistant** (role): Jun 2026 to now, running.
    - Design School operations platform: Jun 2026 to now, running.
    - Transfer credit review: shown as "2026", bar Jun to Dec 2026.
  - **Open to full-time AI engineering roles** (pending): May 2027 onward.

Rules:

- Where only a year is known, the span shows only the year. The bar is placed inside its parent's known months, and the text never claims months.
- Every project in `content.ts` (`projects` plus `moreProjects`) appears exactly once. A check script enforces this, and also checks that children fall inside their parents and that dates are valid.

**Services and colour.** Colour encodes the service, as in Jaeger. Children inherit their parent's colour. Slots are the dataviz reference palette in start order, validated on the light surface: all checks pass, and the contrast warning is relieved because every bar carries its name as a label.

| Service | Colour |
|---|---|
| VIT | `#257de0` |
| Optimal Strategix | `#f47230` |
| Softqube | `#00b894` |
| Independent | `#f2a600` |
| ASU M.S. | `#ee7fac` |
| MiiHealth | `#008a17` |
| Design School | `#6a4ce2` |

The root is ink. Pending spans are outline only.

## Page

**Top bar** (sticky, over the hero):

- "Parva Sheta"
- a status pill reading "Running for 5 years, 8 months", computed from Apr 2021 and today, with a pulsing red dot
- anchors: Run, Spans, Scores, Tools, Talk, Events, Contact
- a Resume (PDF) link

On narrow screens the anchors fold into a menu button.

**1. Hero: the trace in 3D** (sticky, about 400svh of scroll):

- **The scene is light, not dark.** The trace is a physical waterfall in a white gallery:
  - a pale floor printed with a month and year ruler, plus each span's name and dates
  - rows recede into depth, with time running left to right
  - each span is a rounded bar
- **Bar states:**
  - Pending bars are frosted clear with an ink outline.
  - Executed bars are satin colour in their service hue, with a soft tinted pool on the floor.
  - Running bars pulse at the "now" edge.
  - Future spans are dashed outlines.
- **The playhead** is a thin red vertical sheet with a line on the floor. Scrolling moves it through time, and bars fill with colour as it crosses them, using a clipping plane on X.
- **Pacing:** scroll maps to time through keyframes at the moments things start, so the quiet years go by fast.
- **Lens:** a tilt-shift pass keeps focus on the playhead.
- **Camera path:**
  - It starts low at Apr 2021, looking down the receding staircase.
  - It travels with the playhead.
  - At today it cranes up to a high three-quarter view of the whole trace.
- **Overlays:**
  - First frame: the prompt line "› Introduce Parva Sheta" with a caret, the H1 "Parva Sheta", a one-line description, and "Scroll to replay my career as an agent run."
  - During playback: a run log at the left, with span started and ended lines carrying real dates, plus a large month readout.
  - End state: a legend of services, HTML labels projected onto the bars (culled by priority on collision), and hover and click through a raycast.
- **Clicking a span** opens the span drawer.
- **Reduced motion:** a still end state with labels. No playback.
- **No WebGL:** a static 2D trace poster and no error.
- **Mobile portrait:** a tighter frame and fewer labels.
- **Performance:** device pixel ratio capped at 2 (1.5 on touch), rendering paused when the hero is offscreen, shadow map 2048 (1024 on mobile).

**2. Run** (input and output):

- Input: "Introduce Parva Sheta."
- Output: the bio in large type, written without personal pronouns.
- Metadata: status, start, location, availability (May 2027), education, links.
- Four feedback scores:
  - −80% conversation-model cost
  - 50 + 50 concurrent sessions
  - 8,000 adversarial prompts
  - 0.813 ROC-AUC

**3. Spans** (every role and project):

- The trace viewer itself. A tree with indentation sits next to a 2D waterfall on a year axis.
- Tag filters: Agents, Voice, Evaluation, Vision, ML, Healthcare, Research, Open source, Hackathon. A tool filter can also arrive from section 5.
- On desktop, the selected span's details sit in a sticky panel beside the tree. On mobile they open in a drawer.
- Up and Down arrows move the selection.
- **Span detail** shows:
  - the service colour and name, and the dates as known
  - Input: the problem, which is the project's `line`
  - Output: what was built, which is the `body`
  - Feedback: the `result`
  - Metadata: stack, context, link
  - Roles show their summary and points. Education shows its courses and GPA.

**4. Scores** (the numbers): the v4 characteristics as an eval-results table. Columns are metric, value and condition, plus a span link that opens the drawer. Footnotes are kept.

**5. Tools** (what I build with): the 64 skills grouped as in v4. Each shows the number of spans that use it, computed with v4's `usesOf`, drawn as a thin single-hue bar. Clicking a tool filters Spans to the spans that use it.

**6. Talk** (live session):

- Start a voice call with the twin, reusing v4's LiveKit connect and disconnect code (POST `/api/agentic-call`, source `portfolio-v5`).
- While live, each turn is drawn as real spans:
  - **listening**, **thinking** and **speaking**, timed from changes to the agent's `lk.agent.state` attribute
  - transcript lines from the `lk.transcription` text stream
- **Empty state:** explains what will show up.
- **Agent hasn't joined after 20 seconds:** an honest message that points to email.
- Nothing is recorded by the site.

**7. Events** (courses and hackathons): a log table with columns for time, type and message, plus a link to the span where there is one. Types are education, course and hackathon.

**8. Contact** ("Continue the run"): email first, then LinkedIn, GitHub and Resume, plus the availability line. Short footer.

## Visual system

- **Type:**
  - Funnel Display for headlines and Funnel Sans for UI and body (one superfamily)
  - Victor Mono for timestamps, ids, durations and the run log, with its cursive italic for comment-style annotations
  - Swap if screenshots show it reads badly.
- **Colours:**
  - page `#F3F4F6`, panels `#FFFFFF`, ink `#15171C`, secondary `#5B606B`, rules `#DADDE3`
  - laser red `#E5242B`, used only for the playhead, now and live
  - service slots as listed above
  - Text never wears a series colour.
- **Layout:** left-aligned with generous margins, built like a real trace viewer: hairline panels and functional mono where a trace viewer would use it.
- **Avoid:** all-caps labels, accent-one-word headlines, and fade-up on every section. The scroll playback is the single orchestrated moment.
- **Quality floor:** responsive to 360px, visible keyboard focus, reduced motion respected, WCAG AA text contrast.

## Copy and content fixes

- Drop "This board is a nod to it." from Fog-of-War, and drop the board comments in `content.ts`.
- Meta tags, OG image (recaptured from the v5 hero), favicon (three staggered bars) and package version 5.0.0.

## Calls left to the builder

- Exact camera curves, bar dimensions, label priority order and keyframe spacing, tuned against screenshots.
- Component file split. Proposed:
  - `src/trace.ts`
  - `src/scene/`: Trace3D, textures, shaders
  - `src/components/`: Waterfall, SpanDetail, Drawer, Session, Scores, Tools, Events, RunLog

## Verification

- `tsc` and `vite build` pass.
- The trace check script passes.
- Playwright:
  - 1440×900 and 390×844, every section
  - reduced motion
  - no WebGL
  - the drawer and its keyboard handling
  - filters and the tool filter
  - 0 console errors
- Privacy grep is clean.
- On the Vercel preview, POST `/api/agentic-call` returns 200.
- A real voice call is only possible while Parva's LiveKit worker runs, and is reported as untested if it isn't running.
