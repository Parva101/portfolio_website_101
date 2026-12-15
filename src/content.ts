// Everything the site says lives here. Claims follow Parva's confirmed resume
// source records; private client, partner and patient details stay out.

export const profile = {
  name: "Parva Sheta",
  role: "AI engineer",
  location: "Tempe, Arizona",
  email: "parvasheta@gmail.com",
  github: "https://github.com/Parva101",
  linkedin: "https://www.linkedin.com/in/parvasheta",
  resume: "/resume.pdf",
  availability: "Open to full-time AI engineering roles from May 2027",
};

export type Role = {
  org: string;
  title: string;
  dates: string;
  place: string;
  summary: string;
  points: string[];
  stack: string[];
};

// Oldest first: the career reads as a sequence of moves.
export const career: Role[] = [
  {
    org: "Optimal Strategix Group",
    title: "Advanced Analytics Intern",
    dates: "Sep 2023 – Dec 2023",
    place: "Bangalore, India",
    summary:
      "Turned screen recordings of online shopping journeys into structured data.",
    points: [
      "Built a video OCR and computer-vision pipeline that extracted products, prices and reviews from customer journeys.",
      "Sped up Tesseract with OpenCV and Pillow preprocessing, then normalized entities for analysis.",
    ],
    stack: ["Python", "OpenCV", "Tesseract", "pandas"],
  },
  {
    org: "Softqube Technologies",
    title: "AI/ML Engineer Intern",
    dates: "Dec 2024 – May 2025",
    place: "Ahmedabad, India",
    summary:
      "Built the agent runtime behind MIA, a platform businesses use to configure and deploy their own voice and chat agents.",
    points: [
      "Wrote MIA's configurable agent runtime on LangGraph and LiveKit, holding 50 concurrent voice sessions and another 50 chat sessions.",
      "Generated typed agent tools straight from API schemas and routed calls across OpenAI, Claude, Gemini and Llama.",
      "Built document ETL from S3 (PDF, DOCX, CSV, text) into per-project FAISS indexes, then hybrid retrieval with Qdrant, BM25, reciprocal-rank fusion and reranking.",
      "Connected Twilio SIP so agents could take and place real phone calls, with recordings and transcripts.",
    ],
    stack: ["LangGraph", "LiveKit", "FastAPI", "FAISS", "Qdrant", "Twilio", "AWS"],
  },
  {
    org: "Softqube Technologies",
    title: "AI Engineer",
    dates: "Jun 2025 – Dec 2025",
    place: "Ahmedabad, India",
    summary:
      "Shipped agent products to clients in the US, Canada, Australia and Namibia, and co-developed a dental operations platform now used by US clinics.",
    points: [
      "Co-developed Solara Dental: an AI receptionist across voice, web chat and SMS that answers calls and books, moves or cancels appointments against OpenDental, with confirmation steps and idempotent writes.",
      "Met dentists and office managers directly to turn their front-desk workflow into agent behavior, prompts and tool schemas.",
      "Built IntelliHire's resume parsing and candidate matching (extraction with OCR fallback, embeddings, ranking, LLM triage, scorecards) and a LiveKit AI interviewer.",
      "Worked on ZoomSync AI, which lets a customer's configured agent join Zoom meetings with the same tools and workflows it already has.",
      "Tracked token use, cost and latency with LangSmith; handled onboarding and production fixes for clients.",
    ],
    stack: ["LiveKit", "LangGraph", "OpenDental API", "Twilio", "LangSmith", "React"],
  },
  {
    org: "MiiHealth",
    title: "Agentic AI Development Intern",
    dates: "May 2026 – Jul 2026",
    place: "Phoenix, Arizona",
    summary:
      "Built a QA governance platform that tests clinical voice agents before a protocol change reaches patients.",
    points: [
      "Turns a versioned clinical protocol into reviewable requirements, a risk-based test battery and synthetic-patient scenarios.",
      "Runs a mock patient against the real clinical agent in shared LiveKit rooms, then ingests the transcript, captured fields, summaries and tool events.",
      "Grades every run with six evidence-backed evaluators: field capture, protocol adherence, clinical safety, output quality, hook execution and conversation behavior.",
      "Blocker-first scorecards decide release readiness; every failure is kept as an exact scenario for regression retests.",
    ],
    stack: ["Python", "LangGraph", "LiveKit", "FastAPI", "Pydantic", "SQLite"],
  },
  {
    org: "Arizona State University, The Design School",
    title: "Automation & AI Integration Assistant",
    dates: "Jun 2026 – present",
    place: "Tempe, Arizona",
    summary:
      "Sole builder of the operations platform Design School staff use to prepare for meetings and follow up on them.",
    points: [
      "Took the project from staff interviews to an AWS pilot: requirements, data model, React front end, FastAPI back end, security and deployment.",
      "Meeting audio becomes a diarized transcript, then reviewed notes, decisions and assigned action items that stay consistent across meetings, agendas and a shared priority board.",
      "Outlook calendar and Google Docs integrations, per-user OAuth, workspace isolation and audit events.",
      "136 automated tests; releases ship to EC2 through GitHub Actions with OIDC, S3, SSM and health checks, with no inbound SSH.",
    ],
    stack: ["FastAPI", "React", "SQLAlchemy", "Microsoft Graph", "AWS", "GitHub Actions"],
  },
  {
    org: "MiiHealth",
    title: "Agentic AI Engineer",
    dates: "Aug 2026 – present",
    place: "Phoenix, Arizona",
    summary:
      "Taking the governance platform toward production and using it to make the clinical agent cheaper and harder to break.",
    points: [
      "Extended the platform to run a fixed campaign of 8,000 adversarial prompts, with bounded concurrency, protocol caching and prewarming, resumable runs and calibrated evaluators.",
      "The campaign surfaced persona attacks and prompt injection that contaminated generated summaries; fixed them with the product team through prompt and runtime changes.",
      "Benchmarked seven model alternatives: the chosen setup cut conversation-model cost by 80% and average model-request time by 37% in controlled tests.",
      "Runs on Azure AI Foundry and Azure OpenAI to meet clinical data-privacy requirements.",
    ],
    stack: ["Azure AI Foundry", "Azure OpenAI", "LangGraph", "LiveKit", "Evaluation"],
  },
];

