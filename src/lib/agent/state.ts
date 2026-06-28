import { Annotation } from "@langchain/langgraph";

export interface CompanyProfile {
  name: string;
  description: string;
  sector: string;
  industry: string;
  hq: string;
  businessModel: string;
}

export interface FinancialMetrics {
  revenue: string;      // e.g. "$50B" or "unavailable"
  profit: string;       // e.g. "$10B" or "unavailable"
  debt: string;         // e.g. "$5B" or "unavailable"
  marketCap: string;    // e.g. "$800B" or "unavailable"
  peRatio: string;      // e.g. "25.4" or "unavailable"
  debtToEquity: string; // e.g. "0.8" or "unavailable"
  operatingMargin: string; // e.g. "20%" or "unavailable"
  source?: string;
}

export interface MarketSentiment {
  sentiment: "positive" | "negative" | "neutral" | "unavailable";
  score: number; // 0 to 100
  positiveSignals: string[];
  negativeSignals: string[];
  topHeadlines: string[];
}

export const ResearchAgentState = Annotation.Root({
  companyName: Annotation<string>(),
  companyProfile: Annotation<CompanyProfile>(),
  financialMetrics: Annotation<FinancialMetrics>(),
  marketSentiment: Annotation<MarketSentiment>(),
  risks: Annotation<string[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  opportunities: Annotation<string[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  confidenceScore: Annotation<number>({
    reducer: (_, y) => y,
    default: () => 0,
  }),
  decision: Annotation<"INVEST" | "PASS" | "UNDER_REVIEW">({
    reducer: (_, y) => y,
    default: () => "UNDER_REVIEW",
  }),
  rationale: Annotation<string[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  executionLog: Annotation<string[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  currentStep: Annotation<string>({
    reducer: (_, y) => y,
    default: () => "init",
  }),
  isDataSufficient: Annotation<boolean>({
    reducer: (_, y) => y,
    default: () => true,
  }),
  finalReport: Annotation<string>({
    reducer: (_, y) => y,
    default: () => "",
  }),
});

export type ResearchAgentStateType = typeof ResearchAgentState.State;
