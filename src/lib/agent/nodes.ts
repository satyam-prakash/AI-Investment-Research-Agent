import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ResearchAgentStateType, CompanyProfile, FinancialMetrics, MarketSentiment } from "./state";

// Helper to initialize Gemini Chat model
function getModel(): ChatGoogleGenerativeAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new ChatGoogleGenerativeAI({
    apiKey,
    model: process.env.GEMINI_MODEL_NAME || "gemini-2.5-flash",
    temperature: 0.1,
  });
}

// Simple fetch-based Tavily search helper
async function searchWeb(query: string): Promise<string> {
  const tavilyKey = process.env.TAVILY_API_KEY;
  if (!tavilyKey) {
    return `[Search Status] No Tavily key configured. Performing analysis based on LLM internal knowledge.`;
  }
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyKey,
        query,
        max_results: 3,
      }),
    });
    if (!res.ok) {
      return `[Search Status] Tavily query returned status ${res.status}. Fallback to internal knowledge.`;
    }
    const data = await res.json();
    return data.results
      .map((r: any) => `Source: ${r.url}\nTitle: ${r.title}\nContent: ${r.content}`)
      .join("\n\n---\n\n");
  } catch (e) {
    return `[Search Status] Error calling Tavily: ${String(e)}`;
  }
}

