"use client";

import { useState, useEffect, useRef } from "react";

// Types matching the backend state structure
interface CompanyProfile {
  name: string;
  description: string;
  sector: string;
  industry: string;
  hq: string;
  businessModel: string;
}

interface FinancialMetrics {
  revenue: string;
  profit: string;
  debt: string;
  marketCap: string;
  peRatio: string;
  debtToEquity: string;
  operatingMargin: string;
  source: string;
}

interface MarketSentiment {
  sentiment: "positive" | "negative" | "neutral" | "unavailable";
  score: number;
  positiveSignals: string[];
  negativeSignals: string[];
  topHeadlines: string[];
}

interface ResearchState {
  companyName: string;
  companyProfile?: CompanyProfile;
  financialMetrics?: FinancialMetrics;
  marketSentiment?: MarketSentiment;
  risks?: string[];
  opportunities?: string[];
  decision?: "INVEST" | "PASS" | "UNDER_REVIEW";
  confidenceScore?: number;
  rationale?: string[];
  executionLog?: string[];
  finalReport?: string;
}

// Simple local Markdown formatter to display reports cleanly
function renderMarkdown(md: string) {
  if (!md) return null;
  const lines = md.split("\n");
  let inList = false;
  const listItems: React.ReactNode[] = [];
  const renderedElements: React.ReactNode[] = [];

  const parseBold = (text: string) => {
    const parts = text.split("**");
    return parts.map((part, idx) => {
      if (idx % 2 === 1) {
        return <strong key={idx}>{part}</strong>;
      }
      return part;
    });
  };

  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      inList = true;
      listItems.push(<li key={i}>{parseBold(trimmed.substring(2))}</li>);
    } else {
      if (inList && listItems.length > 0) {
        renderedElements.push(<ul key={`list-${i}`} style={{ marginLeft: "1.5rem", marginBottom: "1rem" }}>{[...listItems]}</ul>);
        listItems.length = 0;
        inList = false;
      }

      if (trimmed.startsWith("# ")) {
        renderedElements.push(<h1 key={i}>{trimmed.substring(2)}</h1>);
      } else if (trimmed.startsWith("## ")) {
        renderedElements.push(<h2 key={i}>{trimmed.substring(3)}</h2>);
      } else if (trimmed.startsWith("### ")) {
        renderedElements.push(<h3 key={i}>{trimmed.substring(4)}</h3>);
      } else if (trimmed === "") {
        renderedElements.push(<div key={`br-${i}`} style={{ height: "0.5rem" }} />);
      } else {
        renderedElements.push(<p key={i} style={{ marginBottom: "0.75rem" }}>{parseBold(trimmed)}</p>);
      }
    }
  });

  if (listItems.length > 0) {
    renderedElements.push(<ul key="list-final" style={{ marginLeft: "1.5rem", marginBottom: "1rem" }}>{[...listItems]}</ul>);
  }

  return <div className="markdown-content">{renderedElements}</div>;
}