export const education = [
  {
    school: "Arizona State University",
    degree: "M.S. Computer Science",
    dates: "Aug 2025 – May 2027",
    note: "GPA 3.72",
  },
  {
    school: "Vellore Institute of Technology",
    degree: "B.Tech. Computer Science",
    dates: "Apr 2021 – May 2025",
    note: "",
  },
];

export type Project = {
  id: string;
  name: string;
  line: string;
  body: string;
  result?: { value: string; label: string };
  tags: string[];
  stack: string[];
  link?: string;
  context: string;
};

// The sixteen white pieces on the board. Order matters: see board/position.ts.
export const projects: Project[] = [
  {
    id: "governance",
    name: "Clinical agent QA governance",
    line: "Tests a clinical voice agent the way a careful clinician would, then blocks the release if it fails.",
    body:
      "Synthetic patients talk to the real agent over LiveKit. Six evaluators read the evidence, deterministic blockers gate the release, and every failure becomes a regression case. Later extended to an 8,000-prompt adversarial campaign and model benchmarking.",
    result: { value: "80%", label: "lower conversation-model cost in controlled tests" },
    tags: ["Agents", "Evaluation", "Voice"],
    stack: ["LangGraph", "LiveKit", "FastAPI", "Azure OpenAI"],
    context: "MiiHealth, 2026",
  },
  {
    id: "mia",
    name: "MIA agent runtime",
    line: "The engine under a no-code platform for business voice and chat agents.",
    body:
      "Configurable LangGraph agents with tools generated from API schemas, multi-provider LLM routing, hybrid retrieval, Twilio telephony and Zoom meetings. Held 50 concurrent voice and 50 concurrent chat sessions.",
    result: { value: "50 + 50", label: "concurrent voice and chat sessions" },
    tags: ["Agents", "Voice", "RAG"],
    stack: ["LangGraph", "LiveKit", "FAISS", "Qdrant", "Twilio"],
    link: "https://supermia.ai",
    context: "Softqube, 2024–2025",
  },
  {
    id: "tds",
    name: "Design School operations platform",
    line: "Meetings in, reviewed action items out, with nothing copied twice.",
    body:
      "Built alone from staff interviews to an AWS pilot. Recordings become diarized transcripts, notes and owned action items that stay one record across meetings, agendas, a React Flow priority board and Google Docs.",
    result: { value: "136", label: "automated tests guarding isolation and recovery" },
    tags: ["Full stack", "Agents", "Voice"],
    stack: ["FastAPI", "React", "Microsoft Graph", "AWS"],
    context: "ASU, 2026",
  },
  {
    id: "solara",
    name: "Solara Dental",
    line: "An AI front desk for dental clinics, in use at practices in the US.",
    body:
      "Co-developed with the Softqube team. Voice, web chat and SMS agents answer patients and book, move or cancel appointments against OpenDental, with confirmation steps and idempotent writes so nothing double-books.",
    tags: ["Agents", "Voice", "Healthcare"],
    stack: ["LiveKit", "OpenDental", "Twilio", "LangGraph"],
    context: "Softqube, 2025",
  },
  {
    id: "video-search",
    name: "Local Video Search",
    line: "Ask your own footage a question and get the timestamp, or an honest “not there”.",
    body:
      "Self-hosted search over CCTV or doorbell archives: SigLIP2 frame search, model-written descriptions and local Whisper speech, with a grounding model that can refuse. On NA-VMR, scored across all 8,990 test rows with a protocol frozen before the first call.",
    result: { value: "74.4", label: "balanced score on NA-VMR, against a best published 63.35" },
    tags: ["Vision", "Search", "Open source"],
    stack: ["SigLIP2", "Whisper", "Qwen3-VL", "Docker"],
    link: "https://github.com/Parva101/local-video-search",
    context: "Personal, 2026",
  },
  {
    id: "adaptivetoken",
    name: "AdaptiveToken",
    line: "A feedback controller that keeps LLM serving fast when traffic gets bursty.",
    body:
      "Adjusts vLLM's chunked-prefill token budget and long-request admission each step, on a stock single-GPU engine. Evaluated on A100s on ASU Sol with held-out seeds, KV pressure and Azure trace replay, against fixed-budget and Sarathi-style baselines.",
    tags: ["Systems", "LLM serving", "Research"],
    stack: ["vLLM", "PyTorch", "Slurm", "A100"],
    context: "CSE 598 Data-Intensive Systems for ML, 2026",
  },
  {
    id: "fog",
    name: "Fog-of-War chess agent",
    line: "A small neural network that plays chess when it can’t see most of the board.",
    body:
      "Three networks and belief-sampled search guess where the hidden pieces are, then pick a move. Under a million parameters, built for a class tournament where the smallest strong models win. This board is a nod to it.",
    result: { value: "993,234", label: "parameters in the tournament entry" },
    tags: ["ML", "Games", "Research"],
    stack: ["PyTorch", "Search", "Self-play"],
    context: "CSE 598 Intro to Deep Learning, 2026",
  },
  {
    id: "skychain",
    name: "SkyChain",
    line: "A shared ledger for where an aircraft part has been and whether its paperwork is real.",
    body:
      "Parts, certificate hashes and two-step custody transfers in a Solidity contract with role-based access, certificates on IPFS and a MetaMask web app. Deployed to Polygon Amoy. Team of four.",
    result: { value: "46", label: "contract tests, 100% statement coverage" },
    tags: ["Web3", "Full stack"],
    stack: ["Solidity", "Hardhat", "ethers.js", "IPFS"],
    link: "https://github.com/Parva101/skychain",
    context: "CSE 540 Blockchain, 2026",
  },
  {
    id: "intellihire",
    name: "IntelliHire",
    line: "Reads resumes, ranks candidates, then interviews them by voice.",
    body:
      "Document extraction with OCR fallback, structured profiles, semantic matching, LLM triage and scorecards, plus a LiveKit AI interviewer.",
    tags: ["Agents", "Voice"],
    stack: ["LiveKit", "Embeddings", "FastAPI"],
    context: "Softqube, 2025",
  },
  {
    id: "donna",
    name: "Donna",
    line: "A personal assistant that reads your inbox and calendar, then phones you to talk it through.",
    body:
      "A LangGraph pass gathers mail, a week of calendar, Zoom and Slack into a call script; a LiveKit voice worker places the call and can re-check Gmail mid-conversation. Grew into a React and FastAPI workspace with Celery, Redis and GCP deployment.",
    tags: ["Agents", "Voice", "Hackathon"],
    stack: ["LangGraph", "LiveKit", "FastAPI", "React"],
    link: "https://github.com/Parva101/donna.ai",
    context: "SunHacks, then personal",
  },
  {
    id: "video2dataset",
    name: "video2dataset",
    line: "A FiftyOne plugin that turns a YouTube link or video file into an image dataset.",
    body:
      "Uniform, scene-change or hybrid keyframe sampling, perceptual-hash deduplication and frame metadata, with CI and an Apache-2.0 license.",
    tags: ["Vision", "Open source"],
    stack: ["FiftyOne", "OpenCV", "yt-dlp"],
    link: "https://github.com/Parva101/video2dataset",
    context: "Open source, 2026",
  },
  {
    id: "swincxr",
    name: "SwinCXR",
    line: "A Swin transformer that reads chest X-rays for fourteen findings.",
    body:
      "Fine-tuned Swin-Large on NIH ChestX-ray14 with patient-level validation splits, augmentation, AdamW and early stopping, trained on ASU's A100 cluster.",
    result: { value: "0.813", label: "mean ROC-AUC across 14 labels" },
    tags: ["Vision", "ML", "Healthcare"],
    stack: ["PyTorch", "timm", "Slurm"],
    link: "https://github.com/Parva101/swin_chex",
    context: "CSE 507 Image Processing, 2025",
  },
  {
    id: "accesscheck",
    name: "AccessCheck",
    line: "Paste a property tour video, get an ADA accessibility audit.",
    body:
      "Frames go through a Gemini Vision agent that flags missing ramps, narrow doors and blocked paths, scores each image 0–100 and writes a prioritized fix plan. Clustering groups similar issues.",
    tags: ["Vision", "Agents", "Hackathon"],
    stack: ["Gemini Vision", "FiftyOne", "FastAPI", "React"],
    link: "https://github.com/Parva101/AccessCheck",
    context: "Voxel51 Visual AI Hackathon at ASU, 2026",
  },
  {
    id: "clarity",
    name: "Clarity",
    line: "Middleware that tells you how far to trust an LLM’s answer.",
    body:
      "Four agents run in parallel: hallucination detection, reasoning validation, confidence calibration and context analysis. Their verdicts combine into a 0–100 trust score with warnings, available through an SDK.",
    tags: ["Agents", "Evaluation", "Hackathon"],
    stack: ["LangGraph", "Anthropic SDK", "FastAPI"],
    link: "https://github.com/Parva101/Clarity",
    context: "Hackathon, 2026",
  },
  {
    id: "sheetcopilot",
    name: "SheetCopilot verifier",
    line: "A second model checks every spreadsheet action before Excel runs it.",
    body:
      "Extends SheetCopilot with a planner–verifier loop: the verifier checks each proposed API call against the instruction and the live workbook, compared against the original benchmark baseline.",
    tags: ["Agents", "Evaluation", "Research"],
    stack: ["LLM agents", "Excel COM", "Python"],
    link: "https://github.com/Parva101/sheetcopilot-multiagent-verifier",
    context: "CSE 598 Agentic AI, 2026",
  },
  {
    id: "diarization",
    name: "Speaker diarization and identification",
    line: "Who spoke when, and which of them is who.",
    body:
      "Upload or record audio, transcribe it, split it by speaker and match each voice to reference samples with SpeechBrain embeddings. Exports labelled transcripts.",
    tags: ["Voice", "ML", "Open source"],
    stack: ["Streamlit", "SpeechBrain", "AssemblyAI"],
    link: "https://github.com/Parva101/speaker_diarization_identification",
    context: "Personal, 2025",
  },
];

