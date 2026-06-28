import dotenv from "dotenv";
import path from "path";
import { graph } from "../lib/agent/graph";

// Load environment variables from .env.local
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function runTest() {
  const company = process.argv[2] || "Apple Inc.";
  console.log(`=== RUNNING RESEARCH AGENT CLI TEST FOR: "${company}" ===`);

  try {
    const stream = await graph.stream(
      { 
        companyName: company, 
        executionLog: [`[CLI Test] Initializing test run for ${company}...`] 
      },
      { streamMode: "updates" }
    );

    let finalState: any = { companyName: company };
    for await (const chunk of stream) {
      const nodes = Object.keys(chunk);
      for (const node of nodes) {
        console.log(`\n[✔ Node Completed: ${node}]`);
        console.log("----------------------------------------------------------------------");
        const nodeOutput = (chunk as any)[node];
        finalState = { ...finalState, ...nodeOutput };
        if (nodeOutput.executionLog) {
          // print logs from this step
          const newLogs = nodeOutput.executionLog;
          newLogs.forEach((log: string) => {
            console.log(log);
          });
        }
      }
    }

    console.log("\n======================================================================");
    console.log("=== FINAL ANALYSIS RESULTS SUMMARY ===");
    console.log("======================================================================");
    console.log(`Target Entity:     ${finalState.companyName}`);
    console.log(`Resolved Name:     ${finalState.companyProfile?.name || "Unavailable"}`);
    console.log(`Sector/Industry:   ${finalState.companyProfile?.sector || "Unavailable"} / ${finalState.companyProfile?.industry || "Unavailable"}`);
    console.log(`Solvency Metrics:  Rev=${finalState.financialMetrics?.revenue}, Profit=${finalState.financialMetrics?.profit}, Debt=${finalState.financialMetrics?.debt}`);
    console.log(`Market Sentiment:  ${finalState.marketSentiment?.sentiment || "Unavailable"} (Score: ${finalState.marketSentiment?.score || 0}/100)`);
    console.log(`Investment Action: ${finalState.decision}`);
    console.log(`Confidence Level:  ${finalState.confidenceScore}%`);
    console.log(`Key Pillars:       ${(finalState.rationale || []).join(" | ")}`);
    console.log("======================================================================\n");
    console.log("=== CLI Run Completed Successfully ===");
  } catch (err) {
    console.error("Test sequence failed:", err);
    process.exit(1);
  }
}

runTest();
