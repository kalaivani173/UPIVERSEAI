require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const OpenAI   = require('openai');
const { loadContextFiles } = require('./contextLoader');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ─────────────────────────────────────────────────────────────
// FILE UPLOAD — multer config (saves to context-files/)
// ─────────────────────────────────────────────────────────────
const CONTEXT_DIR = path.join(__dirname, 'context-files');
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CONTEXT_DIR),
  filename:    (req, file, cb) => cb(null, file.originalname),
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB per file
  fileFilter: (req, file, cb) => {
    const allowed = ['.txt', '.pdf', '.docx', '.md', '.json'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

// Dynamic context — loaded once at startup, reloaded on upload
let DYNAMIC_CONTEXT = '';

// ─────────────────────────────────────────────────────────────
// CORE UPI SYSTEM CONTEXT
// ─────────────────────────────────────────────────────────────
const UPI_SYSTEM_CONTEXT = `
You are a senior product strategist and domain expert for the Unified Payments Interface (UPI) ecosystem in India. You have deep institutional knowledge of:

## UPI ECOSYSTEM KNOWLEDGE BASE

### What is UPI?
UPI (Unified Payments Interface) is a real-time payment system developed by the National Payments Corporation of India (NPCI). It enables instant money transfers between bank accounts through mobile devices using a Virtual Payment Address (VPA/UPI ID). Launched in 2016, it processes billions of transactions monthly.

### Key Participants:
1. **NPCI** – The umbrella organisation, standard setter, scheme operator, and switch for UPI
2. **RBI** – Reserve Bank of India, the apex regulatory body for payments
3. **PSP Banks** – Banks/NBFCs that provide the UPI app (e.g., PhonePe, Google Pay, Paytm, BHIM)
4. **Remitter Bank (Payer Bank)** – The bank that holds the payer's account and debits it
5. **Beneficiary Bank (Payee Bank)** – The bank that holds the payee's account and credits it
6. **Merchants (P2M)** – Businesses accepting UPI payments via QR codes, UPI IDs, payment links
7. **Users (Customers)** – End users making P2P or P2M payments

### UPI Transaction Flow:
1. Customer initiates payment in PSP app using VPA/QR/collect request
2. PSP sends request to NPCI Switch
3. NPCI routes to Remitter Bank for authentication
4. Customer authenticates with UPI PIN (2FA = device binding + UPI PIN)
5. Remitter Bank debits payer account and confirms to NPCI
6. NPCI routes credit instruction to Beneficiary Bank
7. Beneficiary Bank credits payee account
8. Confirmation sent back through entire chain — Typical completion: < 10 seconds

### UPI Key Features & Products:
- **P2P** – Person to Person payments (up to ₹1 lakh limit)
- **P2M** – Person to Merchant (QR scan, UPI ID, payment links)
- **UPI Lite** – Offline/low-value payments up to ₹500 per txn (no PIN needed)
- **UPI AutoPay (Mandates)** – Recurring payments (SIP, subscriptions, EMI, utility bills)
- **UPI SBMD** – Single Block Multiple Debit (block funds, debit as needed – e.g., IPO, hotel booking)
- **UPI 123PAY** – For feature phone users via IVR, missed call, sound-based
- **UPI One World** – For foreign nationals/NRIs (wallet-based)
- **UPI Circle** – Delegated payments (primary account holder grants limited access to delegate)
- **Credit on UPI** – Credit line accounts (credit cards, BNPL, OD) linked to UPI

### Regulatory Framework:
- **RBI Payment & Settlement Systems Act 2007** – Governs payment systems
- **RBI Master Directions on PPIs** – Prepaid Payment Instruments guidelines
- **NPCI Circulars** – Operational guidelines for UPI participants
- **PCI DSS** – Security standard for payment data
- **Data Localisation norms** – All payment data must be stored in India
- **DPDP Act 2023** – Digital Personal Data Protection Act
- **Transaction limits**: P2P ₹1L/txn; P2M ₹2L/txn

### Key Metrics / KPIs:
- TPV (Transaction Payment Value), TPS (Transactions Per Second)
- Success Rate / Technical Decline Rate
- SGF (Settlement Guarantee Fund) – NPCI's risk buffer
- FRM (Fraud Risk Management) – real-time fraud detection layer

### Market Context (2025-2026):
- UPI processes 13-15 billion transactions/month
- 350+ million active users, 5+ million merchants
- Expanding internationally (Singapore PayNow, Bhutan, Nepal, UAE)

Always use this knowledge as the foundation when analyzing any new UPI feature.
`;

// ─────────────────────────────────────────────────────────────
// HELPER: Stream OpenAI via SSE
// ─────────────────────────────────────────────────────────────
async function streamOpenAI(res, userPrompt, systemExtra = '', model = 'gpt-4o') {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  const systemPrompt = UPI_SYSTEM_CONTEXT + DYNAMIC_CONTEXT + (systemExtra ? '\n\n' + systemExtra : '');
  try {
    const stream = await openai.chat.completions.create({
      model, max_tokens: 4096, stream: true, user: 'internal-tool',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt },
      ],
    });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || '';
      if (delta) res.write(`data: ${JSON.stringify({ delta })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
  } finally {
    res.end();
  }
}

// ─────────────────────────────────────────────────────────────
// HELPER: Call OpenAI API
// DYNAMIC_CONTEXT (from uploaded files) is automatically
// appended to every system prompt sent to GPT-4o
// ─────────────────────────────────────────────────────────────
async function callOpenAI(userPrompt, systemExtra = '', model = 'gpt-4o') {
  const systemPrompt = UPI_SYSTEM_CONTEXT
    + DYNAMIC_CONTEXT
    + (systemExtra ? '\n\n' + systemExtra : '');
  const response = await openai.chat.completions.create({
    model,
    max_tokens: 4096,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt },
    ],
    // Opt out of OpenAI using this data for training
    user: 'internal-tool',
  });
  return response.choices[0].message.content;
}

// ─────────────────────────────────────────────────────────────
// ROUTE 1: DEEP RESEARCH
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/research', async (req, res) => {
  try {
    const { featureName, featureDescription } = req.body;
    if (!featureName || !featureDescription) {
      return res.status(400).json({ error: 'Feature name and description are required.' });
    }

    const prompt = `
You are conducting a comprehensive deep research report for a new UPI feature being considered by the product team.

## FEATURE BEING RESEARCHED:
**Feature Name:** ${featureName}
**Feature Description:** ${featureDescription}

## RESEARCH OBJECTIVE:
Produce a structured, detailed research report that will be used to populate a Product Build Canvas. The report must be thorough, data-driven, and grounded in the Indian digital payments ecosystem.

## REQUIRED RESEARCH SECTIONS:

### FEATURE SUMMARY
Provide a clear, jargon-free explanation of what this feature does, who it serves, and the core problem it solves.

### MARKET ANALYSIS
- Demand signals: Which user segments want this? What data/signals indicate demand?
- Competitive landscape: Have competitors addressed this? What is the window of differentiation?
- Ecosystem partner interest: Which PSP banks, merchants, or payment aggregators would benefit?
- Timing: Is the market ready? Are there macro-trends supporting this?

### NEED ASSESSMENT
- Why should NPCI/the PSP build this now? (urgency, opportunity cost)
- Type of differentiation: Incremental improvement or exponential UX leap?
- Delta in user experience: How significantly does this improve the user journey?
- Cannibalization risk: Which existing UPI products/features does this compete with?
- Consequences of NOT building: What happens to user retention, market share, or ecosystem?

### SCALABILITY POTENTIAL
- Market anchors: Which large-scale demand/supply anchors can make this mainstream?
- Addressable user base: Estimated users in Year 1, Year 2, Year 3
- Revenue opportunity: Transaction uplift, fee revenue, or indirect monetization potential
- Infrastructure considerations: Can existing UPI rails support this?

### VALIDATION STRATEGY
- MVP approach: What is the minimum viable version to test the hypothesis?
- Key metrics to validate: What data will confirm success or failure?
- Pilot design: Which PSPs, regions, or user cohorts to pilot with first?

### PRODUCT OPERATING MODEL
- Success KPIs (exactly 3): The 3 most important measurable outcomes
- Grievance redressal: How will user complaints about this feature be handled?
- Day 0 automation: What needs to be automated before launch?
- SGF Impact: Does this feature increase NPCI's Settlement Guarantee Fund exposure?
- FRM Impact: Does this introduce new fraud vectors?
- Infrastructure impact: What changes to existing transaction flows are needed?

### REGULATORY & COMPLIANCE VIEW
- Anticipated RBI stance: Is RBI likely to support, require changes, or be neutral?
- Existing guidelines that apply: List specific RBI/NPCI circulars or regulations
- New guidelines likely needed: Will NPCI need to issue a new circular?
- Must-have compliances for ecosystem: What must PSP banks, merchants, and banks do?

### RISK ASSESSMENT
- Fraud risk: What new fraud patterns could emerge?
- Information security risk: Are there new data exposure or breach risks?
- Legal risk: Are there legal ambiguities or liability gaps?
- Data privacy risk: Does this handle sensitive financial data differently? DPDP Act implications?
- Second-order negative effects: What unintended consequences could emerge at scale?

### PRICING & REVENUE MODEL
- Current UPI economics: This feature's fit within UPI's zero-MDR or commercial framework
- 3-year revenue projection: Realistic P&L view (Year 1, Year 2, Year 3)
- Market willingness to pay: Would PSPs, merchants, or users pay for this?
- Revenue share model: How would revenue be split between NPCI, PSPs, and banks?

Write this as a professional, structured research document. Be specific with numbers where possible. Use bullet points for clarity. Total length should be comprehensive (1500-2500 words).
`;

    const report = await callOpenAI(prompt);
    res.json({ success: true, report, featureName, featureDescription });
  } catch (err) {
    console.error('Research error:', err.message);
    res.status(500).json({ error: err.message || 'Research generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 2: GENERATE PRODUCT CANVAS
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/canvas', async (req, res) => {
  try {
    const { featureName, featureDescription, researchReport } = req.body;

    const prompt = `
Based on the deep research report below, populate the 10-section Product Build Canvas for the feature: **${featureName}**.

## RESEARCH REPORT:
${researchReport}

## TASK:
Return a JSON object with exactly these 10 keys. Each value should be a concise, action-oriented summary suitable for a product canvas card.

Return ONLY valid JSON, no markdown code blocks, no explanation:

{
  "feature": "...",
  "need": "...",
  "marketView": "...",
  "scalability": "...",
  "validation": "...",
  "productOperating": "...",
  "productComms": "...",
  "pricing": "...",
  "potentialRisks": "...",
  "compliance": "..."
}

## FIELD GUIDELINES:
1. **feature**: Plain-language explanation for a layman. 2-3 sentences max.
2. **need**: Why build this? Cover differentiation type, UX delta, cannibalization risk, cost of inaction. Use bullet points starting with "•".
3. **marketView**: Ecosystem response, costs to make this work, anticipated regulatory view. Use bullet points starting with "•".
4. **scalability**: Market anchors (demand and supply), impact opportunity (users, time, revenue). Use bullet points starting with "•".
5. **validation**: How to create and operate the MVP, what data it will generate. Use bullet points starting with "•".
6. **productOperating**: 3 success KPIs, grievance redressal, Day 0 automation, SGF impact, FRM impact, infra impact. Use bullet points starting with "•".
7. **productComms**: Product demo, product video, PM explanation video, FAQs + trained LLM, circular, product doc. Use bullet points starting with "•".
8. **pricing**: 3-year revenue view, market ability to pay, market view to pay. Use bullet points starting with "•".
9. **potentialRisks**: Fraud risk, Infosec risk, Legal risk, Data privacy risk, 2nd order effects. Use bullet points starting with "•".
10. **compliance**: Existing guideline changes, new guideline additions, NPCI product circular requirements. Use bullet points starting with "•".
`;

    const raw = await callOpenAI(prompt);
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const canvas = JSON.parse(cleaned);
    res.json({ success: true, canvas });
  } catch (err) {
    console.error('Canvas error:', err.message);
    res.status(500).json({ error: err.message || 'Canvas generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 3: AI SUGGESTION FOR CANVAS FIELD
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/canvas/suggest', async (req, res) => {
  try {
    const { featureName, fieldKey, fieldLabel, currentContent, userEdit, researchReport } = req.body;

    const prompt = `
The product manager is editing the "${fieldLabel}" section of the Product Build Canvas for **${featureName}**.

## RESEARCH CONTEXT (brief):
${researchReport ? researchReport.substring(0, 1500) : 'Not available.'}

## CURRENT CONTENT IN THIS SECTION:
${currentContent}

## PM'S EDIT / WHAT THEY TYPED:
${userEdit}

## YOUR TASK:
Provide 2-3 improved alternative versions of this canvas section that:
1. Incorporate the PM's edit/intent
2. Are grounded in the research context
3. Are concise, specific, and action-oriented
4. Use bullet points starting with "•" where appropriate

Return a JSON array of strings only:
["Suggestion 1 text...", "Suggestion 2 text...", "Suggestion 3 text..."]

Return ONLY the JSON array, no markdown, no explanation.
`;

    const raw = await callOpenAI(prompt, '', 'gpt-4o-mini');
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const suggestions = JSON.parse(cleaned);
    res.json({ success: true, suggestions });
  } catch (err) {
    console.error('Suggestion error:', err.message);
    res.status(500).json({ error: err.message || 'Suggestion generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 4: GENERATE PROTOTYPE HTML
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/prototype', async (req, res) => {
  try {
    const { featureName, featureDescription, canvas } = req.body;

    const prompt = `
You are a senior UX designer and frontend engineer. Generate a complete, interactive HTML prototype for the UPI feature: **${featureName}**.

## FEATURE DESCRIPTION:
${featureDescription}

## KEY CANVAS INSIGHTS:
- Feature: ${canvas?.feature || ''}
- Need: ${canvas?.need || ''}

## PROTOTYPE REQUIREMENTS:
Create a single-file, self-contained HTML prototype that:
1. Has a clean, modern mobile-first UI (simulate a mobile app screen at max 390px width, centered on page)
2. Uses a blue/indigo color scheme consistent with a UPI/banking app
3. Shows the complete user journey for this feature (minimum 3-4 distinct screens/states)
4. Uses smooth CSS transitions between states
5. Has realistic UPI-style UI components: UPI ID fields, bank account display, amount input, PIN screen, success screens
6. Includes screen navigation indicator (dots or step counter)
7. Is fully interactive with JavaScript state management (show/hide screens)
8. Shows realistic dummy data (UPI IDs like user@upi, bank names, amounts)
9. Has a mobile status bar at top and bottom nav hints

## IMPORTANT:
- Return ONLY the complete HTML code starting with <!DOCTYPE html>
- No markdown, no explanation — pure HTML
- All CSS in <style> tags, all JS in <script> tags
- No external dependencies except Google Fonts via CDN
- Must be fully self-contained and interactive
`;

    const html = await callOpenAI(prompt, '', 'gpt-4o');
    let cleanHtml = html;
    if (html.includes('```html')) {
      cleanHtml = html.split('```html')[1].split('```')[0].trim();
    } else if (html.includes('```')) {
      cleanHtml = html.split('```')[1].split('```')[0].trim();
    }
    res.json({ success: true, html: cleanHtml });
  } catch (err) {
    console.error('Prototype error:', err.message);
    res.status(500).json({ error: err.message || 'Prototype generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 5: GENERATE PRODUCT COMMUNICATIONS
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/comms', async (req, res) => {
  try {
    const { featureName, featureDescription, canvas } = req.body;

    const [productDoc, faqsRaw, circularRaw, videoScriptRaw] = await Promise.all([
      // 5a. Product Document
      callOpenAI(`
Generate a comprehensive Product Document for the UPI feature: **${featureName}**.

Feature Description: ${featureDescription}
Canvas Summary: ${JSON.stringify(canvas, null, 2)}

The product document must include:
1. Executive Summary
2. Feature Overview & Objectives
3. Target User Segments
4. Detailed Feature Specifications (functional + non-functional requirements)
5. User Journey (step-by-step flow)
6. Sample User Scenarios (3 scenarios: happy path, edge case, error case)
7. API/Technical Specifications Overview
8. Test Cases (at least 10: Test ID | Scenario | Steps | Expected Result | Pass/Fail Criteria)
9. UI/UX Guidelines
10. Security & Compliance Requirements
11. Launch Checklist
12. Appendix: Glossary

Write in professional product documentation style. Be comprehensive and specific.
`),

      // 5b. FAQs
      callOpenAI(`
Generate 20 comprehensive FAQs for the UPI feature: **${featureName}**.

Feature: ${canvas?.feature || ''}
Risks: ${canvas?.potentialRisks || ''}
Compliance: ${canvas?.compliance || ''}

Create FAQs covering:
- What the feature is and how it works (5 questions)
- How to use it / user journey (5 questions)
- Security and privacy concerns (4 questions)
- Technical and compatibility questions (3 questions)
- Regulatory and compliance questions (3 questions)

Return as JSON array ONLY:
[{"q": "Question 1?", "a": "Answer 1."}, ...]

Return ONLY the JSON array, no other text.
`, '', 'gpt-4o'),

      // 5c. Regulatory Circular
      callOpenAI(`
Draft a formal NPCI/RBI-style regulatory circular for the launch of UPI feature: **${featureName}**.

Feature Description: ${featureDescription}
Compliance Requirements: ${canvas?.compliance || ''}
Market View: ${canvas?.marketView || ''}

The circular must follow official format:
- Circular Reference Number: NPCI/UPI/OC/${new Date().getFullYear()}/XXX
- Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
- To: All Member Banks / PSP Banks / Third Party Apps
- Subject: Introduction of ${featureName} on UPI Platform
- Sections: Background, Scope, Key Features, Implementation Requirements, Timelines, Compliance Requirements, Contact
- Signature block: Chief Executive Officer, NPCI

Write in formal regulatory language. Be precise and authoritative.
`),

      // 5d. Video Scripts
      callOpenAI(`
Write two video scripts for the UPI feature: **${featureName}**.

## Script 1: Product Demo Video (60-90 seconds)
- Target audience: End users
- Tone: Friendly, simple, reassuring
- Show the feature in action step-by-step
- Include on-screen text suggestions and voiceover

## Script 2: PM Explanation Video (3-5 minutes)
- Target audience: Internal stakeholders, ecosystem partners
- Tone: Professional, strategic
- Cover: problem statement, solution, how it works, why now, expected impact
- Include speaker notes and slide suggestions

Format clearly with headers separating the two scripts.
`, '', 'gpt-4o'),
    ]);

    // Parse FAQs JSON
    let faqs = [];
    try {
      const faqsCleaned = faqsRaw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      faqs = JSON.parse(faqsCleaned);
    } catch {
      faqs = [{ q: 'What is this feature?', a: faqsRaw }];
    }

    res.json({
      success: true,
      comms: { productDoc, faqs, circular: circularRaw, videoScript: videoScriptRaw },
    });
  } catch (err) {
    console.error('Comms error:', err.message);
    res.status(500).json({ error: err.message || 'Communications generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 6: RBI GUIDELINES CHECK
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/rbi', async (req, res) => {
  try {
    const { featureName, featureDescription, canvas } = req.body;

    const prompt = `
Conduct a comprehensive RBI & NPCI Regulatory Compliance Analysis for the UPI feature: **${featureName}**.

Feature Description: ${featureDescription}
Canvas Compliance Notes: ${canvas?.compliance || ''}
Potential Risks: ${canvas?.potentialRisks || ''}

## REQUIRED OUTPUT SECTIONS:

### 1. APPLICABLE RBI REGULATIONS
List all directly applicable RBI regulations, master directions, and circulars. For each, provide:
- Regulation name and reference number
- What it governs
- How it applies to this feature
- Compliance status: GREEN (compliant by default), AMBER (requires action), RED (potential conflict)

### 2. APPLICABLE NPCI CIRCULARS & GUIDELINES
List all relevant NPCI operational circulars and guidelines. For each:
- Circular reference, key requirement, action needed from PSPs/banks

### 3. DATA PROTECTION & PRIVACY
- DPDP Act 2023 implications
- RBI data localisation requirements
- Customer consent requirements
- Data retention and deletion obligations

### 4. SECURITY REQUIREMENTS
- Mandatory security standards (PCI DSS, IS Audit)
- Authentication requirements (2FA, device binding)
- Transaction monitoring obligations

### 5. CONSUMER PROTECTION REQUIREMENTS
- Disclosure requirements to customers
- Grievance redressal obligations
- Reversal rights

### 6. COMPLIANCE TIMELINE & ACTIONS
Table: Action Item | Responsible Party | Deadline | Priority (High/Medium/Low)

### 7. REGULATORY RISK RATING
Overall risk rating: LOW / MEDIUM / HIGH with justification.

### 8. RECOMMENDATIONS
Top 5 compliance actions to take before launch.

Be comprehensive and cite actual regulation references. Format clearly with headers and bullet points.
`;

    const guidelines = await callOpenAI(prompt);
    res.json({ success: true, guidelines });
  } catch (err) {
    console.error('RBI Guidelines error:', err.message);
    res.status(500).json({ error: err.message || 'RBI guidelines generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 7: TECH DEPLOYMENT PLAN
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/deployment', async (req, res) => {
  try {
    const { featureName, featureDescription, canvas } = req.body;

    const prompt = `
Generate a comprehensive Technical Deployment Plan for the UPI feature: **${featureName}**.

Feature Description: ${featureDescription}
Product Operating Notes: ${canvas?.productOperating || ''}
Compliance: ${canvas?.compliance || ''}

## REQUIRED OUTPUT:

### 1. ARCHITECTURE OVERVIEW
- High-level system architecture
- Integration points with UPI infrastructure (NPCI switch, PSP apps, bank CBS)
- New components/services needed
- Data flow diagram description

### 2. API SPECIFICATIONS
Define key APIs: API name, method, endpoint, request parameters, response structure, error codes

### 3. DATABASE CHANGES
- New tables/collections needed
- Schema changes to existing tables
- Data migration plan

### 4. INTEGRATION REQUIREMENTS
- PSP Bank integration requirements
- Remitter/Beneficiary bank changes
- Third-party integrations

### 5. DEPLOYMENT PHASES
## Phase 1: Development (Timeline, team, deliverables)
## Phase 2: Testing (UAT, load testing)
## Phase 3: Pilot (limited rollout plan)
## Phase 4: Full Launch (rollout strategy)

### 6. GO-LIVE CHECKLIST
A checklist of 20 items to verify before go-live. (These will be interactive in the UI — list them clearly)

### 7. MONITORING & ALERTING
- Key metrics to monitor
- Alert thresholds
- Dashboard requirements

### 8. ROLLBACK PLAN
- Rollback triggers
- Rollback procedure
- Communication plan

Format with clear headers, bullet points, and tables where appropriate.
`;

    const deployment = await callOpenAI(prompt);
    res.json({ success: true, deployment });
  } catch (err) {
    console.error('Deployment error:', err.message);
    res.status(500).json({ error: err.message || 'Deployment plan generation failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// ROUTE 8: CHATBOT
// ─────────────────────────────────────────────────────────────
app.post('/api/feature/chatbot', async (req, res) => {
  try {
    const { featureName, question, faqContext, productDocExcerpt } = req.body;

    const prompt = `
You are an AI assistant trained on the product documentation and FAQs for the UPI feature: **${featureName}**.

## FAQ KNOWLEDGE BASE:
${faqContext || 'Not available.'}

## PRODUCT DOCUMENTATION EXCERPT:
${productDocExcerpt || 'Not available.'}

## USER QUESTION:
${question}

Answer the user's question based on the knowledge base above. Keep the answer concise (2-4 sentences) and clear. If the answer isn't in the knowledge base, use your UPI domain knowledge but note it's general guidance.
`;

    const answer = await callOpenAI(prompt, '', 'gpt-4o-mini');
    res.json({ success: true, answer });
  } catch (err) {
    console.error('Chatbot error:', err.message);
    res.status(500).json({ error: err.message || 'Chatbot response failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// STREAMING ROUTES (SSE — real-time token-by-token)
// ─────────────────────────────────────────────────────────────

app.post('/api/feature/research/stream', async (req, res) => {
  const { featureName, featureDescription } = req.body;
  if (!featureName || !featureDescription)
    return res.status(400).json({ error: 'Feature name and description required.' });

  const prompt = `
You are conducting a comprehensive deep research report for a new UPI feature.

FEATURE NAME: ${featureName}
FEATURE DESCRIPTION: ${featureDescription}

Write a complete structured research report with these sections:

### FEATURE SUMMARY
Plain-language explanation of what this feature does, who it serves, and the problem it solves.

### MARKET ANALYSIS
• Demand signals, user segments, data points
• Competitive landscape and differentiation window
• Ecosystem partner interest (PSPs, merchants, aggregators)
• Market timing and macro trends

### NEED ASSESSMENT
• Why build this now — urgency and opportunity cost
• Differentiation type: incremental vs exponential
• Delta in user experience vs current state
• Cannibalization risk to existing UPI products
• Cost of NOT building this

### SCALABILITY POTENTIAL
• Market anchors (demand and supply side)
• Addressable users: Year 1, Year 2, Year 3
• Revenue opportunity: transaction uplift, fee revenue, monetization
• Infrastructure: can existing UPI rails support this?

### VALIDATION STRATEGY
• MVP design and pilot approach
• Key metrics that confirm success or failure
• Pilot cohort recommendation

### PRODUCT OPERATING MODEL
• 3 Success KPIs (specific and measurable)
• Grievance redressal approach
• Day 0 automation requirements
• SGF (Settlement Guarantee Fund) impact
• FRM (Fraud Risk Management) changes needed
• Infrastructure and existing transaction flow impact

### REGULATORY & COMPLIANCE VIEW
• Applicable RBI regulations and master directions
• Relevant NPCI circulars
• New guidelines likely needed
• Must-have compliances for PSPs, banks, merchants

### RISK ASSESSMENT
• Fraud risk: new attack vectors
• Infosec risk: data exposure risks
• Legal risk: liability gaps and ambiguities
• Data privacy risk: DPDP Act 2023 implications
• 2nd order negative effects at scale

### PRICING & REVENUE MODEL
• UPI economics fit: zero-MDR or commercial
• 3-year revenue projection (Year 1 / Year 2 / Year 3)
• Market willingness to pay
• Revenue share model: NPCI / PSPs / banks

Be specific with numbers. Use bullet points. Write 1500-2000 words total.
`;
  await streamOpenAI(res, prompt);
});

app.post('/api/feature/rbi/stream', async (req, res) => {
  const { featureName, featureDescription, canvas } = req.body;
  const prompt = `
Conduct a comprehensive RBI & NPCI Regulatory Compliance Analysis for: **${featureName}**.

Description: ${featureDescription}
Compliance notes from canvas: ${canvas?.compliance || ''}
Risk notes: ${canvas?.potentialRisks || ''}

## REQUIRED SECTIONS:

### 1. APPLICABLE RBI REGULATIONS
For each regulation: name, reference number, how it applies, compliance status (GREEN/AMBER/RED)

### 2. APPLICABLE NPCI CIRCULARS & GUIDELINES
Circular reference, key requirement, actions needed

### 3. DATA PROTECTION & PRIVACY
DPDP Act 2023 implications, data localisation, consent requirements, retention obligations

### 4. SECURITY REQUIREMENTS
PCI DSS, IS Audit, 2FA, device binding, transaction monitoring

### 5. CONSUMER PROTECTION
Disclosure requirements, grievance redressal, reversal rights

### 6. COMPLIANCE TIMELINE & ACTIONS
| Action Item | Responsible Party | Deadline | Priority |

### 7. REGULATORY RISK RATING
Overall risk rating: LOW / MEDIUM / HIGH with justification

### 8. TOP 5 PRE-LAUNCH ACTIONS
Specific steps to take before launching this feature

Be comprehensive, cite real regulation references.
`;
  await streamOpenAI(res, prompt);
});

app.post('/api/feature/deployment/stream', async (req, res) => {
  const { featureName, featureDescription, canvas } = req.body;
  const prompt = `
Generate a comprehensive Technical Deployment Plan for UPI feature: **${featureName}**.

Description: ${featureDescription}
Operating model: ${canvas?.productOperating || ''}
Compliance: ${canvas?.compliance || ''}

## REQUIRED SECTIONS:

### 1. ARCHITECTURE OVERVIEW
System architecture, integration points with UPI infrastructure, new components needed, data flow

### 2. API SPECIFICATIONS
Key APIs: name, method, endpoint, request parameters, response, error codes

### 3. DATABASE CHANGES
New tables/schemas, migration plan, existing table changes

### 4. INTEGRATION REQUIREMENTS
PSP bank requirements, remitter/beneficiary bank changes, third-party integrations

## Phase 1: Development
Timeline, team structure, key deliverables

## Phase 2: Testing
UAT plan, load testing targets, integration testing

## Phase 3: Pilot
Limited rollout strategy, pilot cohort selection, success criteria

## Phase 4: Full Launch
National rollout strategy, communication plan, day-0 readiness

### 6. GO-LIVE CHECKLIST
List exactly 20 items, one per line, starting with a dash (-). These will be interactive checkboxes.

### 7. MONITORING & ALERTING
Metrics to monitor, alert thresholds, dashboard requirements

### 8. ROLLBACK PLAN
Triggers, procedure, communication plan

Format clearly. Be specific and actionable.
`;
  await streamOpenAI(res, prompt);
});

// ─────────────────────────────────────────────────────────────
// CONTEXT FILE MANAGEMENT ROUTES
// ─────────────────────────────────────────────────────────────

// LIST all uploaded context files
app.get('/api/context/files', (req, res) => {
  try {
    if (!fs.existsSync(CONTEXT_DIR)) return res.json({ files: [] });
    const files = fs.readdirSync(CONTEXT_DIR)
      .filter(f => ['.txt','.pdf','.docx','.md','.json'].includes(path.extname(f).toLowerCase()))
      .map(f => {
        const stat = fs.statSync(path.join(CONTEXT_DIR, f));
        return {
          name: f,
          size: (stat.size / 1024).toFixed(1) + ' KB',
          uploadedAt: stat.mtime.toISOString(),
        };
      });
    res.json({ files, contextLength: DYNAMIC_CONTEXT.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPLOAD one or more context files
app.post('/api/context/upload', upload.array('files', 20), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No valid files uploaded. Allowed: .txt .pdf .docx .md .json' });
    }
    // Reload context with newly uploaded files
    DYNAMIC_CONTEXT = await loadContextFiles();
    res.json({
      success: true,
      uploaded: req.files.map(f => f.originalname),
      message: `${req.files.length} file(s) uploaded and added to context.`,
      contextLength: DYNAMIC_CONTEXT.length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE a context file
app.delete('/api/context/files/:filename', async (req, res) => {
  try {
    const filePath = path.join(CONTEXT_DIR, req.params.filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found.' });
    fs.unlinkSync(filePath);
    // Reload context without the deleted file
    DYNAMIC_CONTEXT = await loadContextFiles();
    res.json({ success: true, message: `${req.params.filename} deleted from context.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// RELOAD context manually (if files changed on disk)
app.post('/api/context/reload', async (req, res) => {
  try {
    DYNAMIC_CONTEXT = await loadContextFiles();
    res.json({ success: true, message: 'Context reloaded.', contextLength: DYNAMIC_CONTEXT.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  ai: 'openai',
  contextFiles: fs.existsSync(CONTEXT_DIR) ? fs.readdirSync(CONTEXT_DIR).length : 0,
  contextLength: DYNAMIC_CONTEXT.length,
  timestamp: new Date().toISOString(),
}));

// ─────────────────────────────────────────────────────────────
// STARTUP — load context files then start server
// ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;

(async () => {
  DYNAMIC_CONTEXT = await loadContextFiles();
  app.listen(PORT, () => {
    console.log(`\n🚀 Product Build Framework Backend running on port ${PORT}`);
    console.log(`   AI Provider  : OpenAI (gpt-4o)`);
    console.log(`   Context files: ${DYNAMIC_CONTEXT.length > 0 ? DYNAMIC_CONTEXT.length + ' chars loaded' : 'none (drop files into context-files/)'}`);
    console.log(`   Health check : http://localhost:${PORT}/api/health\n`);
  });
})();
