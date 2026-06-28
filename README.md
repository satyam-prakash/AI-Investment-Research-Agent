# AI Investment Research Agent

An institutional-grade Full-Stack Equity Analysis Agent built using **Next.js (App Router)**, **LangGraph.js**, and **Google Gemini 2.5 Flash**. The agent executes automated, systematic research loops and evaluates target corporations to provide explainable investment recommendations.

**Live Deployment:** [https://insidellm.vercel.app](https://insidellm.vercel.app)

---

## 1. Project Overview

The AI Investment Research Agent accepts any arbitrary company name and traverses a multi-stage directed graph to perform due diligence. It automatically gathers company profiles, audits core financial metrics, evaluates news sentiment, assesses competitive or regulatory risks, and executes validation checks. The final output is an explainable decision (**INVEST**, **PASS**, or **UNDER_REVIEW**) accompanied by a confidence score, structured rationale, and a detailed research memorandum.

### Core Strengths:
- **Real-Time Progress Streaming**: Graph traversal events and execution logs are streamed live to the client terminal using Server-Sent Events (SSE).
- **Data Integrity Guardrails**: Implements strict data constraints—never fabricating numbers and gracefully marking missing parameters as `unavailable`.
- **Failsafe Determinations**: Automatically flags low-quality data environments and defaults to `UNDER_REVIEW` instead of issuing speculative recommendations.

---

## 2. System Architecture

The following diagram illustrates the decoupled frontend-backend data pipeline and real-time streaming structure:

```mermaid
graph TD
  A[Next.js UI Page] -- 1. POST /api/research {companyName} --> B[SSE API Route Handler]
  B -- 2. Compile & Execute --> C[LangGraph Workflow]
  C -- 3. Yields Node Updates --> B
  B -- 4. Streams SSE Chunks --> A
  
  subgraph LangGraph Lifecycle
    direction TB
    START((START)) --> CR[Company Research Node]
    CR --> FA[Financial Analysis Node]
    FA --> NA[News Analysis Node]
    NA --> RA[Risk & Opp Node]
    RA --> DR{Data Validation Router}
    
    DR -- "Incomplete Data (First Pass)" --> AR[Additional Research Node]
    AR --> DE[Decision Engine]
    DR -- "Sufficient Data" --> DE
    
    DE --> EG[Explanation Generator]
    EG --> END((END))
  end
```

---

## 3. Agent Workflow Details

1. **Company Research Node**: Resolves the exact corporate entity name, sector, industry, and core description.
2. **Financial Analysis Node**: Audits financials (revenue, profit, debt, market cap, valuation ratios). If data is not found in search results, it sets the fields to the string `unavailable` to prevent hallucinations.
3. **News Sentiment Node**: Fetches recent headlines and assigns a sentiment rating from 0 (negative) to 100 (positive).
4. **Risk & Opportunity Node**: Evaluates industry tailwinds, regulatory headwinds, and macro threats.
5. **Data Validation Router**: Triggers a conditional edge. If critical financials (Revenue, Profit, Market Cap) are missing, it diverts flow to the **Additional Research Node** (which attempts a second pass targeted search). Loop prevention flags prevent infinite routing cycles.
6. **Decision Engine**: Consolidates all state updates. If key financial indicators remain unavailable, it automatically issues a failsafe `UNDER_REVIEW` recommendation. Otherwise, it compiles an `INVEST` or `PASS` recommendation.
7. **Explanation Generator**: Synthesizes the final markdown memorandum detailing the executive summary, financials, risks, and rationale.

---

## 4. Key Decisions & Trade-offs

| Decision | Selected Option | Alternative Explored | Trade-off / Rationale |
| :--- | :--- | :--- | :--- |
| **Streaming Protocol** | **Server-Sent Events (SSE)** | WebSockets (WS) / Polling | SSE is native to HTTP, lightweight, and supports unidirectional text streaming perfectly, avoiding WS connection overhead. |
| **LLM Provider** | **Gemini 2.5 Flash** | GPT-4o-mini | Flash offers rapid inference times, an exceptionally large context window, and native JSON output support at a lower token cost. |
| **Offline Performance** | **Dual Simulation Fallback** | Hard Fail on missing API key | Ensures a high-fidelity, interactive, and responsive user experience even if no Gemini or Tavily API keys are present. |
| **Router Loop Safety** | **Step-based Guardrail** | Recursive Retry Limit | Tracking node completion state prevents circular routing loops and eliminates runaway token consumption. |

---

## 5. How to Run Locally

### Prerequisites
- Node.js version **v20+** (tested on v24.13.0)
- npm version **10+**

### Step 1: Clone and Install
In the project root directory, run:
```bash
npm install
```

### Step 2: Configure Environment
Create a `.env.local` file by copying the template:
```bash
cp .env.example .env.local
```
Configure your keys inside `.env.local`:
- **`GEMINI_API_KEY`**: (Required for live AI runs) Your Google AI Studio API key.
- **`TAVILY_API_KEY`**: (Optional) For live Google web searching. If omitted, the agent will rely on the LLM's internal knowledge base.

*Note: If no `GEMINI_API_KEY` is supplied, the agent automatically activates a premium high-fidelity simulator mode to demonstrate the complete, interactive graph cycle.*

### Step 3: Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the interactive dashboard.

### Step 4: Run the CLI Test Tool
You can test the LangGraph workflow directly from your command line:
```bash
npx tsx src/scripts/test-agent.ts "Apple Inc."
```

---

## 6. Example Runs

### Case A: Apple Inc. (Decision: **INVEST**)
- **State Outcome**: High-quality financials verified ($385.7B Revenue, $93.7B Profit, $106.6B Debt, $3.45T Market Cap). News sentiment is positive (Score: 82).
- **Rationale**: An unmatched brand moat, recurring services revenue, and robust balance sheet solvency offset geopolitical supply chain risks.

### Case B: Tesla Inc. (Decision: **PASS**)
- **State Outcome**: Financials verified, but operating margins have compressed to 9.2%. News sentiment neutral (Score: 55).
- **Rationale**: The stock carries an extremely high valuation premium (P/E of 58) in a sector currently experiencing intense price competition and EV demand moderation.

### Case C: Aperture Science (Decision: **UNDER_REVIEW**)
- **State Outcome**: Public queries return no SEC filings or verified financials (Metrics: `unavailable`).
- **Data Router**: Enters `additionalResearch` node for deeper checks. Metrics remain missing.
- **Failsafe**: The decision engine triggers the safety protocol and returns `UNDER_REVIEW` with 90% confidence rather than making a speculative guess.

---

## 7. Future Enhancements

1. **Vector Document Store**: Support drag-and-drop PDF uploads of corporate SEC filings (10-K/10-Q) to extract granular financial ratios via RAG.
2. **Multi-Agent Consensus**: Introduce separate "Bull" and "Bear" sub-agents to debate the target company before the Decision Engine registers the final recommendation.
3. **Database Caching**: Store finalized research runs in a database (e.g. Supabase or Redis) to avoid redundant search queries and optimize token consumption.