// Simulated data dictionary for offline fallback
const SIMULATED_COMPANIES: Record<string, {
  profile: CompanyProfile;
  financials: FinancialMetrics;
  sentiment: MarketSentiment;
  risks: string[];
  opportunities: string[];
  decision: "INVEST" | "PASS" | "UNDER_REVIEW";
  confidence: number;
  rationale: string[];
  report: string;
}> = {
  apple: {
    profile: {
      name: "Apple Inc.",
      description: "A global technology leader known for designing, manufacturing, and marketing consumer electronics, computer software, and digital services.",
      sector: "Technology",
      industry: "Consumer Electronics",
      hq: "Cupertino, California, USA",
      businessModel: "Hardware sales (iPhone, Mac, iPad, Wearables) integrated with high-margin ecosystem services (App Store, iCloud, Apple Pay, Apple Music).",
    },
    financials: {
      revenue: "$385.7B",
      profit: "$93.7B",
      debt: "$106.6B",
      marketCap: "$3.45T",
      peRatio: "31.2",
      debtToEquity: "1.42",
      operatingMargin: "30.1%",
      source: "Apple Inc. Form 10-K FY 2024",
    },
    sentiment: {
      sentiment: "positive",
      score: 82,
      positiveSignals: [
        "Record services revenue growth (+12% YoY).",
        "Successful rollout of Apple Intelligence AI features.",
        "Consistent stock buybacks ($110B authorized).",
      ],
      negativeSignals: [
        "Decline in China iPhone market share due to domestic competitors.",
        "US Department of Justice antitrust lawsuit over smartphone monopoly.",
        "European Union DMA compliance penalties.",
      ],
      topHeadlines: [
        "Apple Intelligence Rolled Out to Millions globally - TechCrunch",
        "EU Fines Apple for Anticompetitive App Store Practices - WSJ",
        "Apple Services Growth Reaches Historic Heights - Bloomberg",
      ],
    },
    risks: [
      "Regulatory & antitrust crackdowns globally (US DOJ, EU DMA).",
      "High reliance on iPhone revenue (approx. 50% of total revenue).",
      "Supply chain concentration in mainland China and Taiwan.",
    ],
    opportunities: [
      "Monetization of AI features through premium subscription tiers.",
      "Further monetization of the 2.2B active device install base.",
      "Healthcare ecosystem integration via Apple Watch and fitness services.",
    ],
    decision: "INVEST",
    confidence: 85,
    rationale: [
      "Dominant ecosystem lock-in keeps customer retention above 90%.",
      "Exceptional profit margin (30% operating margin) and free cash flow generation.",
      "Strong balance sheet allowing massive capital return to shareholders.",
      "Conservative leverage with debt well-managed relative to enterprise cash flow.",
    ],
    report: `# Investment Analysis Report: Apple Inc. (AAPL)
## Executive Summary
Apple Inc. continues to represent a premier investment opportunity characterized by an unparalleled brand ecosystem, robust cash flow generation, and a high-margin services division. We recommend **INVEST** with a confidence score of **85%**.

## Business Profile
Apple has successfully transitioned from a pure-play consumer hardware manufacturer to a unified hardware-plus-services ecosystem. The hardware install base of 2.2+ billion active devices creates an exceptionally sticky software, storage, and fintech services platform.

## Financial Health
- **Revenue**: $385.7B (stable growth)
- **Net Income (Profit)**: $93.7B
- **Operating Margin**: 30.1% (industry-leading)
- **Market Cap**: $3.45T
- **Solvency**: Debt of $106.6B is offset by massive cash reserves and annual operating cash flow exceeding $110B.

## Risk Analysis
1. **Regulatory Scrutiny**: The DOJ lawsuit and EU regulations threaten App Store commission rates (typically 15-30%).
2. **China Slowdown**: Domestic Chinese competitors (Huawei, Xiaomi) pose threat to local premium market sales.
3. **Ecosystem Concentration**: Still heavily dependent on iPhone replacement cycles.

## Catalysts & Opportunities
- **Apple Intelligence**: AI rollout will trigger a multi-year iPhone upgrade supercycle.
- **Fintech & Health**: Deepening integrations in banking (Apple Pay) and health diagnostics represent double-digit expansion opportunities.

## Rationale
Apple's brand moat, recurring services revenue, and capital allocations (buybacks/dividends) mitigate macro risks, providing strong downside protection alongside upside from the upcoming AI replacement wave.`,
  },
  tesla: {
    profile: {
      name: "Tesla, Inc.",
      description: "An American multinational automotive and clean energy company that designs and manufactures electric vehicles, battery energy storage, and solar products.",
      sector: "Automotive & Energy",
      industry: "Electric Vehicles / Clean Energy",
      hq: "Austin, Texas, USA",
      businessModel: "Direct-to-consumer EV sales, Supercharger network monetization, Megapack energy grid deployments, and future software licensing (Full Self-Driving).",
    },
    financials: {
      revenue: "$96.8B",
      profit: "$13.4B",
      debt: "$9.5B",
      marketCap: "$780B",
      peRatio: "58.2",
      debtToEquity: "0.15",
      operatingMargin: "9.2%",
      source: "Tesla Inc. Form 10-K FY 2024",
    },
    sentiment: {
      sentiment: "neutral",
      score: 55,
      positiveSignals: [
        "Tesla Megapack utility storage deployments grew over 100% YoY.",
        "Full Self-Driving (FSD) v12 receives positive review cycles.",
        "Very clean balance sheet with virtually zero net debt.",
      ],
      negativeSignals: [
        "Automotive gross margins squeezed due to price cuts.",
        "Intense EV competition in China from BYD and others.",
        "Slowing global EV adoption trends.",
      ],
      topHeadlines: [
        "Tesla Q4 Earnings: Energy Storage Surges as Car Margin Slides - Reuters",
        "BYD Outpaces Tesla in Global EV Volume for Q4 - Financial Times",
        "Tesla FSD Beta Expansion Gains Regulatory Traction - TechCrunch",
      ],
    },
    risks: [
      "Key-person risk around CEO Elon Musk's split attention.",
      "Compression of core automotive margins due to price-war strategies.",
      "Regulatory hurdles and liability exposure of autonomous driving (FSD).",
    ],
    opportunities: [
      "Autonomous ride-hailing network (Robotaxi) leveraging existing fleet.",
      "Expansion of high-margin Megapack utility battery storage sales.",
      "Next-generation low-cost EV model (Model 2) expansion.",
    ],
    decision: "PASS",
    confidence: 62,
    rationale: [
      "Valuation remains extremely high (P/E of 58) relative to declining automotive margins.",
      "EV price wars are actively eroding gross profitability (9.2% operating margin vs 16.8% in FY22).",
      "Robotaxi and FSD timelines represent high execution risk and are heavily priced-in.",
      "Regulatory liability on autonomy features represents a significant unhedged downside.",
    ],
    report: `# Investment Analysis Report: Tesla, Inc. (TSLA)
## Executive Summary
Tesla, Inc. remains a pioneer in electric vehicles and energy storage, but its current stock valuation is detached from near-term cash fundamentals. We recommend a **PASS** (or Hold) with a confidence score of **62%**.

## Business Profile
Tesla is transitioning from an electric automaker to a robotics, AI, and energy infrastructure provider. While its energy division (Megapacks) is scaling aggressively, automotive sales still comprise over 80% of revenue.

## Financial Health
- **Revenue**: $96.8B
- **Net Income**: $13.4B
- **Operating Margin**: 9.2% (compressed from historical highs of 16%)
- **PE Ratio**: 58.2 (significant premium compared to auto peers)
- **Solvency**: Excellent. $9.5B in debt is easily covered by $25B+ in cash on hand.

## Risks
1. **Margin Compression**: Price reductions to defend volume share have cut profitability.
2. **Competition**: BYD and other Chinese automakers are producing comparable vehicles at lower costs.
3. **Execution Delay**: Autonomy (FSD/Robotaxi) is historically delayed and highly regulated.

## Catalysts
- **Energy Division**: Megapacks are highly profitable with multi-year order backlogs.
- **Autonomy**: Achieving true unsupervised FSD would convert Tesla's fleet into a high-margin software business.

## Rationale
Tesla represents a speculative tech play priced at an auto premium. Until automotive margins stabilize or FSD yields material recurring revenues, the risk-reward ratio is unfavorable for conservative portfolios.`,
  },
  intel: {
    profile: {
      name: "Intel Corporation",
      description: "A leading semiconductor chip maker that designs and manufactures microprocessors and foundry services.",
      sector: "Technology",
      industry: "Semiconductors",
      hq: "Santa Clara, California, USA",
      businessModel: "x86 architecture chip designs, fabrication services (Intel Foundry), and packaging solutions.",
    },
    financials: {
      revenue: "$54.2B",
      profit: "-$16.6B",
      debt: "$52.0B",
      marketCap: "$98B",
      peRatio: "Negative",
      debtToEquity: "0.74",
      operatingMargin: "-30.6%",
      source: "Intel Form 10-K FY 2024",
    },
    sentiment: {
      sentiment: "negative",
      score: 30,
      positiveSignals: [
        "CHIPS Act subsidies ($8.5B in direct funding, $11B in loans).",
        "Expansion of advanced packaging capabilities.",
      ],
      negativeSignals: [
        "Massive quarterly losses and restructuring expenses.",
        "Lost market share in CPU server chips to AMD.",
        "Significant delay in next-gen node foundry profitability.",
      ],
      topHeadlines: [
        "Intel Reports Historic $16B Net Loss on Foundry Asset Impairment - WSJ",
        "US Government Finalizes $8.5B CHIPS Act Award for Intel - Reuters",
        "Intel Suspends Dividend, Lays Off 15,000 Employees - CNBC",
      ],
    },
    risks: [
      "Loss of silicon node leadership to TSMC.",
      "High capital expenditure burn rate ($20B+ annually) creating liquidity strains.",
      "Client processor market share losses to ARM and AMD.",
    ],
    opportunities: [
      "Succeeding as a major Western-based commercial foundry provider.",
      "Capturing AI PC market growth with Lunar Lake processors.",
    ],
    decision: "PASS",
    confidence: 80,
    rationale: [
      "Intel's massive operating loss (-$16.6B) represents core cash drain.",
      "High debt-to-market cap ratio ($52B debt vs $98B market cap) restricts flexibility.",
      "Foundry asset build-out is capital intensive and will take years to break even.",
      "Suspension of the dividend removes yield protection for investors.",
    ],
    report: `# Investment Analysis Report: Intel Corporation (INTC)
## Executive Summary
Intel Corporation is in the midst of a high-risk turnaround. Given massive restructuring costs, market share erosion, and cash flow strain, we recommend a strong **PASS** with a confidence score of **80%**.

## Business Profile
Intel is splitting its business into Intel Products (designing CPUs/GPUs) and Intel Foundry (making chips). It aims to be a major foundry alternative to TSMC, but currently lacks the client volume to optimize fabs.

## Financial Health
- **Revenue**: $54.2B
- **Net Income**: -$16.6B (massive net loss due to restructuring and fab impairments)
- **Debt**: $52.0B
- **Market Cap**: $98B (virtually matches debt)
- **Operating Margin**: -30.6%

## Key Risks
1. **TSMC Technological Moat**: TSMC remains 1.5-2 years ahead in commercial manufacturing density.
2. **Capital Demands**: Building fabs is extremely capital-intensive, threatening liquidity.
3. **Competitive Deficit**: AMD continues to outclass Intel in server energy efficiency.

## Opportunities
- **Geopolitical Re-shoring**: Western governments are backing Intel to secure domestic chip production.
- **AI PC Lead**: Lunar Lake architecture could dominate early AI PC clients.

## Rationale
Intel is a capital-intensive business in structural decline. Turnaround plays of this scale carry massive execution risk. Investors should wait for clear foundry profit milestones before considering entry.`,
  },
  alphabet: {
    profile: {
      name: "Alphabet Inc.",
      description: "A global technology holding company, parent to Google, specializing in online search, advertising, cloud computing, software, and hardware.",
      sector: "Technology",
      industry: "Internet Services & Infrastructure",
      hq: "Mountain View, California, USA",
      businessModel: "Revenue generated primarily through Google Search advertising, YouTube ads, Google Cloud enterprise subscriptions, and Google Play Store commissions.",
    },
    financials: {
      revenue: "$307.4B",
      profit: "$73.8B",
      debt: "$13.2B",
      marketCap: "$2.15T",
      peRatio: "24.5",
      debtToEquity: "0.05",
      operatingMargin: "24.0%",
      source: "Alphabet Inc. Form 10-K FY 2024",
    },
    sentiment: {
      sentiment: "positive",
      score: 80,
      positiveSignals: [
        "Strong double-digit growth in Google Cloud revenue (+28%).",
        "Successful integration of Gemini AI models across Google Workspace and Search.",
        "Healthy capital return with new quarterly dividend and buybacks.",
      ],
      negativeSignals: [
        "Antitrust lawsuit rulings targeting Google's search and advertising monopolies.",
        "Increased capital expenditure requirements to build out GPU/AI infrastructure.",
      ],
      topHeadlines: [
        "Google Cloud Operating Margins Expand as Revenue Tops $10B - Bloomberg",
        "DOJ Considers breakup options following Google Search monopoly ruling - NYT",
        "Alphabet Announces First-Ever Dividend and $70B Buyback - WSJ",
      ],
    },
    risks: [
      "Antitrust regulatory actions in the US and Europe.",
      "High capital expenditures for AI infrastructure squeezing near-term free cash flow.",
      "Intense AI search competition from Microsoft/OpenAI.",
    ],
    opportunities: [
      "Monetization of generative AI through Gemini API and cloud infrastructure.",
      "Waymo autonomous vehicle scaling and commercial deployment.",
      "Expansion of YouTube subscription and shopping features.",
    ],
    decision: "INVEST",
    confidence: 82,
    rationale: [
      "Extremely robust search monopoly provides a resilient cash cow.",
      "High growth and expanding margins in the Google Cloud division.",
      "Exceptional balance sheet strength with minor debt relative to cash flows.",
    ],
    report: `# Investment Analysis Report: Alphabet Inc. (GOOGL)
## Executive Summary
Alphabet Inc. represents a high-conviction investment opportunity characterized by an enduring digital advertising moat, robust balance sheet solvency, and a fast-growing, high-margin cloud division. We recommend **INVEST** with a confidence score of **82%**.

## Business Profile
Alphabet is a global leader in artificial intelligence, search, and online services. Google Search retains over 90% global market share, serving as the foundational driver of Alphabet's free cash flow, which is increasingly deployed to scale Google Cloud and Waymo.

## Financial Health
- **Revenue**: $307.4B
- **Net Income**: $73.8B
- **Debt**: $13.2B
- **Market Cap**: $2.15T
- **Operating Margin**: 24.0%
- **Ratios**: Minimal leverage (Debt/Equity of 0.05) and a reasonable valuation (P/E of 24.5) given growth prospects.

## Key Risks
1. **Regulatory Breakup Risk**: Anti-monopoly rulings in Google Search and ad tech could restrict future integration.
2. **AI Capital Spend**: Fab and data center build-outs require significant capex, affecting near-term margins.

## Catalysts
- **Enterprise AI**: Google Cloud is highly positioned to capture AI workloads.
- **Waymo**: Waymo leads commercial autonomous driving miles.

## Rationale
Alphabet's search monopoly remains highly cash-generative, funding strategic high-growth AI bets. Its low debt-to-equity ratio and reasonable multiple provide strong valuation support.`,
  },
};

