import { NextRequest } from "next/server";
import { graph } from "@/lib/agent/graph";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { companyName } = await req.json();
    if (!companyName || typeof companyName !== "string" || !companyName.trim()) {
      return Response.json({ error: "companyName is required" }, { status: 400 });
    }

    const encoder = new TextEncoder();
    
    const stream = new ReadableStream({
      async start(controller) {
        const sendUpdate = (data: any) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          sendUpdate({ 
            event: "start", 
            message: `[System] Bootstrapping Research Graph for "${companyName}"...` 
          });

          // Execute LangGraph and stream node updates
          const graphStream = await graph.stream(
            { 
              companyName: companyName.trim(),
              executionLog: [`[System] Initiating research pipeline for "${companyName.trim()}"...`]
            },
            { streamMode: "updates" }
          );

          // We accumulate state updates to stream the aggregate back
          let accumulatedState: any = {
            companyName: companyName.trim()
          };

          for await (const chunk of graphStream) {
            const nodeNames = Object.keys(chunk);
            for (const nodeName of nodeNames) {
              const nodeOutput = (chunk as any)[nodeName];
              
              // Accumulate new fields
              accumulatedState = {
                ...accumulatedState,
                ...nodeOutput,
                // Combine array updates if they exist and are lists, else use nodeOutput value
                risks: nodeOutput.risks ? (accumulatedState.risks || []).concat(nodeOutput.risks) : (accumulatedState.risks || []),
                opportunities: nodeOutput.opportunities ? (accumulatedState.opportunities || []).concat(nodeOutput.opportunities) : (accumulatedState.opportunities || []),
                rationale: nodeOutput.rationale ? (accumulatedState.rationale || []).concat(nodeOutput.rationale) : (accumulatedState.rationale || []),
                executionLog: nodeOutput.executionLog ? (accumulatedState.executionLog || []).concat(nodeOutput.executionLog) : (accumulatedState.executionLog || []),
              };

              // De-duplicate array items (e.g. logs) to ensure neat UI listing
              if (accumulatedState.executionLog) {
                accumulatedState.executionLog = Array.from(new Set(accumulatedState.executionLog));
              }
              if (accumulatedState.risks) {
                accumulatedState.risks = Array.from(new Set(accumulatedState.risks));
              }
              if (accumulatedState.opportunities) {
                accumulatedState.opportunities = Array.from(new Set(accumulatedState.opportunities));
              }
              if (accumulatedState.rationale) {
                accumulatedState.rationale = Array.from(new Set(accumulatedState.rationale));
              }

              sendUpdate({
                event: "node_complete",
                node: nodeName,
                state: accumulatedState
              });
            }
          }

          sendUpdate({ 
            event: "complete", 
            message: "[System] Research cycle complete.",
            state: accumulatedState
          });
          controller.close();
        } catch (err: any) {
          sendUpdate({ 
            event: "error", 
            message: err.message || "An unexpected error occurred during research execution." 
          });
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error: any) {
    return Response.json({ error: error.message || "Failed to process search request" }, { status: 500 });
  }
}
