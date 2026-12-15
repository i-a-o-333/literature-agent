# Literature Agent

A full-stack AI research copilot that turns a plain-language topic into a structured mini research cycle:

1. Refine the topic into a focused question.
2. Discover and verify relevant literature from arXiv + OpenAlex.
3. Propose a hypothesis and experimental design.
4. Run a simulated experiment pipeline (including Kaggle-backed tabular data support).
5. Critique and iterate through reviewer-style feedback.
6. Generate and verify a final research report.

The project combines a React frontend with a Node/Express orchestration backend and multi-agent LLM services.

---

## Table of Contents

- [What This Project Does](#what-this-project-does)
- [UI Walkthrough](#ui-walkthrough)
- [System Architecture](#system-architecture)
- [Research Validity Levels](#research-validity-levels)
- [How the Workflow Works End-to-End](#how-the-workflow-works-end-to-end)
- [Design Decisions](#design-decisions)
- [How It Was Built](#how-it-was-built)
- [Technology and Libraries Used](#technology-and-libraries-used)
- [Project Structure](#project-structure)
- [Runtime Configuration](#runtime-configuration)
- [Local Development](#local-development)
- [Known Constraints](#known-constraints)

---

## What This Project Does

Given a user topic, the app executes a staged "research pipeline" using specialized agents:

- **TopicRefinementAgent** narrows broad prompts.
- **LiteratureAgent** searches and de-duplicates papers.
- **UnifiedPaperAnalyzerAgent** verifies evidence quality.
- **DiscoveryAgent** proposes gaps + initial hypothesis.
- **DesignAgent** creates contributions, math formalization, experiment plan, and dataset card.
- **ExperimentRunner** runs an experimental simulation.
- **ReviewerSimulatorAgent** generates critique and debate.
- **ReportAgent** drafts the final report.
- **ReviewerAgent / FactualityEvalAgent / VerificationAgent** stress-test the report.

The frontend visualizes each step in real time, including progress, critiques, debate, metrics, and export flows.

---


## Does It Run Real Experiments?

Short answer: **it runs real code execution, but primarily as a simulation framework**, not as a production scientific benchmark stack.

- The backend endpoint `/api/run-experiment` executes actual Node.js ML-library training/evaluation for tabular tasks (e.g., random forest, logistic regression, KNN/naive Bayes), computes metrics, and returns structured outputs.
- If a Kaggle dataset is provided and credentials are valid, the backend attempts a real dataset download + parsing path before training.
- Some experiment artifacts are still synthetic/simulated by design (for example: parts of generated logs, ablation deltas, and fallback behavior), so the system should be treated as a **research copilot simulator**, not a publication-grade reproducibility engine.


## UI Walkthrough

The UI is designed as a single-page research cockpit where users can configure a run, watch the pipeline progress live, and inspect outputs at each stage.

### Main UI areas

- **Input + settings panel**: enter the topic, set experiment knobs (dataset size, feature complexity, noise/data type), and provide optional API/Kaggle credentials stored locally for convenience.
- **Live pipeline status**: shows the active stage (`refining_topic`, `searching`, `designing`, `experimenting`, `reporting`, etc.) and incremental progress updates from the orchestrator.
- **Literature/results panes**: surfaces discovered papers, hypothesis text, experiment plan, model metrics, reviewer critiques, and debate transcript.
- **Final report view**: renders markdown/math-heavy report content and supports export to PDF.

### Interaction model

- The frontend keeps a central `AppState` and updates it incrementally via callbacks from `ResearchEngine.run(...)`, so the user sees partial results instead of waiting for a full blocking completion.
- UI components are optimized for transparency: users can inspect not just the final answer, but also intermediate evidence, critiques, and validation artifacts.

---

## System Architecture

### 1) Frontend (React + Vite)

The frontend (`src/App.tsx`) acts as an orchestration UI:

- Stores full workflow state (`AppState`) in React state.
- Captures user settings (API keys, Kaggle credentials, theme) in `localStorage`.
- Streams workflow progress and status updates from the research engine.
- Renders literature, hypotheses, plans, experiment outputs, debate, and final report.
- Exports report content to PDF using `html2pdf.js`.

### 2) Client-Side Research Orchestrator

`src/services/researchEngine.ts` is the main coordinator in the browser runtime:

- Prevents parallel runs via `isRunning` guard.
- Clears vector memory between sessions.
- Runs a staged, partially parallelized pipeline.
- Performs iterative refinement (up to 3 workflow iterations).
- Triggers post-report factuality + verification checks and optional report refinement.

### 3) Agent Layer

`src/services/agents.ts` contains domain-specific agents and retrieval logic:

- Query optimization for literature search.
- ArXiv/OpenAlex retrieval + fallback search strategies.
- Semantic reranking using embeddings.
- Citation traversal and paper chunk handling.
- Hypothesis, design, critique, report-generation, and verification helpers.

### 4) Backend API Layer

`api/index.ts` provides the server-side capabilities that are expensive or operationally sensitive:

- Express server + JSON APIs.
- Rate-limited arXiv queue processor.
- Kaggle dataset download service.
- Tabular predictor simulation using multiple ML models and stacking.

### 5) Shared Types + Utilities

- `src/types.ts`: canonical interfaces for papers, hypotheses, experiments, reports, critiques, and app status.
- `src/lib/algorithms.ts`: deterministic ranking/validation helpers.
- `src/lib/jsonUtils.ts`: resilient JSON handling.
- `src/services/apiClient.ts`: retry/backoff/timeout wrapper for robust API calls.

### 6) Lightweight Vector Store

`src/services/vectorStore.ts` provides in-memory semantic retrieval:

- Batch embedding ingestion (`embedTexts`) for chunk collections.
- Cosine-similarity search for top matching chunks.
- Per-run lifecycle reset (`clear()`).

---


## Example Research Question and Expected Outcome

**Question:** “How does dataset noise and class imbalance jointly affect the performance gap between ensemble models and linear models on tabular classification tasks?”

### Why this question fits this project

- The experiment endpoint exposes controllable knobs such as dataset noise and classification task settings, making it suitable for structured sensitivity studies.
- The result schema already returns comparable metrics (accuracy/F1/precision/recall) for an ensemble-style predictor and a linear baseline.

### Practical study design in this app

1. Hold feature complexity and sample size constant for a baseline run.
2. Sweep **noise** from low to high values.
3. For each noise level, run multiple class-balance settings (balanced → moderately imbalanced → highly imbalanced).
4. Compare the performance gap:
   - `gap_accuracy = ensemble_accuracy - linear_accuracy`
   - `gap_f1 = ensemble_f1 - linear_f1` (usually the most informative under imbalance)
5. Plot gaps versus noise for each imbalance bucket and look for interaction effects.

### Expected pattern (typical)

- With **low noise + balanced classes**, ensemble and linear models can be relatively close.
- As **noise increases**, both degrade, but ensembles often retain a larger advantage because they capture non-linear structure and interactions.
- As **class imbalance increases**, the gap is usually more visible in **F1/recall** than raw accuracy; linear baselines can appear deceptively competitive on accuracy while missing minority-class examples.
- Under **high noise + high imbalance**, variance rises and all methods can struggle, but ensembles generally remain more robust than single linear decision boundaries.

### Interpretation guidance

- Prioritize class-sensitive metrics (F1/recall/PR-style analysis) over accuracy alone.
- Repeat runs and report mean ± spread because stochasticity grows in difficult regimes.
- Treat findings as simulation-backed directional evidence, not publication-grade causal proof, unless reproduced on real external datasets.

---

## Research Validity Levels

The system produces a hybrid of empirical ML evaluation signals and LLM-generated research reasoning, where only the experimental layer should be interpreted as quantitatively valid.

### 🟢 Level 1: Empirically valid (strongest part)

These are real measurable outputs from the system:

- Comparative performance of classical ML models on tabular datasets.
- Effect of controlled noise injection on model metrics.
- Effect of class imbalance on precision/recall tradeoffs.
- Stability comparisons across multiple runs.

**Scientific meaning:** these results are experimentally valid within the system’s controlled environment.

### 🟡 Level 2: Directional / observational insights

These are supported trends, not strict proof:

- Interaction effects between dataset properties and model behavior.
- Relative robustness of model families (linear vs ensemble).
- Sensitivity patterns across dataset configurations.

**Important clarification:** these are empirical tendencies, not statistically rigorous causal claims.

### 🔵 Level 3: LLM-driven research reasoning (simulation layer)

These are **not** empirical claims:

- Literature gap identification.
- Hypothesis generation.
- Reviewer critique simulation.
- Report synthesis.

**Important clarification:** these outputs are structured reasoning artifacts, not scientific validation.

### 🧾 What Should NOT Be Interpreted as Scientific Proof

- LLM-generated hypotheses are not discoveries.
- Reviewer critiques are heuristic, not peer review.
- Ablation logs are illustrative unless explicitly computed.
- Literature synthesis is not exhaustive or guaranteed correct.

---

## How the Workflow Works End-to-End

The runtime flow is implemented in `ResearchEngine.run(...)`:

1. **Topic refinement**
   - Converts broad topics into focused research questions unless already highly specific.

2. **Literature discovery**
   - Executes optimized search strategies across arXiv + OpenAlex.
   - De-duplicates results and applies semantic reranking.

3. **Citation verification / unified analysis**
   - Filters for high-confidence, relevant papers.
   - Falls back gracefully if strict verification yields too few hits.

4. **Gap discovery + hypothesis drafting**
   - Extracts gaps and proposes an initial hypothesis from selected papers.

5. **Design + experimentation loop (up to 3 iterations)**
   - Generates contributions, mathematical framing, experiment plan, and dataset card.
   - Runs experiment simulation with configured settings.
   - Runs validation and reviewer simulation in parallel.
   - Refines hypothesis when quality threshold is not met.

6. **Report generation + adversarial checks**
   - Produces a full report draft.
   - Runs reviewer scoring, factuality checks, and novelty/verification checks.
   - Performs one refinement pass if quality/factuality/verification thresholds fail.

7. **Final completion state**
   - Frontend receives completed state containing report + factuality results.

---

## Design Decisions

### Multi-agent specialization over one giant prompt
Each stage uses a narrower responsibility, improving traceability and making failures easier to isolate.

### Deterministic + LLM hybrid
Keyword extraction, validation, and ranking use deterministic helpers where possible, while LLMs handle synthesis-heavy tasks.

### Progressive fault tolerance
The pipeline has layered fallbacks:

- Search strategy fallback when few papers are found.
- Verification fallback to best-available papers.
- Report refinement after adversarial scoring.

### Explicit iteration budget
A maximum iteration cap prevents open-ended loops and bounds latency/cost.

### In-memory semantic context
A simple vector store keeps implementation lightweight while enabling semantic retrieval across extracted paper chunks.

---

## How It Was Built

1. **Type-first domain modeling**
   - The core schema (`Paper`, `Hypothesis`, `ExperimentResult`, `ResearchReport`, etc.) was defined in `src/types.ts`.

2. **Backend simulation capabilities**
   - Express endpoints and tabular simulation logic were added for experiment execution and Kaggle integration.

3. **Agentized research pipeline**
   - Research steps were split into specialized modules in `src/services/agents.ts`.

4. **High-level workflow engine**
   - `ResearchEngine` was implemented to manage status transitions, iterations, and parallel tasks.

5. **Rich interactive UI**
   - `src/App.tsx` was built to show pipeline stage-by-stage progress, settings management, and export features.

6. **Reliability hardening**
   - Request timeout/retry behavior (`apiClient`), fallback search logic, and report verification refinements were added.

---

## Technology and Libraries Used

### Core runtime
- **TypeScript** for typed frontend/backend code.
- **Node.js** runtime.
- **Vite** build tooling.
- **tsx** for TypeScript execution in dev.

### Frontend
- **React 19** for UI.
- **Tailwind CSS v4** + `@tailwindcss/vite` for styling.
- **motion** for animation.
- **lucide-react** for iconography.
- **recharts** for result visualization.
- **react-markdown** + `remark-math` + `rehype-katex` + `katex` for scientific markdown/math rendering.
- **html2pdf.js** for PDF export.
- **clsx** + **tailwind-merge** for class composition.

### Backend / data / parsing
- **express** for HTTP APIs.
- **dotenv** for environment variable loading.
- **fast-xml-parser** for arXiv XML processing.
- **papaparse** for CSV parsing.
- **adm-zip** for Kaggle dataset extraction.

### ML / experimentation simulation
- **ml-random-forest**
- **ml-logistic-regression**
- **ml-knn**
- **ml-naivebayes**
- **ml-matrix**
- **ml-confusion-matrix**

### AI integration
- **@google/genai** for Gemini model access.
- Additional provider integration via local service modules (`gemini.ts`, `deepseek.ts`).

### Robustness utilities
- **jsonrepair** for malformed JSON recovery.

---

## Project Structure

```txt
.
├── api/
│   ├── index.ts              # Express API, arXiv queue, Kaggle + experiment simulation
│   └── experiment.py         # Auxiliary experiment script
├── src/
│   ├── App.tsx               # Main UI and user interaction flow
│   ├── components/
│   │   └── AgentDebate.tsx   # Debate visualization component
│   ├── lib/
│   │   ├── algorithms.ts     # Scoring, selection, validation helpers
│   │   └── jsonUtils.ts      # JSON sanitation helpers
│   ├── services/
│   │   ├── agents.ts         # Research-agent implementations
│   │   ├── apiClient.ts      # HTTP reliability layer
│   │   ├── deepseek.ts       # DeepSeek integration + key rotation
│   │   ├── gemini.ts         # Gemini integration + key rotation
│   │   ├── keyRotator.ts     # Multi-key failover helper
│   │   ├── researchEngine.ts # End-to-end workflow orchestrator
│   │   └── vectorStore.ts    # In-memory semantic retrieval
│   ├── types.ts              # Shared domain types
│   └── main.tsx              # React entry
├── package.json
└── README.md
```

---

## Runtime Configuration

Create `.env.local` (or equivalent runtime env setup) with at minimum:

- `GEMINI_API_KEY` (if using a single Gemini key)

Optional server-side / advanced variables:

- `KAGGLE_USERNAME`
- `KAGGLE_KEY`
- `KAGGLE_API_TOKEN`

The app UI also supports entering multiple API keys in settings for rotation/failover.

---

## Local Development

1. Install dependencies:

```bash
npm install
```

2. Set environment variables.

3. Start dev server:

```bash
npm run dev
```

4. Type-check:

```bash
npm run lint
```

5. Build production bundle:

```bash
npm run build
```

---

## Known Constraints

- Many stages depend on external APIs and model providers; throughput and latency vary.
- Literature quality depends on source coverage and query quality.
- Experiment execution is a simulation-oriented pipeline (not a full AutoML production stack).
- Vector retrieval is in-memory and resets per run.