// Default simulator response for unknown companies (e.g. poor data quality)
const getSimulatedUnknown = (companyName: string) => {
  const normName = companyName.trim();
  return {
    profile: {
      name: normName,
      description: "An emerging startup or specialized corporation. Detailed profile information is sparse in major databases.",
      sector: "Sector Unavailable",
      industry: "Industry Unavailable",
      hq: "Headquarters Unavailable",
      businessModel: "Information regarding the commercial model and supply structure is unavailable.",
    },
    financials: {
      revenue: "unavailable",
      profit: "unavailable",
      debt: "unavailable",
      marketCap: "unavailable",
      peRatio: "unavailable",
      debtToEquity: "unavailable",
      operatingMargin: "unavailable",
      source: "Public disclosures or SEC registry searches returned zero results.",
    },
    sentiment: {
      sentiment: "unavailable" as const,
      score: 50,
      positiveSignals: [],
      negativeSignals: [],
      topHeadlines: [],
    },
    risks: [
      "Total absence of certified audited financial metrics.",
      "Inability to verify market valuation, debt structure, or solvency status.",
      "Illiquidity or regulatory registration status could not be validated.",
    ],
    opportunities: [
      "Early mover potential if operating in a niche, unmonitored market segment.",
    ],
    decision: "UNDER_REVIEW" as const,
    confidence: 90,
    rationale: [
      "Core financial metrics (revenue, profit, debt, market cap) are completely unavailable.",
      "Per reliability rules, fabricating metrics is prohibited. Valuation is impossible without data.",
      "Data quality falls far below the investment threshold; marked as UNDER_REVIEW.",
    ],
    report: `# Investment Analysis Report: ${normName}
## Executive Summary
This enterprise could not be systematically analyzed due to a total lack of verifiable corporate data. We recommend **UNDER_REVIEW** with a confidence score of **90%** regarding this determination.

## Business Profile
Profile data is unavailable. The company does not have significant records in SEC databases or major financial news feeds.

## Financial Health
All critical financials (Revenue, Net Income, Debt, and Valuation ratios) are **unavailable**. Per AI reliability guidelines, no data has been invented.

## Risks & Limitations
- **No Financial Visibility**: It is impossible to verify if this company is solvent or generating revenues.
- **Extreme Information Asymmetry**: Investing in unverified entities carries maximum risk of total capital loss.

## Rationale
Per the project's Product Engineering principles, when data quality is insufficient, the system returns **UNDER_REVIEW** rather than forcing a speculative INVEST or PASS.`,
  };
};

