import { StateGraph, START, END } from "@langchain/langgraph";
import { ResearchAgentState, ResearchAgentStateType } from "./state";
import {
  companyResearchNode,
  financialAnalysisNode,
  newsAnalysisNode,
  riskAnalysisNode,
  additionalResearchNode,
  decisionEngineNode,
  explanationNode,
} from "./nodes";

// Create the graph building block
const builder = new StateGraph(ResearchAgentState)
  .addNode("companyResearch", companyResearchNode)
  .addNode("financialAnalysis", financialAnalysisNode)
  .addNode("newsAnalysis", newsAnalysisNode)
  .addNode("riskAnalysis", riskAnalysisNode)
  .addNode("additionalResearch", additionalResearchNode)
  .addNode("decisionEngine", decisionEngineNode)
  .addNode("explanation", explanationNode);

// Define linear start flow
builder.addEdge(START, "companyResearch");
builder.addEdge("companyResearch", "financialAnalysis");
builder.addEdge("financialAnalysis", "newsAnalysis");
builder.addEdge("newsAnalysis", "riskAnalysis");

// Define routing function for the Data Validation Router
function validationRouter(state: ResearchAgentStateType): "decisionEngine" | "additionalResearch" {
  // Loop prevention: If we've already done additional research, force decisionEngine
  if (state.currentStep === "additional_research") {
    return "decisionEngine";
  }

  // Check if critical financial metrics are missing or unavailable
  const fin = state.financialMetrics;
  const isMissingFinancials =
    !fin ||
    fin.revenue === "unavailable" ||
    fin.profit === "unavailable" ||
    fin.marketCap === "unavailable";

  if (isMissingFinancials) {
    return "additionalResearch";
  }

  return "decisionEngine";
}

// Add conditional edge from riskAnalysis using the validationRouter
builder.addConditionalEdges("riskAnalysis", validationRouter, {
  decisionEngine: "decisionEngine",
  additionalResearch: "additionalResearch",
});

// From additionalResearch, go directly to decisionEngine (satisfying loop prevention)
builder.addEdge("additionalResearch", "decisionEngine");

// Connect decisionEngine to the final report compiler and then to END
builder.addEdge("decisionEngine", "explanation");
builder.addEdge("explanation", END);

// Compile the graph
export const graph = builder.compile();