// Smaller builds for the full index (no board piece).
export const moreProjects: Project[] = [
  {
    id: "voice-image",
    name: "Realtime voice image editor",
    line: "Say what to change and watch the image change.",
    body: "Speech goes to a LangGraph ReAct agent that calls image-editing tools and answers back by voice, over FastRTC and Gradio.",
    tags: ["Voice", "Agents", "Vision"],
    stack: ["LangGraph", "FastRTC", "Replicate"],
    link: "https://github.com/Parva101/realtime-voiceAI-image-editor",
    context: "Personal, 2025",
  },
  {
    id: "zoomsync",
    name: "ZoomSync AI",
    line: "Brings a configured MIA agent into Zoom meetings with its own tools.",
    body: "Joins from Google Calendar, records, transcribes and writes minutes, then emails them.",
    tags: ["Agents", "Voice"],
    stack: ["Zoom SDK", "LangGraph", "Google Calendar"],
    context: "Softqube, 2025",
  },
  {
    id: "transfer-credit",
    name: "Transfer credit review",
    line: "One source of truth for how outside courses map to ASU Architecture degrees.",
    body: "Normalizes 343 equivalency records into 256 canonical rules, links them to the 2026 degree plan and sends only redacted syllabus text to AI review.",
    tags: ["Full stack", "Data"],
    stack: ["Python", "SQLite", "React"],
    context: "ASU Design School, 2026",
  },
  {
    id: "absa",
    name: "ABSA Review Atlas",
    line: "Aspect-level sentiment for any hotel’s reviews.",
    body: "Scrapes reviews with Playwright (Places API fallback), suggests topics and charts sentiment per aspect in a React dashboard.",
    tags: ["ML", "Full stack"],
    stack: ["FastAPI", "Playwright", "React"],
    link: "https://github.com/Parva101/Topic-based-Sentiment-Analysis",
    context: "Personal, 2026",
  },
  {
    id: "nba",
    name: "NBA win predictor",
    line: "Picks the winner of an NBA game from thirteen engineered features.",
    body: "Rolling averages and opponent features into logistic regression, random forest and XGBoost, with a Streamlit app. Logistic regression reached 82.6% accuracy.",
    tags: ["ML"],
    stack: ["scikit-learn", "XGBoost", "Streamlit"],
    context: "CSE 575 Statistical ML, group project",
  },
  {
    id: "coverage",
    name: "CoverageAtlas",
    line: "Insurance policies made searchable, comparable and answerable by voice.",
    body: "Policy ingestion, rule extraction, citation-first RAG over Qdrant and a voice agent for questions.",
    tags: ["RAG", "Voice", "Hackathon"],
    stack: ["FastAPI", "Next.js", "Qdrant"],
    link: "https://github.com/Parva101/CoverageAtlas",
    context: "Hackathon, 2026",
  },
  {
    id: "xr",
    name: "XR Time Mechanic",
    line: "A Unity VR escape room: find the parts, fix the machine, launch.",
    body: "Socket puzzles, a calibration knob and lever, keypad console, scoring and hints, all testable without a headset.",
    tags: ["XR", "Games"],
    stack: ["Unity 6", "OpenXR", "C#"],
    link: "https://github.com/Parva101/xr-time-mechanic",
    context: "Personal, 2026",
  },
  {
    id: "stackoverflow-graph",
    name: "Stack Overflow graph",
    line: "Stack Overflow loaded into Neo4j and queried at scale.",
    body: "A Dockerized data loader and Cypher query interface for the course's graph processing project.",
    tags: ["Data", "Systems"],
    stack: ["Neo4j", "Cypher", "Docker"],
    context: "CSE 511 Data Processing at Scale, 2026",
  },
  {
    id: "pandasai",
    name: "PandasAI",
    line: "Ask a dataframe a question in plain English.",
    body: "Prompts become pandas operations and summaries for quick exploratory analysis.",
    tags: ["Data", "Agents"],
    stack: ["pandas", "LLMs"],
    link: "https://github.com/Parva101/pandasAI",
    context: "Personal, 2025",
  },
  {
    id: "hotel",
    name: "Hotel revenue copilot",
    line: "A revenue manager’s assistant that speaks only from the numbers.",
    body: "Pulls live hotel KPIs through MCP data tools, answers only from retrieved records and runs signal detectors that raise pricing and occupancy issues before anyone asks.",
    tags: ["Agents", "Data"],
    stack: ["MCP", "PostgreSQL", "Redis"],
    context: "Softqube, 2025",
  },
];

export const coursework = [
  { code: "CSE 598", name: "Agentic AI", note: "InvestorBench study; SheetCopilot planner–verifier" },
  { code: "CSE 598", name: "Data-Intensive Systems for ML", note: "AdaptiveToken, LLM serving survey" },
  { code: "CSE 598", name: "Introduction to Deep Learning", note: "Fog-of-War chess agent" },
  { code: "CSE 540", name: "Engineering Blockchain Applications", note: "SkyChain" },
  { code: "CSE 575", name: "Statistical Machine Learning", note: "NBA win predictor" },
  { code: "CSE 579", name: "Knowledge Representation and Reasoning", note: "" },
  { code: "CSE 511", name: "Data Processing at Scale", note: "Neo4j and distributed data" },
  { code: "CSE 566", name: "Software Project, Process and Quality Management", note: "" },
  { code: "CSE 507", name: "Image Processing and Analysis", note: "SwinCXR" },
];
