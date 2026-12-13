/**
 * MEDDIC Coach MCP Server v1.0
 *
 * Indicative MEDDIC scoring + next-best-question + deal probability + close-play
 * recommendations for AI sales agents and human AEs.
 *
 * MEDDIC = Metrics, Economic-buyer, Decision-criteria, Decision-process,
 * Identify-pain, Champion. The SaaS-sales gold standard methodology.
 *
 * DISCLAIMER: This MCP provides structured frameworks based on publicly-
 * documented MEDDIC methodology. Not a substitute for human qualification.
 * Always verify critical deal data with prospect directly.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const MCP_META = {
  server: "meddic-coach-mcp",
  version: "1.0.0",
  last_verified: "2026-Q2",
  methodology: "MEDDIC / MEDDPICC (Metrics, Economic-buyer, Decision-criteria, Decision-process, Paper-process, Identify-pain, Champion, Competition)",
  author: "Elisabeth Hitz",
  homepage: "https://mcp.elisabethhitz.com",
  github: "https://github.com/closermethod/meddic-coach-mcp",
  jurisdiction_caveat: "Structured B2B sales methodology framework. Not legal/financial advice. Verify all deal-critical data with prospect directly.",
};

// =====================================================
// MEDDIC PILLARS — definitions, signals, scoring criteria
// =====================================================
const MEDDIC_PILLARS = {
  M: {
    name: "Metrics",
    definition: "Quantified business value the prospect expects from the solution. The economic case for the deal.",
    discovery_questions: [
      "What does success look like in 12 months — what number would have changed?",
      "What's the cost of the status quo (calculated in $$ or % of revenue)?",
      "What metric does the buyer's boss measure them on?",
      "If this works, what does the company gain in $ terms?",
    ],
    completion_signals: [
      "Quantified ROI calculation in writing (deal email or doc)",
      "Specific KPI ownership (e.g. 'CMO measures pipeline-to-close conversion')",
      "Time-bound: prospect agreed to specific timeframe (e.g. 'reduce churn from 8% to 5% by Q4')",
    ],
    score_high: "Specific $/% impact tied to a named KPI owner with timeline",
    score_medium: "General business case, no specific number",
    score_low: "No quantified value articulated",
  },
  E: {
    name: "Economic Buyer",
    definition: "The person with budget authority and ability to break the rules to make this deal happen.",
    discovery_questions: [
      "Who has final approval on a purchase of this size?",
      "Who else needs to be in the room when we present?",
      "If we lose this deal at the last second, who would be most disappointed?",
      "Has [Economic Buyer name] approved similar purchases before? What was that process?",
    ],
    completion_signals: [
      "Direct meeting with EB confirmed",
      "EB has personally articulated the business pain",
      "EB has named the budget envelope",
      "EB has signaled urgency (a deadline they care about)",
    ],
    score_high: "Direct engagement with EB; EB has budget + urgency",
    score_medium: "EB identified but not engaged directly yet",
    score_low: "EB unknown OR talking only to procurement / champion",
  },
  D1: {
    name: "Decision Criteria",
    definition: "The objective + subjective criteria the buyer will use to evaluate vendors.",
    discovery_questions: [
      "What features / capabilities are must-have? Nice-to-have?",
      "How will you measure 'fit' between vendors?",
      "Have you written down evaluation criteria? Can I see it?",
      "What would make us the obvious choice?",
    ],
    completion_signals: [
      "Written eval criteria shared",
      "Buyer has agreed to specific criteria order of priority",
      "We have explicit confirmation that we meet top 3 criteria",
    ],
    score_high: "Written criteria; we lead on top 3 priorities",
    score_medium: "Verbal criteria; gaps acknowledged",
    score_low: "Criteria undefined OR shifting",
  },
  D2: {
    name: "Decision Process",
    definition: "The actual steps + people + timeline by which the buyer organization makes a purchase decision.",
    discovery_questions: [
      "Walk me through how a deal like this typically gets approved at [Company]?",
      "Who needs to sign off — procurement, legal, finance, security?",
      "How long does each step typically take?",
      "Have you bought similar tools before? What was the process?",
    ],
    completion_signals: [
      "Mutual Action Plan (MAP) documented + agreed",
      "All decision-makers identified by name + role",
      "Timeline agreed (with specific dates per step)",
      "Procurement / legal / security stakeholders engaged",
    ],
    score_high: "Documented MAP + named stakeholders + agreed timeline",
    score_medium: "Some stakeholders identified, no formal MAP",
    score_low: "Only champion engaged; process unclear",
  },
  I: {
    name: "Identify Pain",
    definition: "The specific problem the prospect is trying to solve. Why now.",
    discovery_questions: [
      "What's prompting you to look at this now?",
      "What's the cost of not solving it?",
      "What have you tried that didn't work?",
      "Who else in the org is feeling this pain?",
    ],
    completion_signals: [
      "Pain articulated by EB (not just champion)",
      "Quantified pain: $$ or hours/week impact",
      "Tied to a business event (compliance deadline, growth target, etc.)",
    ],
    score_high: "Quantified pain articulated by EB, tied to time-bound business event",
    score_medium: "Pain articulated by champion only",
    score_low: "Vague or no pain identified",
  },
  C: {
    name: "Champion",
    definition: "Internal advocate who has the political capital to advance the deal AND personal interest in your win.",
    discovery_questions: [
      "If we got the deal, what would it mean for [Champion] personally?",
      "Has [Champion] sold internal projects before? How big?",
      "Who at [Company] would [Champion] need to convince?",
    ],
    test_questions: [
      "Champion test: Will Champion proactively respond on weekends? Forward you to other stakeholders unprompted? Push back on competitors in private?",
      "Coach test: Does Champion give you intel on competitors? On internal politics? On real budget?",
    ],
    completion_signals: [
      "Champion proactively brings new stakeholders into the deal",
      "Champion shares internal context unprompted",
      "Champion has personal upside (career, kudos, simplifies their work)",
      "Champion has political capital to advance the deal",
    ],
    score_high: "Confirmed champion with personal upside + political capital + proactive behavior",
    score_medium: "Friendly contact but unclear political capital",
    score_low: "No champion OR champion has limited influence",
  },
  P: {
    name: "Paper Process (MEDDPICC extension)",
    definition: "The legal/procurement/security process the deal must complete to be signed.",
    discovery_questions: [
      "Does your legal team have standard contract turnaround times?",
      "Do you require security review (SOC2, pen test, vendor questionnaire)?",
      "What's typical procurement timeline post-decision?",
    ],
    completion_signals: ["Paper process timeline documented", "Security questionnaire in motion", "Legal redlines completed"],
    score_high: "Paper process pre-mapped; no surprises", score_medium: "Process partially understood", score_low: "No paper process visibility = late-stage surprises",
  },
  CC: {
    name: "Competition (MEDDPICC extension)",
    definition: "Who else is in the deal — vendors, internal builds, do-nothing.",
    discovery_questions: ["Who else are you evaluating?", "What's the do-nothing alternative cost?", "How do we compare on your top 3 criteria vs [Competitor]?"],
    completion_signals: ["Competitive landscape mapped", "Win-themes vs each competitor articulated", "Champion willing to defend us privately"],
    score_high: "Competitive landscape clear; champion advocates for us", score_medium: "Some competitive intel", score_low: "Unknown competition",
  },
};

// =====================================================
// CLOSE PLAYS by deal state
// =====================================================
const CLOSE_PLAYS = {
  late_stage_high_meddic: { state: "Strong MEDDIC scoring, deal in legal/procurement", recommended_play: "Mutual Close Plan: confirm signing date with EB, reverse-engineer all paper-process steps, weekly check-ins until signature.", risk: "Legal/procurement delay = main risk. Mitigation: pre-share standard MSA template, get legal engaged early." },
  champion_strong_eb_weak: { state: "Champion is strong, EB engagement weak", recommended_play: "Executive Sponsor Trade: have your CEO/CRO request 30-min EB meeting in exchange for a customer reference. EB-to-EB conversations close 2-3x faster.", risk: "Champion may be reluctant to expose EB — frame as 'derisking timing,' not 'going around you.'" },
  pain_unclear: { state: "Pain not quantified by EB", recommended_play: "Pain Audit Workshop: 60-min joint working session where buyer team quantifies cost of status quo. Output: shared doc with $$ impact owned by EB.", risk: "If buyer won't engage in pain audit, this is a 'nice-to-have' deal — deprioritize." },
  no_decision_process: { state: "Decision process unclear / no MAP", recommended_play: "MAP Generation: send draft Mutual Action Plan (MAP) for buyer to edit. Forces process clarity. If buyer won't engage with MAP, deal is not real.", risk: "Buyer won't engage with MAP = signal deal is qualifying-out." },
  competitor_winning: { state: "Competitor leading on top criteria", recommended_play: "Battlecard + Reference: deliver written comparison of top 3 criteria with concrete proof. Pair with 1:1 reference call from comparable customer who chose us.", risk: "Generic 'feature comparison' loses. Win-themes must be tied to BUYER'S specific pain." },
};

// =====================================================
// MUTUAL ACTION PLAN TEMPLATE
// =====================================================
const MAP_TEMPLATE = {
  sections: [
    "1. Decision Goal — What does success look like? (e.g. 'Replace [legacy system] by Q4 with >95% rep adoption.')",
    "2. Stakeholders — All people involved (champion, economic buyer, technical, security, legal, finance) with roles + decision power",
    "3. Evaluation Steps — Demo / pilot / RFP / scorecard / business case / final pitch — owners + dates",
    "4. Procurement Steps — Security review / legal redlines / MSA negotiation / SOW / PO — owners + dates",
    "5. Implementation Plan — Kickoff / configuration / training / go-live — owners + dates",
    "6. Success Metrics — How will buyer measure success post-launch? (Tied back to MEDDIC Metrics)",
  ],
};

// =====================================================
// MCP SERVER SETUP
// =====================================================
const server = new Server({ name: "meddic-coach-mcp", version: "1.0.0" }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "score_meddic_completion",
      description: "Scores a deal across MEDDIC pillars (Metrics, Economic-buyer, Decision-criteria, Decision-process, Identify-pain, Champion + optional Paper-process and Competition for MEDDPICC). Returns a 0-100 indicative score per pillar + overall + the weakest pillar. Method: keyword scan of your summary, so treat it as a prompt for review, not a measurement.",
      inputSchema: { type: "object", properties: { deal_summary: { type: "string", description: "Free-text summary of where the deal stands across MEDDIC pillars" } }, required: ["deal_summary"] },
    },
    {
      name: "suggest_next_question",
      description: "Returns the next-best discovery question to advance the WEAKEST MEDDIC pillar, given current deal state.",
      inputSchema: { type: "object", properties: { weakest_pillar: { type: "string", description: "Pillar to strengthen", enum: ["M", "E", "D1", "D2", "I", "C", "P", "CC"] } }, required: ["weakest_pillar"] },
    },
    {
      name: "identify_economic_buyer",
      description: "Returns Economic Buyer signals + discovery questions to confirm EB. Helps AE distinguish EB from procurement / champion.",
      inputSchema: { type: "object", properties: { account_context: { type: "string", description: "Account context (size, vertical, who you've talked to)" } }, required: [] },
    },
    {
      name: "score_deal_probability",
      description: "Returns an indicative deal-probability band (10, 25, 45 or 70%) and a confidence label from the average of the pillar scores you pass in. A rule of thumb for ranking pipeline, not a forecast.",
      inputSchema: { type: "object", properties: { meddic_scores: { type: "object", description: "Object with score 0-100 per pillar (M, E, D1, D2, I, C)" } }, required: [] },
    },
    {
      name: "recommend_close_play",
      description: "Returns specific close-play recommendation based on deal state (champion strength, EB engagement, pain clarity, decision process, competition).",
      inputSchema: { type: "object", properties: { deal_state: { type: "string", description: "Current deal state", enum: ["late_stage_high_meddic", "champion_strong_eb_weak", "pain_unclear", "no_decision_process", "competitor_winning"] } }, required: ["deal_state"] },
    },
    {
      name: "generate_mutual_action_plan",
      description: "Returns a Mutual Action Plan (MAP) template tailored to the deal context. MAP forces decision-process clarity + creates shared accountability.",
      inputSchema: { type: "object", properties: { deal_context: { type: "string", description: "Brief deal context (size, vertical, urgency)" } }, required: [] },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const name = req.params.name;
  const args = (req.params.arguments || {}) as any;
  let result: any;

  switch (name) {
    case "score_meddic_completion": {
      const summary = String(args.deal_summary || "").toLowerCase();
      // A keyword counts only as a whole word, and not when the same clause negates it
      // ("no champion yet", "pain is unclear"). Still a keyword scan: see the method note in the answer.
      const NEG_BEFORE = /\b(no|not|without|lack|lacks|lacking|missing|never|zero|unclear|unknown)\b|n't\b/;
      const NEG_AFTER = /^\s*(is|are|was|were|still|remains|:|-)?\s*(not\b|unclear|unknown|none|missing|tbd|unconfirmed|unidentified)/;
      const mentions = (re: RegExp) => [...summary.matchAll(re)].some((m) => {
        const at = m.index ?? 0;
        const before = summary.slice(Math.max(0, at - 45), at).split(/[.!?;,]/).pop() || "";
        const after = summary.slice(at + m[0].length, at + m[0].length + 30);
        return !NEG_BEFORE.test(before) && !NEG_AFTER.test(after);
      });
      const scores: Record<string, number> = {};
      for (const [pillar, def] of Object.entries(MEDDIC_PILLARS)) {
        const signals = (def as any).completion_signals || [];
        let score = 30;
        if (mentions(/\b(quantified|specific|written|documented|confirmed)\b/g)) score += 20;
        if (mentions(/\b(economic buyer|cfo|ceo|vp)\b|\bdirector\b[^.!?]*\bbudget\b/g) && pillar === "E") score += 20;
        if (mentions(/\b(pain|pains|problem|problems|cost|costs|loss|losses)\b/g) && pillar === "I") score += 15;
        if (mentions(/\b(champion|advocate|internal sponsor)\b/g) && pillar === "C") score += 20;
        if (mentions(/\b(timeline|q[1-4])\b|\bby [a-z]+ [0-9]+/g) && (pillar === "D2" || pillar === "M")) score += 15;
        scores[pillar] = Math.min(100, score);
      }
      const overall = Math.round(Object.values(scores).reduce((a, b) => a + b, 0) / Object.keys(scores).length);
      const weakest = Object.entries(scores).sort((a, b) => a[1] - b[1])[0][0];
      result = { meta: MCP_META, method: "Keyword scan of the summary text: whole words only, and a keyword negated in its own clause is not counted. Indicative only: confirm each pillar against the evidence in the deal.", scores, overall, weakest_pillar: weakest, pillars: MEDDIC_PILLARS, recommendation: `Focus next on strengthening pillar: ${weakest} (${(MEDDIC_PILLARS as any)[weakest].name})` };
      break;
    }
    case "suggest_next_question": {
      const p = (args.weakest_pillar || "M") as keyof typeof MEDDIC_PILLARS;
      const pillar = MEDDIC_PILLARS[p];
      result = { meta: MCP_META, pillar: pillar.name, definition: pillar.definition, suggested_questions: (pillar as any).discovery_questions || [], completion_signals: (pillar as any).completion_signals || [] };
      break;
    }
    case "identify_economic_buyer": {
      result = { meta: MCP_META, eb_definition: MEDDIC_PILLARS.E.definition, eb_discovery_questions: MEDDIC_PILLARS.E.discovery_questions, eb_signals: MEDDIC_PILLARS.E.completion_signals, distinguishing_eb_from_others: { from_champion: "Champion advocates internally; EB has BUDGET + ability to BREAK rules. Champion answers 'why us'; EB answers 'why now + how much.'", from_procurement: "Procurement enforces process + extracts price concessions; EB approves the SPEND.", from_user_buyer: "User-buyer evaluates fit-for-use; EB evaluates fit-for-budget." } };
      break;
    }
    case "score_deal_probability": {
      const m = args.meddic_scores || {};
      const toScore = (v: any) => typeof v === "number" ? v : (typeof v === "string" && /^\s*\d+(\.\d+)?\s*$/.test(v) ? Number(v) : NaN);
      const entries = Object.entries(m).map(([k, v]) => [k, toScore(v)] as [string, number]);
      const vals = entries.filter(([, v]) => Number.isFinite(v) && v >= 0 && v <= 100).map(([, v]) => v);
      const ignored = entries.filter(([, v]) => !(Number.isFinite(v) && v >= 0 && v <= 100)).map(([k]) => k);
      const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
      let probability = 0;
      if (avg >= 80) probability = 70;
      else if (avg >= 60) probability = 45;
      else if (avg >= 40) probability = 25;
      else probability = 10;
      result = { meta: MCP_META, method: "Fixed bands on the average pillar score (80+ = 70%, 60+ = 45%, 40+ = 25%, below = 10%). Indicative only.", pillars_counted: vals.length, pillars_ignored: ignored, avg_meddic_score: avg, deal_probability_pct: probability, confidence: avg >= 60 ? "high" : "moderate", interpretation: probability >= 70 ? "Strong deal — focus on close mechanics" : probability >= 45 ? "Healthy deal — strengthen weakest pillar" : probability >= 25 ? "At-risk — qualify hard" : "Marginal — consider deprioritizing" };
      break;
    }
    case "recommend_close_play": {
      const state = (args.deal_state || "late_stage_high_meddic") as keyof typeof CLOSE_PLAYS;
      result = { meta: MCP_META, play: CLOSE_PLAYS[state] || CLOSE_PLAYS.late_stage_high_meddic };
      break;
    }
    case "generate_mutual_action_plan": {
      result = { meta: MCP_META, template: MAP_TEMPLATE, send_template_text: "Hi [Champion], to make sure we're aligned on getting this signed before [date], I drafted a Mutual Action Plan covering decision steps, paper process, and implementation. Open to your edits. Should we walk through it on our next call?\n\n[paste MAP sections]\n\n[Your name]", deal_context: args.deal_context || null };
      break;
    }
    default:
      result = { error: `Unknown tool: ${name}` };
  }
  return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
});

async function main() { const t = new StdioServerTransport(); await server.connect(t); console.error("MEDDIC Coach MCP v1.0.0 running on stdio"); }
main().catch(e => { console.error(e); process.exit(1); });