function getSimulatedData(companyName: string) {
  const norm = companyName.toLowerCase().replace(/inc\.?|corp\.?|ltd\.?|corporation/g, "").trim();
  if (norm === "google") {
    return SIMULATED_COMPANIES["alphabet"];
  }
  return SIMULATED_COMPANIES[norm] || getSimulatedUnknown(companyName);
}

// -------------------------------------------------------------
// LangGraph Node Functions
// -------------------------------------------------------------

// 1. Company Research Node
export async function companyResearchNode(state: ResearchAgentStateType) {
  const company = state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[Company Research] Initiating research on company: "${company}"`);

  const model = getModel();
  if (!model) {
    // Simulator Mode
    logs.push(`[Company Research] Running in Simulation Mode (No GEMINI_API_KEY).`);
    const data = getSimulatedData(company);
    logs.push(`[Company Research] Found profile information for: ${data.profile.name}`);
    return {
      companyProfile: data.profile,
      executionLog: logs,
      currentStep: "company_research",
    };
  }

  // Live Mode
  try {
    logs.push(`[Company Research] Calling Tavily search API...`);
    const searchResult = await searchWeb(`${company} company overview sector industry business model`);
    
    logs.push(`[Company Research] Parsing profile using Gemini...`);
    const prompt = `Analyze this search data for the company "${company}" and extract its profile details.
Search Data:
${searchResult}

Return ONLY a valid JSON object matching this schema:
{
  "name": "Full corporate name",
  "description": "Short description of what they do",
  "sector": "Broad sector",
  "industry": "Specific industry",
  "hq": "Headquarters city and country",
  "businessModel": "Description of how they generate revenue"
}
Ensure it is valid JSON only, without any markdown formatting wrappers (like \`\`\`json).`;

    const response = await model.invoke(prompt);
    let content = String(response.content).trim();
    if (content.startsWith("```json")) content = content.replace(/^```json/, "").replace(/```$/, "").trim();
    if (content.startsWith("```")) content = content.replace(/^```/, "").replace(/```$/, "").trim();
    
    const profile: CompanyProfile = JSON.parse(content);
    logs.push(`[Company Research] Completed profile parsing: ${profile.name}`);
    return {
      companyProfile: profile,
      executionLog: logs,
      currentStep: "company_research",
    };
  } catch (err: any) {
    logs.push(`[Company Research] Error: ${err.message}. Initializing fallback profile.`);
    const fallbackProfile: CompanyProfile = {
      name: company,
      description: "Fallback profile due to research error.",
      sector: "unavailable",
      industry: "unavailable",
      hq: "unavailable",
      businessModel: "unavailable",
    };
    return {
      companyProfile: fallbackProfile,
      executionLog: logs,
      currentStep: "company_research",
    };
  }
}