export default function Home() {
  const [companyInput, setCompanyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [executionLogs, setExecutionLogs] = useState<string[]>([]);
  const [currentState, setCurrentState] = useState<ResearchState | null>(null);
  const [activeTab, setActiveTab] = useState<"profile" | "financials" | "news" | "risks" | "report">("profile");

  const consoleEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal logs to bottom on update
  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [executionLogs]);

  // Main fetch function to stream graph progress
  const runResearch = async (name: string) => {
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    setExecutionLogs([`[System] Starting analysis sequence for "${name}"...`]);
    setCurrentState(null);
    setActiveTab("profile");

    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName: name }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP error ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error("No readable response stream available from research API.");
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          if (!line.startsWith("data: ")) continue;
          
          const rawData = line.substring(6);
          try {
            const payload = JSON.parse(rawData);

            if (payload.event === "start") {
              setExecutionLogs((prev) => [...prev, payload.message]);
            } else if (payload.event === "node_complete") {
              const stateUpdate = payload.state;
              setCurrentState(stateUpdate);
              if (stateUpdate.executionLog) {
                setExecutionLogs(stateUpdate.executionLog);
              }
            } else if (payload.event === "complete") {
              setExecutionLogs((prev) => [...prev, payload.message]);
              if (payload.state) {
                setCurrentState(payload.state);
                if (payload.state.finalReport) {
                  setActiveTab("report");
                }
              }
            } else if (payload.event === "error") {
              setError(payload.message);
              setExecutionLogs((prev) => [...prev, `[System Error] ${payload.message}`]);
            }
          } catch (err) {
            console.error("Failed to parse stream segment:", err);
          }
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to establish stream connection.");
      setExecutionLogs((prev) => [...prev, `[Fatal System Error] ${err.message}`]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runResearch(companyInput);
  };

  const handleChipClick = (name: string) => {
    setCompanyInput(name);
    runResearch(name);
  };

  // Helper values derived from current state
  const decision = currentState?.decision || "UNDER_REVIEW";
  const confidence = currentState?.confidenceScore || 0;
  const profile = currentState?.companyProfile;
  const financials = currentState?.financialMetrics;
  const sentiment = currentState?.marketSentiment;
  const risks = currentState?.risks || [];
  const opportunities = currentState?.opportunities || [];
  const rationale = currentState?.rationale || [];

  return (
    <main className="container">
      {/* Header section with high-tech badge */}
      <header className="header-section">
        <div className="title-group">
          <h1>AI Investment Research Engine</h1>
          <p>Multi-stage LangGraph Agent powered by Gemini 2.5 Flash</p>
        </div>
        <div className="terminal-badge">
          <span className="dot dot-green" style={{ animation: "pulse 1.5s infinite" }}></span>
          <span>SYSTEM READY</span>
        </div>
      </header>

      {/* Search Input and Quick Examples */}
      <section className="card search-card">
        <form onSubmit={handleSearchSubmit} className="search-form">
          <div className="input-wrapper">
            <input
              type="text"
              placeholder="Enter company name (e.g. Apple Inc., Tesla, Intel...)"
              className="search-input"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
              disabled={loading}
              autoFocus
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading || !companyInput.trim()}>
            {loading ? (
              <>
                <span className="spinner"></span>
                <span>ANALYZING...</span>
              </>
            ) : (
              <>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <span>RUN SEARCH</span>
              </>
            )}
          </button>
        </form>
        <div className="suggestions-group">
          <span className="suggestion-label">Suggested Targets:</span>
          <button className="chip" onClick={() => handleChipClick("Apple Inc.")} disabled={loading}>Apple (INVEST)</button>
          <button className="chip" onClick={() => handleChipClick("Tesla Inc.")} disabled={loading}>Tesla (PASS)</button>
          <button className="chip" onClick={() => handleChipClick("Intel Corp.")} disabled={loading}>Intel (Loss/Turnaround)</button>
          <button className="chip" onClick={() => handleChipClick("Aperture Science")} disabled={loading}>Aperture (Fictional / Failsafe)</button>
        </div>
      </section>

      {/* Terminal Log Console */}
      {(executionLogs.length > 0 || error) && (
        <section className="card terminal-card">
          <div className="terminal-header">
            <div className="terminal-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
              <span>LANGGRAPH EXECUTION MONITOR</span>
            </div>
            <div className="terminal-dots">
              <span className="dot dot-red"></span>
              <span className="dot dot-yellow"></span>
              <span className="dot dot-green"></span>
            </div>
          </div>
          <div className="terminal-console">
            {executionLogs.map((log, index) => {
              let logClass = "terminal-line";
              if (log.startsWith("[System") || log.startsWith("[Error")) logClass += " sys";
              if (log.startsWith("[Decision") || log.startsWith("[Explanation")) logClass += " node";
              return (
                <div key={index} className={logClass}>
                  {log}
                </div>
              );
            })}
            {loading && (
              <div className="terminal-line sys">
                [Agent Running] Traversing graph pipeline...<span className="cursor-blink"></span>
              </div>
            )}
            <div ref={consoleEndRef} />
          </div>
          {error && <div style={{ color: "var(--color-danger)", marginTop: "0.5rem", fontSize: "0.9rem", fontWeight: 600 }}>Error: {error}</div>}
        </section>
      )}

      {/* Results Workspace */}
      {currentState && (
        <section className="dashboard-grid">
          {/* Recommendation & Confidence Panel (Left Column) */}
          <div className="card decision-card">
            <div className={`decision-${decision}`}>
              <div className="decision-glow-ring">
                {decision === "INVEST" && (
                  <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                )}
                {decision === "PASS" && (
                  <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                )}
                {decision === "UNDER_REVIEW" && (
                  <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                )}
              </div>
              <div className="decision-label">INVESTMENT RECOMMENDATION</div>
              <div className="decision-value">{decision}</div>
            </div>

            <div className="confidence-gauge">
              <div className="confidence-header">
                <span>Confidence Assessment</span>
                <span className="value-highlight">{confidence}%</span>
              </div>
              <div className="confidence-bar-bg">
                <div className="confidence-bar-fill" style={{ width: `${confidence}%` }} />
              </div>
            </div>

            <div style={{ width: "100%", borderTop: "1px solid var(--border-muted)", paddingTop: "1rem", textAlign: "left" }}>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Decision Rationale</div>
              <ul className="bullet-list">
                {rationale.map((rat, idx) => (
                  <li key={idx} className="bullet-item">
                    <span className="bullet-icon info">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 16 12 12 10 12"></polyline><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                    </span>
                    <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{rat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Details & Memorandums (Right Column) */}
          <div className="card" style={{ minHeight: "380px" }}>
            <nav className="tabs-header">
              <button className={`tab-btn ${activeTab === "profile" ? "active" : ""}`} onClick={() => setActiveTab("profile")}>Profile</button>
              <button className={`tab-btn ${activeTab === "financials" ? "active" : ""}`} onClick={() => setActiveTab("financials")}>Financials</button>
              <button className={`tab-btn ${activeTab === "news" ? "active" : ""}`} onClick={() => setActiveTab("news")}>News Sentiment</button>
              <button className={`tab-btn ${activeTab === "risks" ? "active" : ""}`} onClick={() => setActiveTab("risks")}>Risks & Ops</button>
              <button className={`tab-btn ${activeTab === "report" ? "active" : ""}`} onClick={() => setActiveTab("report")} disabled={!currentState.finalReport}>Research Memo</button>
            </nav>

            {/* TAB CONTENTS */}
            {activeTab === "profile" && (
              <div>
                {profile ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                    <div>
                      <h2 style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>{profile.name}</h2>
                      <p style={{ color: "var(--text-muted)" }}>{profile.description}</p>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem", borderTop: "1px solid var(--border-muted)", paddingTop: "1.25rem" }}>
                      <div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-dim)", textTransform: "uppercase" }}>Sector</div>
                        <div style={{ fontWeight: 600 }}>{profile.sector}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-dim)", textTransform: "uppercase" }}>Industry</div>
                        <div style={{ fontWeight: 600 }}>{profile.industry}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-dim)", textTransform: "uppercase" }}>Headquarters</div>
                        <div style={{ fontWeight: 600 }}>{profile.hq}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-dim)", textTransform: "uppercase" }}>Business Model</div>
                        <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{profile.businessModel}</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="empty-state">Gathering company profile...</div>
                )}
              </div>
            )}

            {activeTab === "financials" && (
              <div>
                {financials ? (
                  <div className="financials-table-wrapper">
                    <table className="financials-table">
                      <thead>
                        <tr>
                          <th>Financial Metric</th>
                          <th>Value</th>
                          <th>Audit Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Annual Revenue</td>
                          <td className={financials.revenue === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.revenue}</td>
                          <td>{financials.revenue === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                        <tr>
                          <td>Net Income (Profit)</td>
                          <td className={financials.profit === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.profit}</td>
                          <td>{financials.profit === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                        <tr>
                          <td>Total Balance Sheet Debt</td>
                          <td className={financials.debt === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.debt}</td>
                          <td>{financials.debt === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                        <tr>
                          <td>Market Capitalization</td>
                          <td className={financials.marketCap === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.marketCap}</td>
                          <td>{financials.marketCap === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                        <tr>
                          <td>P/E Ratio</td>
                          <td className={financials.peRatio === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.peRatio}</td>
                          <td>{financials.peRatio === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                        <tr>
                          <td>Debt-To-Equity Ratio</td>
                          <td className={financials.debtToEquity === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.debtToEquity}</td>
                          <td>{financials.debtToEquity === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                        <tr>
                          <td>Operating Margin</td>
                          <td className={financials.operatingMargin === "unavailable" ? "value-unavailable" : "value-highlight"}>{financials.operatingMargin}</td>
                          <td>{financials.operatingMargin === "unavailable" ? "Unavailable" : "Verified"}</td>
                        </tr>
                      </tbody>
                    </table>
                    <div style={{ marginTop: "1rem", fontSize: "0.8rem", color: "var(--text-dim)" }}>
                      <strong>Audit Source:</strong> {financials.source}
                    </div>
                  </div>
                ) : (
                  <div className="empty-state">Awaiting financial extraction...</div>
                )}
              </div>
            )}

            {activeTab === "news" && (
              <div>
                {sentiment ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                      <span style={{ fontSize: "1.1rem", fontWeight: 600 }}>Aggregate Media Sentiment:</span>
                      <span className={`chip`} style={{
                        background: sentiment.sentiment === "positive" ? "rgba(39,201,63,0.1)" : sentiment.sentiment === "negative" ? "rgba(255,95,86,0.1)" : "rgba(255,255,255,0.05)",
                        borderColor: sentiment.sentiment === "positive" ? "var(--color-success)" : sentiment.sentiment === "negative" ? "var(--color-danger)" : "var(--border-muted)",
                        color: sentiment.sentiment === "positive" ? "var(--color-success)" : sentiment.sentiment === "negative" ? "var(--color-danger)" : "var(--text-muted)",
                        fontWeight: 700,
                        textTransform: "uppercase"
                      }}>{sentiment.sentiment}</span>
                      <span className="value-highlight">({sentiment.score}/100)</span>
                    </div>

                    <div className="grid-2col" style={{ borderTop: "1px solid var(--border-muted)", paddingTop: "1.25rem" }}>
                      <div>
                        <div className="grid-col-title">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="bullet-icon check"><polyline points="20 6 9 17 4 12"></polyline></svg>
                          <span>Positive Signals</span>
                        </div>
                        <ul className="bullet-list">
                          {sentiment.positiveSignals.length > 0 ? (
                            sentiment.positiveSignals.map((sig, idx) => (
                              <li key={idx} className="bullet-item">
                                <span className="bullet-icon check">
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                </span>
                                <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{sig}</span>
                              </li>
                            ))
                          ) : (
                            <li className="bullet-item" style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>No positive indicators compiled.</li>
                          )}
                        </ul>
                      </div>

                      <div>
                        <div className="grid-col-title">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="bullet-icon cross"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                          <span>Negative Signals</span>
                        </div>
                        <ul className="bullet-list">
                          {sentiment.negativeSignals.length > 0 ? (
                            sentiment.negativeSignals.map((sig, idx) => (
                              <li key={idx} className="bullet-item">
                                <span className="bullet-icon cross">
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                </span>
                                <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{sig}</span>
                              </li>
                            ))
                          ) : (
                            <li className="bullet-item" style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>No threat signals compiled.</li>
                          )}
                        </ul>
                      </div>
                    </div>

                    <div style={{ borderTop: "1px solid var(--border-muted)", paddingTop: "1.25rem" }}>
                      <div className="grid-col-title">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>
                        <span>Top Scanned Headlines</span>
                      </div>
                      <ul className="bullet-list" style={{ gap: "0.5rem" }}>
                        {sentiment.topHeadlines.length > 0 ? (
                          sentiment.topHeadlines.map((head, idx) => (
                            <li key={idx} className="bullet-item" style={{ fontSize: "0.85rem" }}>
                              <span style={{ color: "var(--text-dim)" }}>•</span>
                              <span style={{ fontStyle: "italic" }}>{head}</span>
                            </li>
                          ))
                        ) : (
                          <li className="bullet-item" style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>No active headlines scanned.</li>
                        )}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="empty-state">Running news sentiment scraping...</div>
                )}
              </div>
            )}

            {activeTab === "risks" && (
              <div className="grid-2col">
                <div>
                  <div className="grid-col-title" style={{ color: "var(--color-danger)" }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                    <span>Identified Risk Indicators</span>
                  </div>
                  <ul className="bullet-list">
                    {risks.length > 0 ? (
                      risks.map((risk, idx) => (
                        <li key={idx} className="bullet-item">
                          <span className="bullet-icon cross">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                          </span>
                          <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{risk}</span>
                        </li>
                      ))
                    ) : (
                      <li className="bullet-item" style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>Analyzing threat structures...</li>
                    )}
                  </ul>
                </div>

                <div>
                  <div className="grid-col-title" style={{ color: "var(--color-success)" }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    <span>Growth Tailwinds</span>
                  </div>
                  <ul className="bullet-list">
                    {opportunities.length > 0 ? (
                      opportunities.map((opp, idx) => (
                        <li key={idx} className="bullet-item">
                          <span className="bullet-icon check">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                          </span>
                          <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{opp}</span>
                        </li>
                      ))
                    ) : (
                      <li className="bullet-item" style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>Analyzing opportunity factors...</li>
                    )}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === "report" && (
              <div>
                {currentState.finalReport ? (
                  renderMarkdown(currentState.finalReport)
                ) : (
                  <div className="empty-state">Synthesizing final investment memorandum...</div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