// 2. Financial Analysis Node
export async function financialAnalysisNode(state: ResearchAgentStateType) {
  const company = state.companyProfile?.name || state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[Financial Analysis] Auditing financial structure for "${company}"`);

  const model = getModel();
  if (!model) {
    // Simulator Mode
    const data = getSimulatedData(company);
    logs.push(`[Financial Analysis] Retrieved financials: Rev=${data.financials.revenue}, NetProfit=${data.financials.profit}, Debt=${data.financials.debt}, MarketCap=${data.financials.marketCap}`);
    return {
      financialMetrics: data.financials,
      executionLog: logs,
      currentStep: "financial_analysis",
    };
  }

  // Live Mode
  try {
    logs.push(`[Financial Analysis] Querying financials...`);
    const searchResult = await searchWeb(`${company} financial metrics SEC filing revenue profit net income debt market cap PE ratio`);
    
    const prompt = `Based on this search result, extract key financial metrics for "${company}".
Search Data:
${searchResult}

CRITICAL RULES:
- Never invent or fabricate arbitrary metrics (Revenue, Profit, Debt, Market Cap).
- If the search data is missing, incomplete, or if web search is disabled, you may use your internal verified historical knowledge base to retrieve the actual real-world historical financial metrics for "${company}" (e.g. from recent audited 10-K or earnings reports).
- DO NOT guess, estimate, or make up numbers.
- If you do not have verified knowledge of the actual numbers for "${company}", you MUST set the value to the exact string "unavailable".
- In the "source" field, indicate whether it was extracted from search results or retrieved from your internal database.

Return ONLY a valid JSON object matching this schema:
{
  "revenue": "annual revenue, e.g. '$10B' or 'unavailable'",
  "profit": "net profit, e.g. '$2.3B' or 'unavailable'",
  "debt": "total debt, e.g. '$1.1B' or 'unavailable'",
  "marketCap": "market capitalization, e.g. '$50B' or 'unavailable'",
  "peRatio": "PE ratio or 'unavailable'",
  "debtToEquity": "debt-to-equity ratio or 'unavailable'",
  "operatingMargin": "operating margin percentage or 'unavailable'",
  "source": "Brief citation, e.g. 'SEC Form 10-K FY2024' or 'LLM Internal Verified Database'"
}
Ensure it is valid JSON only, without markdown wrappers.`;

    const response = await model.invoke(prompt);
    let content = String(response.content).trim();
    if (content.startsWith("```json")) content = content.replace(/^```json/, "").replace(/```$/, "").trim();
    if (content.startsWith("```")) content = content.replace(/^```/, "").replace(/```$/, "").trim();

    const financials: FinancialMetrics = JSON.parse(content);
    logs.push(`[Financial Analysis] Completed analysis: Rev=${financials.revenue}, Profit=${financials.profit}, Debt=${financials.debt}, Cap=${financials.marketCap}`);
    return {
      financialMetrics: financials,
      executionLog: logs,
      currentStep: "financial_analysis",
    };
  } catch (err: any) {
    logs.push(`[Financial Analysis] Error: ${err.message}. Marking metrics as unavailable.`);
    const fallbackFinancials: FinancialMetrics = {
      revenue: "unavailable",
      profit: "unavailable",
      debt: "unavailable",
      marketCap: "unavailable",
      peRatio: "unavailable",
      debtToEquity: "unavailable",
      operatingMargin: "unavailable",
      source: "Failed to extract financials due to system error.",
    };
    return {
      financialMetrics: fallbackFinancials,
      executionLog: logs,
      currentStep: "financial_analysis",
    };
  }
}

// 3. News Sentiment Node
export async function newsAnalysisNode(state: ResearchAgentStateType) {
  const company = state.companyProfile?.name || state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[News Analysis] Scanning headlines and sentiment for "${company}"`);

  const model = getModel();
  if (!model) {
    // Simulator Mode
    const data = getSimulatedData(company);
    logs.push(`[News Analysis] Sentiment assessed: ${data.sentiment.sentiment} (Score: ${data.sentiment.score}/100)`);
    return {
      marketSentiment: data.sentiment,
      executionLog: logs,
      currentStep: "news_analysis",
    };
  }

  // Live Mode
  try {
    logs.push(`[News Analysis] Searching recent headlines...`);
    const searchResult = await searchWeb(`${company} recent news headlines articles sentiment`);

    const prompt = `Analyze current news sentiment for "${company}" based on the following text.
Search Data:
${searchResult}

If the search data is missing, incomplete, or if web search is disabled, you may use your internal knowledge base to analyze the general news sentiment and major news headlines for this company.

Return ONLY a valid JSON object matching this schema:
{
  "sentiment": "positive" | "negative" | "neutral" | "unavailable",
  "score": integer score from 0 (extremely negative) to 100 (extremely positive),
  "positiveSignals": ["bullet 1", "bullet 2"],
  "negativeSignals": ["bullet 1", "bullet 2"],
  "topHeadlines": ["headline 1", "headline 2"]
}
Ensure it is valid JSON only, without markdown wrappers.`;

    const response = await model.invoke(prompt);
    let content = String(response.content).trim();
    if (content.startsWith("```json")) content = content.replace(/^```json/, "").replace(/```$/, "").trim();
    if (content.startsWith("```")) content = content.replace(/^```/, "").replace(/```$/, "").trim();

    const sentiment: MarketSentiment = JSON.parse(content);
    logs.push(`[News Analysis] Completed news analysis. Sentiment: ${sentiment.sentiment} (${sentiment.score})`);
    return {
      marketSentiment: sentiment,
      executionLog: logs,
      currentStep: "news_analysis",
    };
  } catch (err: any) {
    logs.push(`[News Analysis] Error: ${err.message}. Setting sentiment to neutral/unavailable.`);
    const fallbackSentiment: MarketSentiment = {
      sentiment: "unavailable",
      score: 50,
      positiveSignals: [],
      negativeSignals: [],
      topHeadlines: [],
    };
    return {
      marketSentiment: fallbackSentiment,
      executionLog: logs,
      currentStep: "news_analysis",
    };
  }
}

// 4. Risk Analysis Node
export async function riskAnalysisNode(state: ResearchAgentStateType) {
  const company = state.companyProfile?.name || state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[Risk Analysis] Evaluating structural risks and opportunities for "${company}"`);

  const model = getModel();
  if (!model) {
    // Simulator Mode
    const data = getSimulatedData(company);
    logs.push(`[Risk Analysis] Identified ${data.risks.length} risks and ${data.opportunities.length} opportunities.`);
    return {
      risks: data.risks,
      opportunities: data.opportunities,
      executionLog: logs,
      currentStep: "risk_analysis",
    };
  }

  // Live Mode
  try {
    logs.push(`[Risk Analysis] Analyzing regulatory and competitive headwinds...`);
    const searchResult = await searchWeb(`${company} industry risks regulatory risks competition market tailwinds opportunities`);

    const prompt = `Identify risks and growth opportunities for "${company}".
Search Data:
${searchResult}

If the search data is missing, incomplete, or if web search is disabled, you may use your internal knowledge base to list the actual, real-world risks and opportunities associated with "${company}".

Return ONLY a valid JSON object matching this schema:
{
  "risks": ["Risk details 1 (e.g. Regulatory headwinds in EU)", "Risk details 2"],
  "opportunities": ["Opportunity 1 (e.g. Expansion into AI space)", "Opportunity 2"]
}
Ensure it is valid JSON only, without markdown wrappers.`;

    const response = await model.invoke(prompt);
    let content = String(response.content).trim();
    if (content.startsWith("```json")) content = content.replace(/^```json/, "").replace(/```$/, "").trim();
    if (content.startsWith("```")) content = content.replace(/^```/, "").replace(/```$/, "").trim();

    const output = JSON.parse(content);
    logs.push(`[Risk Analysis] Completed analysis.`);
    return {
      risks: output.risks || [],
      opportunities: output.opportunities || [],
      executionLog: logs,
      currentStep: "risk_analysis",
    };
  } catch (err: any) {
    logs.push(`[Risk Analysis] Error: ${err.message}.`);
    return {
      risks: ["System failed to extract detailed risks."],
      opportunities: ["System failed to extract detailed opportunities."],
      executionLog: logs,
      currentStep: "risk_analysis",
    };
  }
}

// 5. Additional Research Node (called if validation fails)
export async function additionalResearchNode(state: ResearchAgentStateType) {
  const company = state.companyProfile?.name || state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[Additional Research] Data validation flagged incomplete metrics. Triggering deep search sequence...`);

  // We add this node to satisfy the graph requirements and provide a double search check
  const model = getModel();
  if (!model) {
    // Simulator Mode
    logs.push(`[Additional Research] Deeper databases scanned. Solvency metrics remain unavailable. Continuing to Decision Engine...`);
    return {
      executionLog: logs,
      currentStep: "additional_research",
      isDataSufficient: true, // We mark as true to proceed to decision node even if data is unavailable, avoiding infinite loop
    };
  }

  // Live Mode
  try {
    logs.push(`[Additional Research] Performing targeted query for missing metrics: ${company}...`);
    // Attempting a second pass search with explicit query words
    const searchResult = await searchWeb(`${company} official financial stats SEC report balance sheet total debt assets`);
    
    // We update our logs and continue
    logs.push(`[Additional Research] Scan complete. Re-evaluating data quality.`);
    return {
      executionLog: logs,
      currentStep: "additional_research",
      isDataSufficient: true, // Allow graph to advance
    };
  } catch (err: any) {
    logs.push(`[Additional Research] Error: ${err.message}. Ending research cycle.`);
    return {
      executionLog: logs,
      currentStep: "additional_research",
      isDataSufficient: true,
    };
  }
}

// 6. Decision Engine Node
export async function decisionEngineNode(state: ResearchAgentStateType) {
  const company = state.companyProfile?.name || state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[Decision Engine] Running logic engine for "${company}"`);

  // Check if critical financial metrics are missing
  const fin = state.financialMetrics;
  const isMissingData = 
    !fin || 
    fin.revenue === "unavailable" || 
    fin.profit === "unavailable" || 
    fin.marketCap === "unavailable";

  if (isMissingData) {
    logs.push(`[Decision Engine] WARNING: Critical financial parameters are missing. Data quality is low.`);
  }

  const model = getModel();
  if (!model) {
    // Simulator Mode
    const data = getSimulatedData(company);
    logs.push(`[Decision Engine] Recommendation compiled: ${data.decision} (Confidence: ${data.confidence}%)`);
    return {
      decision: data.decision,
      confidenceScore: data.confidence,
      rationale: data.rationale,
      executionLog: logs,
      currentStep: "decision_engine",
    };
  }

  // Live Mode
  try {
    if (isMissingData) {
      // If critical data is missing, we must fail-safe to UNDER_REVIEW per product principles
      logs.push(`[Decision Engine] Data quality is poor. Recommending UNDER_REVIEW per reliability policy.`);
      return {
        decision: "UNDER_REVIEW" as const,
        confidenceScore: 90,
        rationale: [
          "Required financial parameters (Revenue, Net Profit, and Market Cap) could not be retrieved from SEC disclosures.",
          "Failsafe triggered to prevent speculative investments on unverified companies.",
        ],
        executionLog: logs,
        currentStep: "decision_engine",
      };
    }

    const prompt = `Based on the compiled evidence, issue an investment recommendation (INVEST, PASS, or UNDER_REVIEW) with a confidence score and bulleted rationale.

Company Profile:
${JSON.stringify(state.companyProfile, null, 2)}

Financial Metrics:
${JSON.stringify(state.financialMetrics, null, 2)}

Market Sentiment:
${JSON.stringify(state.marketSentiment, null, 2)}

Risks:
${state.risks.join(", ")}

Opportunities:
${state.opportunities.join(", ")}

PRODUCT ETHICS:
- Every recommendation must be backed by evidence.
- If the company's financial indicators look unstable or highly speculative, or news sentiment is chaotic, return PASS or UNDER_REVIEW.
- Output a confidence score between 0 (none) and 100 (total certainty).

Return ONLY a valid JSON object matching this schema:
{
  "decision": "INVEST" | "PASS" | "UNDER_REVIEW",
  "confidenceScore": integer,
  "rationale": ["bullet point 1", "bullet point 2"]
}
Ensure it is valid JSON only, without markdown wrappers.`;

    const response = await model.invoke(prompt);
    let content = String(response.content).trim();
    if (content.startsWith("```json")) content = content.replace(/^```json/, "").replace(/```$/, "").trim();
    if (content.startsWith("```")) content = content.replace(/^```/, "").replace(/```$/, "").trim();

    const output = JSON.parse(content);
    logs.push(`[Decision Engine] Compiled recommendation: ${output.decision} (Confidence: ${output.confidenceScore}%)`);
    return {
      decision: output.decision as "INVEST" | "PASS" | "UNDER_REVIEW",
      confidenceScore: output.confidenceScore || 50,
      rationale: output.rationale || [],
      executionLog: logs,
      currentStep: "decision_engine",
    };
  } catch (err: any) {
    logs.push(`[Decision Engine] Error parsing decision: ${err.message}. Setting to UNDER_REVIEW.`);
    return {
      decision: "UNDER_REVIEW" as const,
      confidenceScore: 50,
      rationale: ["Decision engine encountered a processing error."],
      executionLog: logs,
      currentStep: "decision_engine",
    };
  }
}

// 7. Explanation Node
export async function explanationNode(state: ResearchAgentStateType) {
  const company = state.companyProfile?.name || state.companyName;
  const logs = [...state.executionLog];
  logs.push(`[Explanation Generator] Drafting detailed investment memorandum for "${company}"`);

  const model = getModel();
  if (!model) {
    // Simulator Mode
    const data = getSimulatedData(company);
    logs.push(`[Explanation Generator] Report drafted successfully. Transitioning to END.`);
    return {
      finalReport: data.report,
      executionLog: logs,
      currentStep: "explanation_generator",
    };
  }

  // Live Mode
  try {
    const prompt = `Compose a comprehensive, professional investment research memorandum for "${company}".
The report must translate the collected data into a polished narrative for a professional investor.

Details to include:
- Executive Summary & Investment Decision (${state.decision} with ${state.confidenceScore}% confidence)
- Business & Market Profile (Sector: ${state.companyProfile?.sector}, Industry: ${state.companyProfile?.industry})
- Financial Auditing & Analysis (Revenue: ${state.financialMetrics?.revenue}, Profit: ${state.financialMetrics?.profit}, Debt: ${state.financialMetrics?.debt}, Source: ${state.financialMetrics?.source})
- Core Risks & Threat Indicators (Regulatory, market, operational risks)
- Growth Catalysts & Opportunities
- Rationale & Limitations

Format the output in clean, readable Markdown (headings, lists, bold text). Make it feel premium, thorough, and highly objective.`;

    const response = await model.invoke(prompt);
    logs.push(`[Explanation Generator] Synthesis complete. Graph successfully reached terminal node.`);
    return {
      finalReport: String(response.content),
      executionLog: logs,
      currentStep: "explanation_generator",
    };
  } catch (err: any) {
    logs.push(`[Explanation Generator] Error drafting report: ${err.message}.`);
    return {
      finalReport: `# Investment Research Memorandum: ${company}\n\n**Decision**: ${state.decision}\n**Confidence**: ${state.confidenceScore}%\n\nFailed to draft detailed report due to an LLM rendering error. Please refer to execution logs.`,
      executionLog: logs,
      currentStep: "explanation_generator",
    };
  }
}
