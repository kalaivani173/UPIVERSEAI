"""
main.py — Feature Builder Backend (Python FastAPI)

Run:
    uvicorn main:app --host 0.0.0.0 --port 3001 --reload

Routes:
    POST /api/feature/research           ← with RAG + multi-step
    POST /api/feature/canvas
    POST /api/feature/canvas/suggest
    POST /api/feature/prototype          ← 3-pass: screen plan + HTML + React code
    POST /api/feature/comms              ← includes user journey + prototype image placeholders
    POST /api/feature/rbi
    POST /api/feature/deployment         ← includes API specs (UPI Solution Architect)
    POST /api/feature/chatbot
    POST /api/feature/research/stream    ← SSE (6-stage RAG pipeline)
    POST /api/feature/rbi/stream         ← SSE
    POST /api/feature/deployment/stream  ← SSE (includes API specs)
    GET  /api/context/files
    POST /api/context/upload
    DELETE /api/context/files/{filename}
    POST /api/context/reload
    GET  /api/health
"""

import asyncio
import json
import os
import pathlib
import re
import shutil
from datetime import datetime
from typing import Any, Dict, List, Optional

import aiofiles
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from openai import AsyncOpenAI
from pydantic import BaseModel, model_validator

from context_loader import load_context_files
import feature_store
import llm_cache

# ─────────────────────────────────────────────────────────────
# BASE MODEL — coerces null → "" for all Optional[str] fields
# ─────────────────────────────────────────────────────────────
class NullSafeModel(BaseModel):
    """All request models inherit this to handle null strings from JS frontends."""
    @model_validator(mode='before')
    @classmethod
    def coerce_null_strings(cls, data):
        if not isinstance(data, dict):
            return data
        result = dict(data)
        for field_name, field_info in cls.model_fields.items():
            if result.get(field_name) is None:
                ann = field_info.annotation
                # Check Union args (handles Optional[str] = Union[str, None])
                args = getattr(ann, '__args__', ())
                if ann is str or str in args:
                    result[field_name] = ''
        return result

# ─────────────────────────────────────────────────────────────
# STARTUP
# ─────────────────────────────────────────────────────────────
load_dotenv()

# Toggle RAG on/off via RAG_ENABLED in .env (default: false)
RAG_ENABLED: bool = os.getenv("RAG_ENABLED", "false").lower() == "true"

# ─── LLM Provider config ────────────────────────────────────
# Switch between "openrouter" and "openai" via LLM_PROVIDER in .env
LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "openrouter").lower()
LLM_MODEL: str = os.getenv("LLM_MODEL", "openai/gpt-4o")
LLM_MODEL_FAST: str = os.getenv("LLM_MODEL_FAST", "openai/gpt-4o-mini")
LLM_MAX_TOKENS: int = int(os.getenv("LLM_MAX_TOKENS", "3500"))

if LLM_PROVIDER == "openrouter":
    openai_client = AsyncOpenAI(
        api_key=os.getenv("OPENROUTER_API_KEY"),
        base_url="https://openrouter.ai/api/v1",
        default_headers={
            "HTTP-Referer": "https://upiverse.ai",
            "X-Title": "UPIVerseAI Feature Builder",
        },
    )
else:
    openai_client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

app = FastAPI(title="Feature Builder API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CONTEXT_DIR = pathlib.Path(__file__).parent / "context-files"
CONTEXT_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".txt", ".pdf", ".docx", ".md", ".json"}
MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB

# Dynamic context — loaded once at startup, reloaded on upload/delete
dynamic_context: str = ""


# ─────────────────────────────────────────────────────────────
# CORE UPI SYSTEM CONTEXT
# ─────────────────────────────────────────────────────────────
UPI_SYSTEM_CONTEXT = """
You are a senior product strategist and UPI API expert for the Unified Payments Interface (UPI) ecosystem in India.
You have deep knowledge of the NPCI UPI API Technology Specifications V1.2.3 and all ecosystem participants.

## UPI ECOSYSTEM & API KNOWLEDGE BASE

### What is UPI?
UPI is a real-time payment system by NPCI enabling instant transfers via Virtual Payment Address (VPA/UPI ID).
Launched 2016. Processes 13-15 billion transactions/month. 350M+ active users.

### Key Participants:
1. **NPCI** – Scheme operator and switch; orgId = "NPCI" in all NPCI-originated messages
2. **PSP Banks** – Provide UPI app (PhonePe, Google Pay, BHIM); send ReqPay, receive RespPay
3. **Remitter Bank (Payer Bank)** – Debits payer; processes auth via Cred (PIN/AADHAAR)
4. **Beneficiary Bank (Payee Bank)** – Credits payee; resolves account via RespAuthDetails
5. **Merchants (P2M)** – Accept via QR, UPI ID, payment links

### UPI Transaction Flow (per NPCI Spec V1.2.3):
Step 1: Payer PSP → ReqPay → NPCI (URL: https://<host>/upi/ReqPay/1.0/urn:txnid:<txnId>)
         NPCI immediately returns: <upi:Ack api="ReqPay" reqMsgId="" err="" ts=""/>
Step 2: NPCI → ReqAuthDetails → Payee PSP (resolve VPA to account Ac details)
         Payee PSP → RespAuthDetails → NPCI (Ac addrType + IIN/UIDNUM or IFSC/ACNUM)
Step 3: NPCI → Debit instruction → Remitter Bank (Payer authenticates: Cred type=PIN subType=MPIN)
Step 4: Remitter Bank debits account → confirms to NPCI (RespPay with approvalNum)
Step 5: NPCI → Credit instruction → Beneficiary Bank → credits payee account
Step 6: NPCI → RespPay → Initiating PSP (result=SUCCESS/FAILURE/PARTIAL/DEEMED, Ref for PAYER+PAYEE)
Step 7: NPCI → ReqTxnConfirmation → Other involved PSPs
Total: < 10 seconds

### NPCI API Spec V1.2.3 — Complete API List (19 APIs):
1.  ReqPay / RespPay — Core payment (PAY/COLLECT/DEBIT/CREDIT/REVERSAL/REFUND)
2.  ReqAuthDetails / RespAuthDetails — Payee address resolution
3.  ReqListPsp / RespListPsp — Get all registered PSPs
4.  ReqListAccPvd / RespListAccPvd — Get account providers
5.  ReqListKeys / RespListKeys — PKI public keys for encryption (ki=yyyymmdd)
6.  ReqListAccount / RespListAccount — Accounts linked to mobile/Aadhaar
7.  ReqListVae / RespListVae — Verified Address Entries (anti-phishing whitelist)
8.  ReqManageVae / RespManageVae — Manage VAE (ADD/UPDATE/REMOVE)
9.  ReqValAdd / RespValAdd — Validate beneficiary address (returns maskName)
10. ReqSetCre / RespSetCre — Set/change MPIN
11. ReqRegMob / RespRegMob — Mobile registration (first-time MPIN set)
12. ReqChkTxn / RespChkTxn — Check transaction status (post-timeout; result can be PENDING)
13. ReqOtp / RespOtp — Request OTP for customer
14. ReqBalEnq / RespBalEnq — Balance enquiry (Bal.Data = base64 ISO 8583 DE-54)
15. ReqHbt / RespHbt — Heartbeat (type=EOD|ALIVE)
16. ReqPendingMsg / RespPendingMsg — Pending collect requests for mobile/Aadhaar
17. ReqTxnConfirmation / RespTxnConfirmation — Txn confirmation to non-initiating PSPs

### Namespace & URL:
- xmlns:upi="http://npci.org/upi/schema/"
- URL pattern: https://<host>/upi/<ApiName>/1.0/urn:txnid:<txnId>
- ACK: <upi:Ack xmlns:upi="" api="" reqMsgId="" err="" ts=""/>

### Complete ReqPay XML (NPCI Spec V1.2.3):
<upi:ReqPay xmlns:upi="http://npci.org/upi/schema/">
  <Head ver="1.0" ts="YYYY-MM-DDThh:mm:ss+05:30" orgId="[psp_orgId max20]" msgId="[max35]"/>
  <Meta>
    <Tag name="PAYREQSTART" value="[ISODateTime]"/>
    <Tag name="PAYREQEND" value="[ISODateTime]"/>
  </Meta>
  <Txn id="[UUID max35]" note="[max50]" custRef="[max12]" refId="[max35]" refUrl="[max35]"
       ts="[ISODateTime]" type="PAY|COLLECT|DEBIT|CREDIT|REVERSAL|REFUND"
       orgTxnId="[for reversals]" orgRespCode="[for reversals]">
    <RiskScores>
      <Score provider="sp" type="TXNRISK" value="[0-100]"/>
      <Score provider="npci" type="TXNRISK" value="[0-100]"/>
    </RiskScores>
    <Rules>
      <Rule name="EXPIREAFTER" value="[1-64800 minutes, default 30]"/>
      <Rule name="MINAMOUNT" value="[amount for collect]"/>
    </Rules>
  </Txn>
  <Payer addr="[VPA user@bank max255]" name="[max99]" seqNum="[max3]" type="PERSON|ENTITY" code="[MCC 4digits]">
    <Info>
      <Identity type="PAN|UIDAI|BANK" verifiedName="[max99]"/>
      <Rating VerifiedAddress="TRUE|FALSE"/>
    </Info>
    <Device>
      <Tag name="MOBILE" value="91nnnnnnnnnn"/>         <!-- format: 91nnnnnnnnnn -->
      <Tag name="GEOCODE" value="12.9667,77.5667"/>      <!-- lat,long -->
      <Tag name="LOCATION" value="Area, City, ST, IN"/>  <!-- mandatory for P2M -->
      <Tag name="IP" value="[IPv4/v6]"/>
      <Tag name="TYPE" value="MOB|SMS|WAP|IVR|USDC|USDB|POS|INET|ATM|MATM"/>
      <Tag name="ID" value="[TerminalId max35]"/>
      <Tag name="OS" value="[max20 e.g. Android 14]"/>
      <Tag name="APP" value="[max20 e.g. BHIM 2.0]"/>
      <Tag name="CAPABILITY" value="[DE61 RuPay spec max999]"/>
    </Device>
    <Ac addrType="ACCOUNT">   <!-- OR AADHAAR(IIN,UIDNUM) | MOBILE(MMID,MOBNUM) | CARD(ACTYPE,CARDNUM) -->
      <Detail name="IFSC" value="[11chars]"/>
      <Detail name="ACTYPE" value="SAVINGS|CURRENT|DEFAULT"/>
      <Detail name="ACNUM" value="[account number]"/>
    </Ac>
    <Creds>
      <Cred type="PIN" subType="MPIN">
        <Data code="[encCode]" ki="[yyyymmdd]">[Base64 AES-encrypted MPIN]</Data>
      </Cred>
      <!-- OR type="AADHAAR" subType="IIR|FMR|FIR|OTP" with Skey Ki + Hmac -->
      <!-- OR type="PreApproved" subType="NA" for pre-approved debits -->
    </Creds>
    <Amount value="[fractionDigits:2, totalDigits:15]" curr="INR">
      <Split name="PURCHASE|CASHBACK|PARAMOUNT" value="[amount]"/>
    </Amount>
  </Payer>
  <Payees>
    <Payee addr="[VPA max255]" name="[max99]" seqNum="[max3]" type="PERSON|ENTITY" code="[MCC]">
      <Info>
        <Identity type="PAN|UIDAI|BANK" verifiedName="[max99]"/>
        <Rating VerifiedAddress="TRUE|FALSE"/>
      </Info>
      <Amount value="[amount]" curr="INR"/>
    </Payee>
  </Payees>
</upi:ReqPay>

### RespPay XML:
<upi:RespPay xmlns:upi="http://npci.org/upi/schema/">
  <Head ver="1.0" ts="[ts]" orgId="npci" msgId="[max35]"/>
  <Txn id="[same txnId]" note="" refId="" custRef="" ts="" type="PAY|COLLECT"/>
  <Resp reqMsgId="[original msgId]" result="SUCCESS|FAILURE|PARTIAL|DEEMED" errCode="[max3]">
    <Ref type="PAYER" seqNum="1" addr="[payer VPA]" regName="[max99]"
         settAmount="[amount]" orgAmount="[amount]" settCurrency="INR"
         acNum="[masked]" approvalNum="[max6]" respCode="[max3]" reversalRespCode="[max3]"/>
    <Ref type="PAYEE" seqNum="2" addr="[payee VPA]" regName="[max99]"
         settAmount="[amount]" orgAmount="[amount]" settCurrency="INR"
         acNum="[masked]" approvalNum="[max6]" respCode="[max3]" reversalRespCode="[max3]"/>
  </Resp>
</upi:RespPay>

### ReqAuthDetails XML (NPCI → Payee PSP):
<upi:ReqAuthDetails xmlns:upi="http://npci.org/upi/schema/">
  <Head ver="1.0" ts="[ts]" orgId="NPCI" msgId="[max35]"/>
  <Txn id="[same txnId]" note="" refId="" ts="" type="PAY|COLLECT">
    <RiskScores>...</RiskScores>
  </Txn>
  <Payer addr="[payer VPA]" name="" seqNum="1" type="PERSON">
    <Amount value="[amount]" curr="INR"/>
  </Payer>
  <Payees>
    <Payee addr="[payee VPA]" name="" seqNum="2">
      <Amount value="[amount]" curr="INR"/>
    </Payee>
  </Payees>
</upi:ReqAuthDetails>

### RespAuthDetails XML (Payee PSP → NPCI):
<upi:RespAuthDetails xmlns:upi="http://npci.org/upi/schema/">
  <Head ver="1.0" ts="[ts]" orgId="[payee_psp]" msgId="[max35]"/>
  <Resp reqMsgId="[original msgId]" result="SUCCESS|FAILURE" errCode=""/>
  <Txn id="[same txnId]" note="" refId="" ts="" type="PAY"/>
  <Payer addr="[payer VPA]" name="" seqNum="1" type="PERSON">
    <Ac addrType="AADHAAR">
      <Detail name="IIN" value="[6digits]"/>
      <Detail name="UIDNUM" value="[12digits]"/>
    </Ac>
    <Creds>
      <Cred type="PIN" subType="MPIN">
        <Data code="[encCode]" ki="[yyyymmdd]">[Base64 encrypted]</Data>
      </Cred>
    </Creds>
    <Amount value="[amount]" curr="INR"/>
  </Payer>
  <Payees>
    <Payee addr="[payee VPA]" name="" seqNum="2">
      <Ac addrType="ACCOUNT">
        <Detail name="IFSC" value="[11chars]"/>
        <Detail name="ACTYPE" value="SAVINGS"/>
        <Detail name="ACNUM" value="[acnum]"/>
      </Ac>
      <Amount value="[amount]" curr="INR"/>
    </Payee>
  </Payees>
</upi:RespAuthDetails>

### Key Attribute Definitions (NPCI Spec V1.2.3):
- Head.ts: ISODateTime YYYY-MM-DDThh:mm:ss+05:30 (max 25)
- Head.orgId: Assigned by NPCI (max 20, alphanumeric)
- Head.msgId: Unique per message for Req/Resp correlation (max 35)
- Txn.id: UUID, globally unique, created by originator (max 35), same across entire flow
- Txn.note: Free text printed on passbook (max 50)
- Txn.refId: External reference (loan/invoice number) (max 35)
- Txn.custRef: Customer reference number (max 12)
- Txn.type: PAY (push) | COLLECT (pull) | CREDIT | DEBIT | REFUND | REVERSAL
- Payer/Payee.addr: VPA format user@bank (max 255)
- Amount.value: Decimal fractionDigits=2, totalDigits=15
- Resp.result: SUCCESS | FAILURE | PARTIAL | DEEMED | PENDING
- Resp.errCode: UPI error code (max 3)
- Ref.approvalNum: Generated by authorising system (max 6)
- Cred.Data: Base64+AES encrypted, ki = key index date yyyymmdd

### UPI Response / Error Codes:
00=Approved/Success | Z9=Insufficient funds | ZM=Invalid MPIN | Z6=MPIN blocked
Z8=Amount limit exceeded | YF=Account frozen | ZI=FRM declined | XY=Bank offline
XI=Timeout | U30=Transaction pending/deemed | U16=Name mismatch | RZ=Reversal success

### Scenario Example — Direct Pay (from NPCI Spec):
Ram (ram@sbi, SBI Mobile) pays ₹5000 to Laxmi (laxmi1987@boi, BOI Aadhaar):
ReqPay: orgId="sbi", Txn.id="8ENSVVR4QOS7X1UGPY7JGUV444PL9T2C3QM", type="PAY"
  → Payer: addr="ram@sbi", Ac addrType="MOBILE" MMID/MOBNUM
  → Payee: addr="laxmi1987@boi", Amount=5000.00 INR
ReqAuthDetails: orgId="NPCI" → to BOI to resolve laxmi1987@boi
RespAuthDetails: orgId="boi", Payee Ac addrType="AADHAAR" IIN=508505 UIDNUM=123456789012
RespPay: orgId="npci", result="SUCCESS", Ref PAYER approvalNum="AWHWU9", Ref PAYEE approvalNum="ESOP61"

### UPI Key Products:
P2P (₹1L/txn) | P2M (₹2L/txn) | UPI Lite (≤₹500, offline) | AutoPay/Mandates
SBMD (Single Block Multiple Debit) | 123PAY (feature phones) | One World (NRIs) | UPI Circle (delegated)

Always use namespace http://npci.org/upi/schema/, correct element names, and exact attribute formats from this spec.
"""


# ─────────────────────────────────────────────────────────────
# UPISIM LIVE CODEBASE CONTEXT
# This is the actual running UPI Simulator the new feature APIs
# will be added to. Use this to determine REUSE / EXTEND / NEW.
# ─────────────────────────────────────────────────────────────
UPISIM_API_CONTEXT = """
## UPISIM — LIVE UPI ECOSYSTEM SIMULATOR (Spring Boot 3.5.5, Java 17)

The UPIVerseAI project has a fully running UPI simulator with 5 Spring Boot microservices.
When designing API specifications for a new feature, you MUST cross-reference these existing
services and endpoints to determine the correct approach:
  - REUSE: call an existing endpoint as-is
  - EXTEND: add optional XML attributes to an existing message / add a new handler in an existing controller
  - NEW: add a brand-new @RestController + @Service + DTO to UPISim (justify why existing endpoints are insufficient)

### MICROSERVICES & PORTS
| Service         | Port | DB                      | Role                                        |
|-----------------|------|-------------------------|---------------------------------------------|
| UPISim          | 8081 | H2 (dev) / PostgreSQL   | Central UPI Switch — full state machine     |
| PayerPSP        | 8080 | None (stateless)        | Payer PSP — initiates payments & mandates   |
| PayeePSP        | 8082 | None (stateless)        | Payee PSP — handles ReqAuthDetails          |
| RemitterBank    | 8083 | None (stateless)        | Payer's bank — processes DEBIT              |
| BeneficiaryBank | 8084 | None (stateless)        | Payee's bank — processes CREDIT             |

---

### UPISIM EXISTING REST ENDPOINTS (Port 8081)

#### UPI Message Endpoints (XML, Content-Type: application/xml)
| Controller                    | Method | URL                                              | Purpose                                       |
|-------------------------------|--------|--------------------------------------------------|-----------------------------------------------|
| ReqPayController              | POST   | /upi/ReqPay/2.0/urn:txnid:{txnId}               | Receive payment request from PayerPSP         |
| RespPayCommonController       | POST   | /upi/RespPay/2.0/urn:txnid:{txnId}              | Receive DEBIT/CREDIT/PAY responses            |
| RespAuthController            | POST   | /upi/RespAuthDetails/{version}/{txnId}           | Receive auth response from PayeePSP           |
| ReqHbtController              | POST   | /upi/ReqHbt/2.0/urn:txnid:{txnId}               | Receive heartbeat (any PSP/Bank)              |
| ReqMandateController          | POST   | /upi/ReqMandate/2.0/urn:txnid:{txnId}           | Receive mandate request                       |
| RespAuthMandateController     | POST   | /upi/RespAuthMandate/{version}/{txnId}           | Mandate auth response                         |
| RespMandateController         | POST   | /upi/RespMandate/{version}/{txnId}               | Mandate response from bank                    |
| RespMandateConfirmationCtrl   | POST   | /upi/RespMandateConfirmation/{version}/{txnId}   | Mandate confirmation response                 |

#### Admin / Dashboard Endpoints (JSON)
| Controller              | Method | URL                         | Purpose                            |
|-------------------------|--------|-----------------------------|------------------------------------|
| PspBankController       | GET    | /psp-banks                  | List all registered PSP banks      |
| PspBankController       | POST   | /psp-banks                  | Register a new PSP bank            |
| PspBankController       | PUT    | /psp-banks/{id}             | Update PSP bank config             |
| PspBankController       | DELETE | /psp-banks/{id}             | Remove PSP bank                    |
| DashboardController     | GET    | /dashboard/banks            | Bank status overview               |
| DashboardController     | GET    | /dashboard/all              | All transactions with final status |
| TransactionLogController| GET    | /dashboard/txn/{txnId}      | XML logs for a transaction         |
| TransactionLogController| GET    | /dashboard/status/{txnId}   | Latest status of a transaction     |
| NodeStatusController    | GET    | /api/nodes                  | All node statuses (UP/DOWN)        |
| NodeStatusController    | POST   | /api/nodes/{orgId}/status   | Update a node's status             |

---

### UPISIM EXISTING SERVICES (Business Logic)
| Service                  | Responsibility                                                           |
|--------------------------|--------------------------------------------------------------------------|
| ReqPayService            | Validates ReqPay, returns ACK, triggers async ReqAuthDetails to PayeePSP |
| TransactionCoordinator   | STATE MACHINE — drives the flow based on events received                 |
| ReqPayDebitService       | Sends ReqPay(type=DEBIT) to RemitterBank                                 |
| ReqPayCreditService      | Sends ReqPay(type=CREDIT) to BeneficiaryBank                             |
| FinalRespPayService      | Sends RespPay(type=PAY) back to PayerPSP                                 |
| RoutingService           | Resolves bank URL by VPA handle / IFSC / orgId from psp_bank table       |
| ReqMandateService        | Handles ReqMandate flow                                                  |
| MandateCoordinator       | Mandate state machine (parallel to TransactionCoordinator)               |
| ReqHbtService            | Processes heartbeat, sends async RespHbt                                 |
| HeartbeatService         | Persists heartbeat data, updates node status                             |
| PSPBankService           | CRUD for psp_bank table                                                  |
| NodeStatusService        | Tracks UP/DOWN status of all nodes                                       |
| TransactionLogService    | Logs all inbound/outbound/ACK messages to transaction_logs table         |

### TRANSACTION COORDINATOR — STATE MACHINE (Key to understanding flow)
```
Event: RespAuthDetails received (SUCCESS)
  └──► TransactionCoordinator triggers ReqPayDebitService
         └──► Sends ReqPay(type=DEBIT) to RemitterBank (8083)

Event: RespPay(DEBIT) received (SUCCESS)
  └──► TransactionCoordinator triggers ReqPayCreditService
         └──► Sends ReqPay(type=CREDIT) to BeneficiaryBank (8084)

Event: RespPay(CREDIT) received (SUCCESS)
  └──► TransactionCoordinator triggers FinalRespPayService
         └──► Sends RespPay(type=PAY) to PayerPSP (8080)
```
NEW FEATURE APIs must plug into this state machine — either:
  a) Insert a new step between existing events (e.g., between DEBIT and CREDIT)
  b) Add a new parallel event branch (e.g., loyalty reward after CREDIT)
  c) Add a new entry-point Controller (e.g., ReqSplitPay before ReqPay)

---

### UPISIM DATABASE ENTITIES (JPA / H2 / PostgreSQL)
| Entity            | Table               | Key Fields                                                                         |
|-------------------|---------------------|------------------------------------------------------------------------------------|
| PspBank           | psp_bank            | id, name, orgId, iin, ifsc, handle(@upi), bankUrl, bankCode, lastHeartbeat, status |
| TransactionLog    | transaction_logs    | id, txnId, api, direction(INBOUND/OUTBOUND/ACK), uri, payload(XML TEXT), createdAt, status |
| HeartbeatMessage  | heartbeat_message   | id, txnId, orgId, rawXml, createdAt                                                |
| NodeStatusEntity  | node_status         | id, orgId, status(UP/DOWN/UNKNOWN), lastUpdated                                    |

---

### PAYERPSP EXISTING ENDPOINTS (Port 8080)
| Controller               | Method | URL                                      | Purpose                              |
|--------------------------|--------|------------------------------------------|--------------------------------------|
| PayerController          | POST   | /upi/Pay                                 | Initiate payment (payerVpa,payeeVpa,amount) |
| HbtController            | POST   | /upi/Hbt                                 | Send heartbeat to UPISim             |
| HbtController            | POST   | /upi/RespHbt/2.0/urn:txnid:{txnId}      | Receive RespHbt from UPISim          |
| FinalRespPayController   | POST   | /upi/RespPay/2.0/urn:txnid:{txnId}      | Receive final payment result         |
| MandateController        | POST   | /upi/Mandate                             | Initiate mandate                     |

### PAYEEPSP EXISTING ENDPOINTS (Port 8082)
| Controller               | Method | URL                                           | Purpose                       |
|--------------------------|--------|-----------------------------------------------|-------------------------------|
| AuthDetailsController    | POST   | /upi/ReqAuthDetails/2.0/urn:txnid:{txnId}    | Receive & process auth request|
| HbtController            | POST   | /upi/RespHbt/2.0/urn:txnid:{txnId}           | Receive RespHbt               |
| ReqAuthMandateController | POST   | /upi/ReqAuthMandate/2.0/urn:txnid:{txnId}    | Mandate auth request          |
| ReqMandateConfCtrl       | POST   | /upi/ReqMandateConfirmation/2.0/...          | Mandate confirmation          |

### REMITTERBANK EXISTING ENDPOINTS (Port 8083)
| Controller               | Method | URL                                      | Purpose                          |
|--------------------------|--------|------------------------------------------|----------------------------------|
| RemitterController       | POST   | /upi/ReqPay/2.0/urn:txnid:{txnId}       | Receive DEBIT, send RespPay(DEBIT)|
| ReqMandateController     | POST   | /upi/ReqMandate/2.0/urn:txnid:{txnId}   | Receive mandate from UPISim      |
| HbtController            | POST   | /upi/RespHbt/2.0/urn:txnid:{txnId}      | Receive RespHbt                  |

### BENEFICIARYBANK EXISTING ENDPOINTS (Port 8084)
| Controller               | Method | URL                                      | Purpose                           |
|--------------------------|--------|------------------------------------------|-----------------------------------|
| BeneficiaryController    | POST   | /upi/ReqPay/2.0/urn:txnid:{txnId}       | Receive CREDIT, send RespPay(CREDIT)|
| HbtController            | POST   | /upi/RespHbt/2.0/urn:txnid:{txnId}      | Receive RespHbt                   |

---

### UPISIM JAXB XML MESSAGE CLASSES (Java DTOs — already implemented)
These Java classes already exist in com.npci.UPISim.dto:
  ReqPay, RespPay, ReqAuthDetails, RespAuthDetails,
  ReqMandate, RespMandate, ReqHbt, RespHbt,
  Ack, Head, Txn, RiskScores, Score, Rules, Rule,
  Payer, Payee, Payees, Amount, Split,
  Info, Identity, Rating, Device, Tag,
  Ac, Detail, Creds, Cred, Data, Resp, Ref

When extending an existing message, ADD new optional @XmlAttribute or @XmlElement to the
relevant DTO class. When creating a new message type, add a new DTO + controller + service.

### UTILITIES ALREADY AVAILABLE IN UPISIM
  XmlUtil.java        — marshal/unmarshal JAXB objects to/from XML string
  XmlPrettyPrinter    — formats XML for logs
  AckUtil.java        — builds Ack XML response
  UPILogUtil.java     — structured transaction logging
  TxnIdGenerator      — generates unique txnId (UUID format, max 35 chars)
  TxnOriginRegistry   — tracks which org initiated which transaction
  TransactionStore    — in-memory store for active transaction context
  MandateStore        — in-memory store for active mandate context

### KEY ARCHITECTURAL PATTERNS IN UPISIM
1. ALL UPI message endpoints return Ack SYNCHRONOUSLY (immediate HTTP 200 + Ack XML)
2. ALL business logic runs ASYNCHRONOUSLY (CompletableFuture.runAsync)
3. ROUTING uses psp_bank table: handle → bankUrl, ifsc → bankUrl, orgId → bankUrl
4. ALL messages logged to transaction_logs table (direction: INBOUND/OUTBOUND/ACK)
5. HEARTBEAT every 3 minutes from all PSPs/Banks (ReqHbt/RespHbt cycle)
6. CORS enabled for all origins (CorsFilterConfig)
"""


# ─────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────
def build_system_prompt(extra: str = "") -> str:
    base = UPI_SYSTEM_CONTEXT + dynamic_context
    return base + (f"\n\n{extra}" if extra else "")


async def call_openai(user_prompt: str, system_extra: str = "", model: str = None, max_tokens: int = None) -> str:
    """Non-streaming LLM call with automatic retry on 429 rate-limit errors. Responses are cached."""
    model = model or LLM_MODEL
    max_tokens = max_tokens or LLM_MAX_TOKENS
    system_content = build_system_prompt(system_extra)
    messages = [
        {"role": "system", "content": system_content},
        {"role": "user",   "content": user_prompt},
    ]

    # Check cache first
    cache_key = llm_cache.make_key(model, messages, 0, {"max_tokens": max_tokens})
    cached = llm_cache.get(cache_key)
    if cached is not None:
        return cached

    delays = [15, 30, 60]  # seconds to wait before retry 1, 2, 3
    for attempt, delay in enumerate(delays + [None], start=1):
        try:
            response = await openai_client.chat.completions.create(
                model=model,
                max_tokens=max_tokens,
                user="internal-tool",
                messages=messages,
            )
            content = response.choices[0].message.content or ""
            llm_cache.put(cache_key, content, model)
            return content
        except Exception as e:
            is_rate_limit = "429" in str(e) or "rate_limit" in str(e).lower() or "rate limit" in str(e).lower()
            if is_rate_limit and delay is not None:
                print(f"[LLM] Rate limit hit (attempt {attempt}), retrying in {delay}s…")
                await asyncio.sleep(delay)
                continue
            raise  # re-raise non-429 errors or final attempt


async def stream_openai(user_prompt: str, system_extra: str = "", model: str = None):
    """
    Async generator that yields SSE-formatted chunks from LLM.
    Each chunk: data: {"delta": "..."}\n\n
    Final chunk: data: [DONE]\n\n
    """
    model = model or LLM_MODEL
    try:
        stream = await openai_client.chat.completions.create(
            model=model,
            max_tokens=LLM_MAX_TOKENS,
            stream=True,
            user="internal-tool",
            messages=[
                {"role": "system", "content": build_system_prompt(system_extra)},
                {"role": "user",   "content": user_prompt},
            ],
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content or ""
            if delta:
                yield f"data: {json.dumps({'delta': delta})}\n\n"
        yield "data: [DONE]\n\n"

    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"


def clean_json(raw: str) -> str:
    """Strip markdown code fences from LLM JSON output."""
    cleaned = re.sub(r"```json\s*", "", raw)
    cleaned = re.sub(r"```\s*", "", cleaned)
    return cleaned.strip()


# ─────────────────────────────────────────────────────────────
# RAG KNOWLEDGE LAYER
# ─────────────────────────────────────────────────────────────
async def build_rag_context(feature_name: str, feature_desc: str) -> Dict[str, str]:
    """
    Extracts structured, categorised knowledge from uploaded context files.
    Returns a dict with 4 keys: npci_circulars, rbi_guidelines, existing_apis, past_features.
    Falls back to empty strings when no relevant content is found.
    Skipped entirely when RAG_ENABLED=false in .env.
    """
    if not RAG_ENABLED:
        return {
            "npci_circulars":  "",
            "rbi_guidelines":  "",
            "existing_apis":   "",
            "past_features":   "",
            "raw_summary":     "RAG disabled — using built-in UPI domain knowledge.",
        }

    if not dynamic_context:
        return {
            "npci_circulars":  "",
            "rbi_guidelines":  "",
            "existing_apis":   "",
            "past_features":   "",
            "raw_summary":     "No uploaded knowledge files — using built-in UPI domain knowledge.",
        }

    context_excerpt = dynamic_context[:6000]

    rag_prompt = f"""You are a UPI domain expert extracting relevant knowledge from a knowledge base.

FEATURE BEING RESEARCHED: "{feature_name}"
DESCRIPTION: {feature_desc}

KNOWLEDGE BASE:
{context_excerpt}

Extract ONLY facts directly relevant to this feature from the knowledge base. Organise them into these 4 categories.
If a category has no relevant content, write "None found."

Return ONLY valid JSON (no markdown):
{{
  "npci_circulars": "Relevant NPCI circulars, operational guidelines, circular numbers, and requirements that apply",
  "rbi_guidelines": "Relevant RBI Master Directions, PPI guidelines, payment system regulations that apply",
  "existing_apis":  "Existing UPI APIs, message types, XML schemas, or technical specifications relevant to this feature",
  "past_features":  "Similar past features, precedents, or related product launches documented in the knowledge base"
}}"""

    try:
        raw = await call_openai(rag_prompt, model=LLM_MODEL_FAST)
        parsed = json.loads(clean_json(raw))
        # Build a compact combined summary for inline use
        parts = []
        for k, v in parsed.items():
            if v and v.strip() not in ("None found.", ""):
                parts.append(f"[{k.upper().replace('_',' ')}] {v.strip()}")
        parsed["raw_summary"] = "\n".join(parts) if parts else "No specific context found in uploaded files."
        return parsed
    except Exception:
        return {
            "npci_circulars":  "",
            "rbi_guidelines":  "",
            "existing_apis":   "",
            "past_features":   "",
            "raw_summary":     "RAG extraction failed — using built-in UPI domain knowledge.",
        }


def sse_response(generator) -> StreamingResponse:
    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "Access-Control-Allow-Origin": "*",
            "X-Accel-Buffering": "no",
        },
    )


# ─────────────────────────────────────────────────────────────
# PYDANTIC REQUEST MODELS
# ─────────────────────────────────────────────────────────────
class ResearchRequest(NullSafeModel):
    featureName: str
    featureDescription: str

class CanvasRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    researchReport: Optional[str] = ""

class SuggestRequest(NullSafeModel):
    featureName: str
    fieldKey: Optional[str] = ""
    fieldLabel: Optional[str] = ""
    currentContent: Optional[str] = ""
    userEdit: Optional[str] = ""
    researchReport: Optional[str] = ""

class PrototypeRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}

class CommsRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}

class RBIRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}

class DeploymentRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}
    rbiGuidelines: Optional[str] = ""

class CertificationRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}
    researchReport: Optional[str] = ""

class MessageDumpRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}

class XSDRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}

class XSDRemodifyRequest(NullSafeModel):
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}
    xsdSchema: Optional[str] = ""
    comments: str

class ChatbotRequest(NullSafeModel):
    featureName: str
    question: str
    faqContext: Optional[str] = ""
    productDocExcerpt: Optional[str] = ""


# ─────────────────────────────────────────────────────────────
# ROUTE 1 — DEEP RESEARCH (Standard + RAG + Multi-Step)
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/research")
async def feature_research(body: ResearchRequest):
    if not body.featureName or not body.featureDescription:
        raise HTTPException(400, "Feature name and description are required.")
    try:
        name = body.featureName
        desc = body.featureDescription

        # ── Step 1: RAG Knowledge Base Scan ──────────────────
        rag = await build_rag_context(name, desc)

        rag_section = f"""### RAG KNOWLEDGE BASE FINDINGS
**NPCI Circulars:** {rag['npci_circulars'] or 'None found in uploaded files.'}
**RBI Guidelines:** {rag['rbi_guidelines'] or 'None found in uploaded files.'}
**Existing APIs:** {rag['existing_apis'] or 'None found in uploaded files.'}
**Past Features:** {rag['past_features'] or 'None found in uploaded files.'}
"""

        # ── Steps 2-4: Parallel specialist analysis ──────────
        market_prompt = f"""You are a UPI market analyst conducting deep research for: "{name}" — {desc}

RAG Knowledge Base context:
{rag['raw_summary']}

Produce a detailed analysis (400 words) covering:

### MARKET ANALYSIS
• Demand signals: which user segments want this, with estimated numbers
• Competitive landscape: existing features/competitors, differentiation window
• Ecosystem partner interest: PSP banks, merchants, aggregators who benefit
• Market timing: macro trends and readiness signals

### NEED ASSESSMENT
• Why build this NOW — urgency and opportunity cost
• Type of differentiation: incremental improvement vs exponential UX leap
• UX delta: quantify improvement over current state
• Cannibalization risk to existing UPI products (UPI Lite, AutoPay, Circle, etc.)
• Consequence of NOT building: retention, market share, ecosystem trust"""

        regulatory_prompt = f"""You are an NPCI/RBI regulatory expert conducting compliance research for: "{name}" — {desc}

RAG Knowledge Base context:
{rag['npci_circulars'] or 'No circulars found.'}
{rag['rbi_guidelines'] or 'No RBI guidelines found.'}

Produce a detailed analysis (350 words) covering:

### REGULATORY & COMPLIANCE VIEW
• Applicable RBI regulations — cite specific Master Directions, Circulars with reference numbers
• Relevant NPCI circulars — operational guidelines that apply
• New regulatory guidance likely needed before launch
• Must-have compliances for PSPs, remitter banks, beneficiary banks, merchants

### RISK ASSESSMENT
• Fraud risk: new attack vectors and fraud patterns
• Information security risk: data exposure, breach vectors
• Legal risk: liability gaps, ambiguities in existing framework
• Data privacy risk: DPDP Act 2023 implications
• 2nd-order negative effects at scale"""

        technical_prompt = f"""You are a UPI solution architect and product strategist for: "{name}" — {desc}

RAG Knowledge Base context:
{rag['existing_apis'] or 'No API context found.'}
{rag['past_features'] or 'No past feature context found.'}

Produce a detailed analysis (400 words) covering:

### SCALABILITY POTENTIAL
• Demand/supply anchors that can make this mainstream
• Addressable user base: Year 1, Year 2, Year 3 estimates
• Revenue opportunity: transaction uplift, fees, indirect monetization
• Can existing UPI rails (NPCI switch, PSP apps, bank CBS) support this?

### VALIDATION STRATEGY
• MVP: minimum viable version to test the hypothesis
• Key success/failure metrics
• Pilot design: which PSPs, geographies, user cohorts

### PRODUCT OPERATING MODEL
• 3 specific, measurable Success KPIs
• Grievance redressal approach
• Day 0 automation requirements
• SGF impact (Settlement Guarantee Fund exposure)
• FRM impact (Fraud Risk Management — new vectors)

### PRICING & REVENUE MODEL
• Fit within UPI zero-MDR framework
• 3-year revenue projection (Year 1 / Year 2 / Year 3)
• Market willingness to pay across segments
• Revenue share: NPCI / PSPs / banks"""

        market_result, regulatory_result, technical_result = await asyncio.gather(
            call_openai(market_prompt, model=LLM_MODEL_FAST),
            call_openai(regulatory_prompt, model=LLM_MODEL_FAST),
            call_openai(technical_prompt, model=LLM_MODEL_FAST),
        )

        # ── Step 5: Final Synthesis ───────────────────────────
        synthesis_prompt = f"""You are a senior product strategist at NPCI. Synthesize the research below into a concise FEATURE SUMMARY for: "{name}".

Market Research:
{market_result[:800]}

Regulatory Findings:
{regulatory_result[:600]}

Technical Feasibility:
{technical_result[:600]}

RAG Knowledge:
{rag['raw_summary']}

Write a FEATURE SUMMARY section (250 words) that:
1. Explains the feature clearly in plain language for a layman
2. Makes the strongest business case for building it
3. Highlights the most critical regulatory consideration
4. Cites relevant past features or APIs from the knowledge base (if any)
5. Gives a clear go / conditional-go / no-go recommendation with rationale

### FEATURE SUMMARY"""

        feature_summary = await call_openai(synthesis_prompt)

        report = f"""{feature_summary}

---

{market_result}

---

{regulatory_result}

---

{technical_result}

---

{rag_section}"""

        return {
            "success": True,
            "report": report,
            "ragFindings": rag,
            "featureName": name,
            "featureDescription": desc,
        }
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 2 — GENERATE PRODUCT CANVAS
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/canvas")
async def feature_canvas(body: CanvasRequest):
    try:
        feature_ctx = f"""Feature: {body.featureName}
Description: {body.featureDescription or "See research report."}
Research: {(body.researchReport or "Not available — use your UPI domain knowledge.")[:1500]}"""

        # ── Prompt A: Strategic / Business sections (14 keys) ──
        prompt_a = f"""
{feature_ctx}

Return ONLY valid JSON (no markdown, no code fences) with EXACTLY these 14 keys:
{{
  "feature_summary": "2-3 sentence plain-language explanation of what this feature does for a layman",
  "need_why": "Core rationale — why NPCI/PSP should build this now",
  "need_differentiation": "Incremental improvement or exponential UX leap? Explain the type of differentiation",
  "need_delta_ux": "How much does this improve the end-user experience? Quantify if possible",
  "need_cannibalize": "Which existing UPI products or features does this compete with or replace?",
  "need_if_not_built": "Consequences if NOT built — user churn, market share loss, opportunity cost",
  "market_ecosystem_response": "How PSP banks, merchants, and aggregators will react (adoption ease, resistance)",
  "market_ecosystem_efforts": "Investment and effort required from ecosystem participants to enable this",
  "market_regulatory": "Anticipated RBI/NPCI regulatory stance — supportive, neutral, or needs new circular?",
  "scalability_anchors": "Demand-side and supply-side anchors that can make this mainstream at scale",
  "scalability_impact": "Addressable user base (Year 1/2/3 estimates) and revenue/transaction uplift opportunity",
  "comms_tagline": "1-line product tagline for this feature",
  "comms_value_prop": "Core value proposition — what problem it solves and for whom",
  "comms_audience": "Primary target audience and secondary audience"
}}
"""

        # ── Prompt B: Technical / Ops / Timeline sections (13 keys) ──
        prompt_b = f"""
{feature_ctx}

Return ONLY valid JSON (no markdown, no code fences) with EXACTLY these 13 keys:
{{
  "validation_hypothesis": "The core hypothesis to test — what must be true for this feature to succeed?",
  "validation_metrics": "Key metrics to validate success or failure in the pilot",
  "validation_pilot": "Pilot design — which PSPs, geographies, or user cohorts to start with",
  "operations_risks": "• Top operational risks (fraud, infosec, legal, data privacy, 2nd-order effects)",
  "operations_constraints": "• Key constraints — technology, regulation, cost, or timeline",
  "operations_dependencies": "• Critical dependencies — APIs, internal teams, RBI approvals, partner banks",
  "technical_apis": "UPI APIs, NPCI systems, and 3rd-party integrations required",
  "technical_architecture": "High-level architecture — new component vs. extension of existing UPI flow",
  "technical_effort": "T-shirt size (S/M/L/XL) and estimated build timeline in weeks/months",
  "timeline_phases": "• Key delivery phases: Discovery → Build → Pilot → Scale with rough timelines",
  "timeline_go_live": "Target go-live quarter and year (e.g., Q3 2026)",
  "success_kpis": "• Exactly 3 measurable KPIs that define success for this feature",
  "success_review_period": "When to conduct the first post-launch review and what decision it should drive"
}}
"""
        # Run both canvas halves in parallel using the fast model
        raw_a, raw_b = await asyncio.gather(
            call_openai(prompt_a, model=LLM_MODEL_FAST),
            call_openai(prompt_b, model=LLM_MODEL_FAST),
        )

        canvas = {**json.loads(clean_json(raw_a)), **json.loads(clean_json(raw_b))}
        return {"success": True, "canvas": canvas}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 3 — AI SUGGESTION FOR CANVAS FIELD
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/canvas/suggest")
async def canvas_suggest(body: SuggestRequest):
    try:
        prompt = f"""
The product manager is editing the "{body.fieldLabel}" section of the Product Build Canvas for **{body.featureName}**.

## RESEARCH CONTEXT (brief):
{body.researchReport[:1500] if body.researchReport else "Not available."}

## CURRENT CONTENT IN THIS SECTION:
{body.currentContent}

## PM'S EDIT / WHAT THEY TYPED:
{body.userEdit}

## YOUR TASK:
Provide 2-3 improved alternative versions of this canvas section that:
1. Incorporate the PM's edit/intent
2. Are grounded in the research context
3. Are concise, specific, and action-oriented
4. Use bullet points starting with "•" where appropriate

Return a JSON array of strings only:
["Suggestion 1 text...", "Suggestion 2 text...", "Suggestion 3 text..."]

Return ONLY the JSON array, no markdown, no explanation.
"""
        raw = await call_openai(prompt, model=LLM_MODEL_FAST)
        suggestions = json.loads(clean_json(raw))
        return {"success": True, "suggestions": suggestions}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 4 — GENERATE PROTOTYPE HTML
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/prototype")
async def feature_prototype(body: PrototypeRequest):
    try:
        canvas = body.canvas or {}
        feature_summary = canvas.get("feature_summary", body.featureDescription or "")
        technical_apis = canvas.get("technical_apis", "")

        # ── Pass 1: UPI App Designer — Screen & Flow Plan ────────
        screen_plan_prompt = f"""You are a UPI app designer creating a feature for a BHIM-like UPI app.

BASE APP:
- Screens: Home (Scan & Pay, Balance, Transactions), Pay (Enter Amount → PIN → Success), History
- Routing: / → Home, /pay → Pay, /success → Success, /history → History
- Tech: React + Tailwind CSS

NEW FEATURE TO ADD: {body.featureName}
Feature description: {feature_summary}

YOUR TASK:
1. Identify NEW screens needed for this feature
2. Identify EXISTING screens that need modification
3. Define the complete user flow (max 3–4 steps)
4. List new UI components needed
5. State updated routing

RULES:
- Show ₹ currency throughout
- Mock UPI ID: user@bank
- Include success AND failure states
- Keep payment flow within 2–3 steps after initiation
- Maintain consistency with Indian UPI apps (BHIM / GPay style)

OUTPUT — Return ONLY valid JSON:
{{
  "newScreens": [
    {{"name": "Screen Name", "route": "/route", "purpose": "What it does", "keyElements": ["element1", "element2"]}}
  ],
  "modifiedScreens": [
    {{"name": "Existing Screen", "changes": "What changes and why"}}
  ],
  "userFlow": [
    {{"step": 1, "screen": "Screen Name", "userAction": "What user does", "systemAction": "What system does"}}
  ],
  "newComponents": ["Component1", "Component2"],
  "updatedRouting": ["/route → Screen description"],
  "featureTagline": "One-line description shown in app"
}}"""

        screen_plan_raw = await call_openai(screen_plan_prompt, model=LLM_MODEL_FAST)
        screen_plan = {}
        try:
            screen_plan = json.loads(clean_json(screen_plan_raw))
        except Exception:
            screen_plan = {"error": "Could not parse screen plan"}

        # Build structured descriptions for pass 2 & 3
        flow_desc = ""
        if screen_plan.get("userFlow"):
            flow_desc = "\n".join([
                f"Step {s['step']}: {s['screen']} — User: {s.get('userAction','')} | System: {s.get('systemAction','')}"
                for s in screen_plan["userFlow"]
            ])

        new_screens_desc = ""
        if screen_plan.get("newScreens"):
            new_screens_desc = "\n".join([
                f"- {s['name']} ({s.get('route','')}) — {s.get('purpose','')}: {', '.join(s.get('keyElements',[]))}"
                for s in screen_plan["newScreens"]
            ])

        modified_screens_desc = ""
        if screen_plan.get("modifiedScreens"):
            modified_screens_desc = "\n".join([
                f"- {s['name']}: {s.get('changes','')}"
                for s in screen_plan["modifiedScreens"]
            ])

        # ── Pass 2: Full Interactive HTML Prototype ───────────
        prototype_prompt = f"""You are a senior UX designer and frontend engineer building an interactive UPI app prototype.

## FEATURE: {body.featureName}
{feature_summary}

## SCREEN DESIGN PLAN (from UPI App Designer):
New Screens:
{new_screens_desc or "No new screens — extend existing ones"}

Modified Screens:
{modified_screens_desc or "Standard modifications"}

User Flow:
{flow_desc or "Standard UPI payment flow"}

New Components: {', '.join(screen_plan.get('newComponents', []))}

## BUILD REQUIREMENTS (BHIM-like UPI app):
1. Mobile frame: 390px wide, centered, full phone frame with status bar
2. Screens: Home (with feature entry point), feature-specific screens, PIN entry, Success, Failure
3. ₹ currency symbol throughout; mock UPI ID: user@oksbi (payer), merchant@ybl (payee)
4. Color scheme: #1a56db primary, #ffffff background, #f9fafb panels, #16a34a success, #dc2626 error
5. Bottom navigation: Home | Pay | History (active state highlighted)
6. Complete payment flow within 2–3 steps post-initiation
7. Smooth CSS transitions between all screens
8. Interactive 6-digit PIN pad (masked input, backspace, clear)
9. Both Success state (green tick, txn ID, amount, timestamp) and Failure state (red X, error reason, retry)
10. Feature-specific UI elements: {body.featureName}
11. APIs context: {technical_apis or "Standard UPI Pay/Collect APIs"}
12. Screen counter badge (e.g., "Screen 2 of 5")

## OUTPUT:
- Return ONLY complete HTML starting with <!DOCTYPE html>
- All CSS in <style>, all JS in <script>
- No external dependencies except Google Fonts CDN
- Fully self-contained and interactive
- Minimum 4 distinct screens/states
"""
        # Run pass 2 and pass 3 in parallel
        react_code_prompt = f"""You are a senior frontend engineer working on a React + Tailwind UPI application.

--------------------------------------
BASE APP CONTEXT
--------------------------------------
Screens: Home (Scan & Pay, Transactions), Pay (Enter amount → PIN → success), History
Routing: / → Home | /pay → Pay | /success → Success | /history → History
Tech: React + Tailwind CSS

--------------------------------------
NEW FEATURE: {body.featureName}
--------------------------------------
{feature_summary}

Screen plan from UPI designer:
{new_screens_desc or "Extend existing screens"}
Modified screens: {modified_screens_desc or "Standard modifications"}
User flow: {flow_desc or "Standard flow"}
New components: {', '.join(screen_plan.get('newComponents', []))}

--------------------------------------
INSTRUCTIONS
--------------------------------------
1. DO NOT rebuild the existing app
2. Extend existing screens where needed; add new screens only if necessary
3. Maintain realistic UPI UX (BHIM / GPay style)
4. Keep flows minimal and intuitive
5. Show ₹ amounts, mock UPI ID: user@bank
6. Include success AND failure states

--------------------------------------
OUTPUT REQUIRED
--------------------------------------
Provide FOUR sections with clean, production-ready React + Tailwind code:

### 1. CHANGES SUMMARY
- List of modified screens and new screens added
- New components created
- Updated routing table

### 2. NEW FEATURE SCREEN COMPONENT
Complete React component for the primary new screen of this feature.
Use Tailwind utility classes, realistic UPI data (₹ amounts, UPI IDs), proper state management with useState/useEffect.

### 3. HOME SCREEN MODIFICATION
Code snippet showing ONLY the new addition to the existing Home screen component —
the entry point / card / banner for this feature.

### 4. PAYMENT FLOW UPDATE
Code snippet for the updated payment flow showing how this feature integrates
into the existing Pay screen or the new payment source selection step.

Keep each code block clean and self-contained with comments."""

        html_result, react_result = await asyncio.gather(
            call_openai(prototype_prompt),
            call_openai(react_code_prompt, model=LLM_MODEL),
        )

        # Clean HTML fences
        html = html_result
        if "```html" in html:
            html = html.split("```html")[1].split("```")[0].strip()
        elif "```" in html:
            html = html.split("```")[1].split("```")[0].strip()

        return {
            "success":    True,
            "html":       html,
            "screenPlan": screen_plan,
            "reactCode":  react_result,
        }
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 5 — GENERATE PRODUCT COMMUNICATIONS
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/comms")
async def feature_comms(body: CommsRequest):
    try:
        canvas = body.canvas or {}
        today = datetime.now().strftime("%d %B %Y")
        year  = datetime.now().year

        # Run all 4 comms tasks in parallel
        product_doc_task = call_openai(f"""
Generate a comprehensive Product Document for the UPI feature: **{body.featureName}**.

Feature Description: {body.featureDescription}
Canvas Summary: {json.dumps(canvas, indent=2)}

The product document must include ALL sections below. Write in professional product documentation style.

---
## 1. EXECUTIVE SUMMARY
Brief overview: what this feature is, why it exists, expected impact.

## 2. FEATURE OVERVIEW & OBJECTIVES
- Feature purpose and problem solved
- Primary objectives (3–4 bullet points)
- Out-of-scope items

## 3. TARGET USER SEGMENTS
- Primary segment (with demographic and behavioural profile)
- Secondary segments
- Ecosystem participants affected (PSPs, banks, merchants)

## 4. DETAILED FEATURE SPECIFICATIONS
### 4a. Functional Requirements
List all functional requirements as FR-001, FR-002, etc.
### 4b. Non-Functional Requirements
Performance, availability, security, scalability thresholds.

## 5. USER JOURNEY — WITH PROTOTYPE SCREENS
You are a Product Manager creating a visual user journey document for a UPI application.

### User Journey: {body.featureName}

#### Preconditions
- List 3–4 preconditions the user must meet before starting this flow

#### Step 1: Home Screen
**[Prototype Image: Step 1 — Home Screen]**
- **User Action:** What the user sees and taps to initiate the feature
- **System Action:** What the app/system does in response
- **Screen Elements:** UPI ID display, balance, feature entry point (button/card/banner)
- **Description:** User discovers and initiates the feature from the Home screen

#### Step 2: {canvas.get('comms_tagline', body.featureName + ' Screen')}
**[Prototype Image: Step 2 — Feature Screen]**
- **User Action:** [Feature-specific action — e.g., enters amount, selects option, configures feature]
- **System Action:** [Validation, API call, state update — specific to {body.featureName}]
- **Screen Elements:** Key UI elements visible on this screen
- **Description:** Core feature interaction step

#### Step 3: Authentication (UPI PIN Entry)
**[Prototype Image: Step 3 — PIN Entry]**
- **User Action:** Enters 6-digit UPI PIN on the secure PIN pad
- **System Action:** Encrypts PIN, sends to Remitter Bank via NPCI for verification
- **Screen Elements:** Masked PIN input (●●●●●●), numeric keypad, transaction summary with ₹ amount
- **Description:** Standard UPI 2-factor authentication — device binding + UPI PIN

#### Step 4: Transaction Result
**[Prototype Image: Step 4 — Success / Failure Screen]**
- **User Action:** Views transaction confirmation or error
- **System Action:** Displays txn ID, timestamp, amount; updates balance in app
- **Screen Elements:** Status icon (✓ green / ✗ red), Transaction ID, Amount, Date-Time, action buttons
- **Description:** Transaction confirmed or error displayed with recovery option

#### Success Outcome
Describe the exact successful end state — what the user sees, what has changed in their account/app.

#### Failure Scenarios
| Scenario | Cause | User-Facing Message | Recovery Action |
|---|---|---|---|
| Insufficient funds | Account balance < transaction amount | "Transaction failed: Insufficient balance" | Retry with lower amount / add funds |
| Wrong PIN | Incorrect UPI PIN entered | "Incorrect PIN. X attempts remaining" | Re-enter correct PIN |
| Network timeout | API timeout > 30s | "Transaction pending. Check history" | Check transaction history |
| Feature limit exceeded | Daily/monthly limit reached | "Limit exceeded. Try again tomorrow" | Wait or contact bank |

---

## 6. SAMPLE USER SCENARIOS
### Scenario A — Happy Path
Step-by-step narrative of a successful transaction

### Scenario B — Edge Case
Boundary condition (e.g., exact limit amount, first-time user, overnight processing)

### Scenario C — Error & Recovery
User encounters an error, recovers successfully

## 7. API / TECHNICAL SPECIFICATIONS OVERVIEW
Brief overview of APIs involved (from canvas: {canvas.get('technical_apis', 'Standard UPI APIs')})
Architecture summary: {canvas.get('technical_architecture', '')}

## 8. TEST CASES
| Test ID | Scenario | Test Steps | Expected Result | Pass/Fail Criteria |
|---|---|---|---|---|
Generate at least 12 test cases covering positive, negative, and boundary scenarios.

## 9. UI/UX GUIDELINES
- Color palette, typography, spacing guidelines
- Mobile-first design principles (390px baseline)
- Accessibility requirements (WCAG 2.1 AA)
- UPI app consistency requirements (BHIM-like patterns)

## 10. SECURITY & COMPLIANCE REQUIREMENTS
- Authentication: UPI PIN (mandatory 2FA)
- Data encryption: AES-256 in transit and at rest
- DPDP Act 2023 compliance requirements
- PCI DSS applicable controls
- Applicable RBI guidelines

## 11. LAUNCH CHECKLIST
20-item checklist for production readiness.

## 12. APPENDIX: GLOSSARY
Define all UPI-specific acronyms and terms used in this document.
---
Be specific, use ₹ amounts, realistic UPI IDs (user@oksbi, merchant@ybl), and NPCI-standard terminology.
""")

        user_journey_task = call_openai(f"""
You are a Product Manager creating a visual user journey document for a UPI application.
You will use prototype screenshots as reference points for each step.

FEATURE: {body.featureName}
Description: {body.featureDescription}
Canvas: Feature={canvas.get('feature_summary','')}, APIs={canvas.get('technical_apis','')}

-------------------------------------
FLOW DETAILS
-------------------------------------
Flow Name: {body.featureName}
Steps:
1. Home Screen — user discovers and initiates the feature
2. {canvas.get('comms_tagline', body.featureName + ' Screen')} — core feature interaction
3. PIN Entry Screen — authentication
4. Success / Failure Screen — transaction result

-------------------------------------
INSTRUCTIONS
-------------------------------------
1. For each step, reference the corresponding prototype screenshot using the placeholder shown
2. Describe clearly what the user is doing and what the system is doing
3. Keep explanations short and clear (2-3 sentences per step)
4. Maintain UPI app context (India, BHIM-like UX, ₹ currency)
5. Format output as a complete product document section

-------------------------------------
OUTPUT FORMAT (follow exactly)
-------------------------------------

### User Journey: {body.featureName}

#### Preconditions
- [List 3-4 conditions the user must meet]

#### Step 1: Home Screen
[Use Prototype Image 1]
- **User action:** [What user sees and taps]
- **System action:** [App response — UI update, API triggered]
- **Screen Elements:** UPI ID (user@oksbi), balance display, feature entry point
- **Description:** [1-2 sentences in plain language]

#### Step 2: [Feature-Specific Screen — name it precisely for {body.featureName}]
[Use Prototype Image 2]
- **User action:** [Feature-specific — e.g., enters ₹ amount, selects payment source, configures option]
- **System action:** [Validation logic, API call name, state change]
- **Screen Elements:** [Key UI elements on this screen]
- **Description:** [1-2 sentences]

#### Step 3: Authentication (UPI PIN)
[Use Prototype Image 3]
- **User action:** Enters 6-digit UPI PIN on secure PIN pad
- **System action:** Encrypts PIN → sends to Remitter Bank via NPCI NPCI switch
- **Screen Elements:** Masked PIN (●●●●●●), numeric keypad, transaction summary (₹ amount, payee UPI ID)
- **Description:** Standard UPI 2-factor authentication using device binding + UPI PIN

#### Step 4: Success Screen
[Use Prototype Image 4 — Success State]
- **User action:** Views transaction confirmation
- **System action:** Displays TXN-ID, timestamp, ₹ amount, updated balance; sends SMS/push notification
- **Screen Elements:** Green ✓ icon, Transaction ID, Amount, Date-Time, "View Receipt" button, "Go Home" button
- **Description:** Payment confirmed; user can save receipt or return home

#### Step 4b: Failure Screen
[Use Prototype Image 4 — Failure State]
- **User action:** Views error and chooses recovery action
- **System action:** Shows UPI error code + user-friendly message; no debit if pre-debit failure
- **Screen Elements:** Red ✗ icon, error reason, "Retry" button, "Contact Support" link
- **Description:** Transaction failed with clear reason and recovery path

#### Success Outcome
[Describe the exact end state — what changed in the user's account, app, and any downstream systems]

#### Failure Scenarios
| Scenario | Root Cause | User-Facing Message | Recovery Path |
|---|---|---|---|
| Insufficient funds | Balance < txn amount | "Transaction failed: Insufficient balance. Current balance: ₹X" | Retry with lower amount |
| Wrong UPI PIN | Invalid PIN entered | "Incorrect PIN. {'{'}attempts_left{'}'} attempt(s) remaining" | Re-enter correct PIN |
| Bank server timeout | CBS response > 30s | "Transaction pending. Check History in 5 mins" | Auto-reversal within 1 hour |
| Daily limit breached | Txn exceeds ₹1L daily limit | "Daily UPI limit reached. Try tomorrow" | Use net banking |

Be specific to {body.featureName} — add feature-specific failure scenarios beyond these generic ones.
""")

        faqs_task = call_openai(f"""
Generate 20 comprehensive FAQs for the UPI feature: **{body.featureName}**.

Feature: {canvas.get("feature", "")}
Risks: {canvas.get("potentialRisks", "")}
Compliance: {canvas.get("compliance", "")}

Create FAQs covering:
- What the feature is and how it works (5 questions)
- How to use it / user journey (5 questions)
- Security and privacy concerns (4 questions)
- Technical and compatibility questions (3 questions)
- Regulatory and compliance questions (3 questions)

Return as JSON array ONLY:
[{{"q": "Question 1?", "a": "Answer 1."}}, ...]

Return ONLY the JSON array, no other text.
""", model=LLM_MODEL)

        circular_task = call_openai(f"""
Draft a formal NPCI/RBI-style regulatory circular for the launch of UPI feature: **{body.featureName}**.

Feature Description: {body.featureDescription}
Compliance Requirements: {canvas.get("compliance", "")}
Market View: {canvas.get("marketView", "")}

The circular must follow official format:
- Circular Reference Number: NPCI/UPI/OC/{year}/XXX
- Date: {today}
- To: All Member Banks / PSP Banks / Third Party Apps
- Subject: Introduction of {body.featureName} on UPI Platform
- Sections: Background, Scope, Key Features, Implementation Requirements, Timelines, Compliance Requirements, Contact
- Signature block: Chief Executive Officer, NPCI

Write in formal regulatory language. Be precise and authoritative.
""")

        video_task = call_openai(f"""
Write two video scripts for the UPI feature: **{body.featureName}**.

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
""", model=LLM_MODEL)

        product_doc, faqs_raw, circular, video_script, user_journey = await asyncio.gather(
            product_doc_task, faqs_task, circular_task, video_task, user_journey_task
        )

        # Parse FAQs JSON safely
        faqs: List[Dict] = []
        try:
            faqs = json.loads(clean_json(faqs_raw))
        except Exception:
            faqs = [{"q": "What is this feature?", "a": faqs_raw}]

        return {
            "success":     True,
            "overview":    product_doc,
            "productDoc":  product_doc,
            "faqs":        faqs,
            "circular":    circular,
            "videoScript": video_script,
            "userJourney": user_journey,
        }
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 6 — RBI GUIDELINES CHECK (Standard)
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/rbi")
async def feature_rbi(body: RBIRequest):
    try:
        canvas = body.canvas or {}
        prompt = f"""
Conduct a comprehensive RBI & NPCI Regulatory Compliance Analysis for the UPI feature: **{body.featureName}**.

Feature Description: {body.featureDescription}
Canvas Compliance Notes: {canvas.get("compliance", "")}
Potential Risks: {canvas.get("potentialRisks", "")}

## REQUIRED OUTPUT SECTIONS:

### 1. APPLICABLE RBI REGULATIONS
List all directly applicable RBI regulations, master directions, and circulars. For each:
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
"""
        guidelines = await call_openai(prompt)
        return {"success": True, "guidelines": guidelines}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 7 — TECH DEPLOYMENT PLAN + API SPECS (Standard)
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/deployment")
async def feature_deployment(body: DeploymentRequest):
    try:
        canvas = body.canvas or {}

        deployment_prompt = f"""
Generate a comprehensive Technical Deployment Plan for the UPI feature: **{body.featureName}**.

Feature Description: {body.featureDescription}
Product Operating Notes: {canvas.get("productOperating", "")}
Compliance: {canvas.get("compliance", "")}

## REQUIRED OUTPUT:

### 1. ARCHITECTURE OVERVIEW
- High-level system architecture
- Integration points with UPI infrastructure (NPCI switch, PSP apps, bank CBS)
- New components/services needed
- Data flow description

### 2. DATABASE CHANGES
- New tables/collections needed with schema
- Changes to existing tables
- Data migration plan

### 3. INTEGRATION REQUIREMENTS
- PSP Bank integration requirements
- Remitter/Beneficiary bank changes
- Third-party integrations needed

### 4. DEPLOYMENT PHASES
## Phase 1: Development — Timeline, team size, key deliverables
## Phase 2: Testing — UAT plan, load testing targets (TPS), integration testing
## Phase 3: Pilot — Limited rollout strategy, pilot cohort, success/exit criteria
## Phase 4: Full Launch — National rollout, communication plan, day-0 readiness

### 5. GO-LIVE CHECKLIST
List exactly 20 items, one per line starting with a dash (-). These will be interactive checkboxes.

### 6. MONITORING & ALERTING
- Key metrics to monitor (with threshold values)
- Alert conditions and escalation matrix
- Dashboard panels required

### 7. ROLLBACK PLAN
- Rollback triggers and thresholds
- Step-by-step rollback procedure
- Communication template

Format with clear headers, bullet points, and tables where appropriate.
"""

        api_specs_prompt = f"""You are a UPI Solution Architect and NPCI API Designer with authoritative knowledge of the
NPCI UPI API Technology Specifications V1.2.3 (namespace: http://npci.org/upi/schema/).

You also have full access to the LIVE UPISim codebase — a running Spring Boot UPI simulator
that is the actual system where new feature APIs will be implemented. Your API design MUST
specify exactly which UPISim service gets the new/modified code.

FEATURE: {body.featureName}
Description: {body.featureDescription}
Technical APIs from canvas: {canvas.get('technical_apis', 'Standard UPI APIs')}
Architecture: {canvas.get('technical_architecture', '')}

{UPISIM_API_CONTEXT}

NPCI UPI API SPEC V1.2.3 — 19 APIs AVAILABLE:
URL Pattern: https://<host>/upi/<ApiName>/1.0/urn:txnid:<txnId>
Namespace: xmlns:upi="http://npci.org/upi/schema/"
ACK (immediate): <upi:Ack api="" reqMsgId="" err="" ts=""/>

TRANSACTIONAL:
  ReqPay/RespPay — Core: type=PAY|COLLECT|DEBIT|CREDIT|REVERSAL|REFUND
  ReqAuthDetails/RespAuthDetails — NPCI->PayeePSP: resolve VPA to Ac (addrType=AADHAAR|ACCOUNT|MOBILE)
  ReqTxnConfirmation/RespTxnConfirmation — Confirm to non-initiating PSPs
  ReqChkTxn/RespChkTxn — Status check (result=PENDING|SUCCESS|FAILURE|PARTIAL|DEEMED)
  ReqBalEnq/RespBalEnq — Balance (Bal.Data = base64 ISO8583 DE-54)
  ReqSetCre/RespSetCre — Set/change MPIN (NewCred type=PIN subType=MPIN)
  ReqRegMob/RespRegMob — First-time mobile reg
  ReqOtp/RespOtp — OTP request
  ReqValAdd/RespValAdd — Validate VPA (returns maskName)

META:
  ReqListPsp/Resp — All PSPs (name, codes, active, url)
  ReqListAccPvd/Resp — Account providers (IIN, IFSC, prods)
  ReqListKeys/Resp — PKI keys (type=PKI|CLF, ki=yyyymmdd)
  ReqListAccount/Resp — Accounts (maskedAccNumber, IFSC, MMID, CredsAllowed)
  ReqListVae/Resp — Verified Address Entries (VAE anti-phishing)
  ReqManageVae/Resp — Manage VAE (op=ADD|UPDATE|REMOVE)
  ReqPendingMsg/Resp — Pending collects for mobile/Aadhaar
  ReqHbt/Resp — Heartbeat (type=EOD|ALIVE)

KEY XML ELEMENTS (NPCI Spec V1.2.3 exact):
  <Head ver ts orgId msgId> — all messages
  <Txn id[UUID max35] note[max50] custRef[max12] refId[max35] refUrl[max35] ts type orgTxnId orgRespCode>
  <RiskScores><Score provider type value[0-100]>
  <Rules><Rule name[EXPIREAFTER|MINAMOUNT] value>
  <Payer/Payee addr[VPA max255] name[max99] seqNum[max3] type[PERSON|ENTITY] code[MCC 4digits]>
  <Info><Identity type[PAN|UIDAI|BANK] verifiedName[max99]><Rating VerifiedAddress[TRUE|FALSE]>
  <Device><Tag name[MOBILE|GEOCODE|LOCATION|IP|TYPE|ID|OS|APP|CAPABILITY] value>
  <Ac addrType[AADHAAR->IIN,UIDNUM | ACCOUNT->IFSC,ACTYPE,ACNUM | MOBILE->MMID,MOBNUM | CARD->ACTYPE,CARDNUM]>
  <Creds><Cred type[PIN|AADHAAR|OTP|CARD|PreApproved] subType[MPIN|IIR|FMR|OTP|SMS|CVV1|EMV]>
  <Cred.Data code ki>[base64 AES encrypted]</Cred.Data>
  <Amount value[fractionDigits:2 totalDigits:15] curr[INR]><Split name[PURCHASE|CASHBACK|PARAMOUNT]>
  <Resp reqMsgId result[SUCCESS|FAILURE|PARTIAL|DEEMED] errCode[max3]>
  <Ref type[PAYER|PAYEE] seqNum addr regName settAmount orgAmount settCurrency acNum approvalNum[max6] respCode reversalRespCode>

ERROR CODES: 00=OK | Z9=Insufficient | ZM=Invalid MPIN | Z6=MPIN blocked | Z8=Limit exceeded
            YF=Account frozen | ZI=FRM declined | XY=Bank offline | XI=Timeout | U30=Deemed

DESIGN RULES:
1. Analyse ALL 19 NPCI APIs before proposing new ones
2. Prefer ReqPay type=PAY/COLLECT with feature-specific note/custRef encoding
3. Extend with optional XML attributes if small gap (backward compatible)
4. Create new API name only if none of 19 can carry the feature semantics
5. Use exact namespace, element names, attribute names, data types from spec

OUTPUT ALL 8 SECTIONS:

## API SPECIFICATIONS: {body.featureName}

### 1. Feasibility Analysis

#### 1a. NPCI API Feasibility (19 APIs)
For each applicable NPCI API from the 19:
- Can it be used? Yes/Partially/No
- If yes: how (Txn.type used, Ac.addrType, Cred.type, new Txn.note encoding)
- Gap analysis: what is missing
- Verdict: FULL REUSE / EXTEND EXISTING / NEW API REQUIRED

#### 1b. UPISim Codebase Feasibility (CRITICAL — check BEFORE proposing new endpoints)
Review the UPISIM LIVE CODEBASE listed above and answer for each microservice:

| UPISim Service  | Existing Endpoint / Service              | Action Required                          |
|-----------------|------------------------------------------|------------------------------------------|
| UPISim (8081)   | Which controller handles this?           | REUSE as-is / EXTEND controller / NEW controller |
| PayerPSP (8080) | Which endpoint the PSP calls?            | REUSE / ADD new endpoint / MODIFY DTO    |
| PayeePSP (8082) | Does PayeePSP need a new callback?       | REUSE / ADD new endpoint                 |
| RemitterBank (8083) | Any new debit instruction?           | REUSE ReqPay(DEBIT) / ADD new flow       |
| BeneficiaryBank (8084) | Any new credit instruction?       | REUSE ReqPay(CREDIT) / ADD new flow      |

#### 1c. TransactionCoordinator Impact
Does the feature require inserting a new step into UPISim's TransactionCoordinator state machine?
- If YES: specify WHERE in the flow (after which event) and WHAT new event/service to add
- If NO: explain how it runs in parallel or as a separate flow

### 2. API Strategy
Chosen approach with specific justification referencing which of the 19 APIs AND which UPISim services:
- APIs reused: list with exact Txn.type, UPISim endpoint, and zero-code-change confirmation
- Extensions: which JAXB DTO class gets new @XmlAttribute, element name, data type (NPCI spec format)
- New API name (if needed): new Java class names (Controller + Service + DTO) + justify why existing 19 + UPISim endpoints are insufficient

### 3. API Design Table (one per API involved)
| API Name | Direction | URL | Txn.type | Key Request Elements | Key Response Elements | Error Codes | ACK |
|---|---|---|---|---|---|---|---|

### 4. Complete Spec-Compliant XML Samples

#### 4a. ReqPay (or primary request) — Full with ALL mandatory elements
Include: xmlns, Head(ver/ts/orgId/msgId), Meta(PAYREQSTART/PAYREQEND), Txn(all attrs)+RiskScores,
Payer+Info+Device(all 9 Tags)+Ac+Creds+Amount(+Split), Payees+Payee+Amount
Mark feature-specific extensions: <!-- NEW: {body.featureName} extension -->

#### 4b. Immediate ACK

#### 4c. ReqAuthDetails (NPCI→Payee PSP)

#### 4d. RespAuthDetails (Payee PSP→NPCI) — with resolved Ac details

#### 4e. RespPay — SUCCESS (all Ref attributes populated)

#### 4f. RespPay — FAILURE (errCode=Z9, Insufficient funds)

#### 4g. ReqTxnConfirmation (to non-initiating PSP)

### 5. New Attribute/Element Definitions
(Only for extensions/new APIs — use NPCI spec definition format)
| Element | Attribute | Parent | Data Type | Min Len | Max Len | Allowed Values | Mandatory | Description |
|---|---|---|---|---|---|---|---|---|

### 6. End-to-End Entity Interaction Flow
Format each step as:
  Step N: [Sender] → <ApiName>(Txn.type) → [Receiver] | Key data: ...
  Step N+0.5: [Receiver] → <upi:Ack> → [Sender] (immediate)

Include all entities: Payer PSP, NPCI Switch, Payee PSP, Remitter Bank, Beneficiary Bank
Add feature-specific steps that {body.featureName} introduces between existing steps.

### 7. Backward Compatibility
- Existing PSP changes: optional vs mandatory
- Existing bank changes: remitter and beneficiary
- Strategy: ignore-unknown-elements for backward compat
- Versioning: Head.ver / new Txn.type / new endpoint — which approach and why
- Migration: parallel running period (weeks)

### 8. Risk Register
| Risk | Category | Probability | Impact | Mitigation |
|---|---|---|---|---|
Include: MPIN key rotation, new Txn.type recognition, FRM blind spot, RBI approval,
NPCI switch load, feature-specific risks for {body.featureName}

### 9. UPISim Implementation Plan (Java Spring Boot)
Precise developer instructions for implementing this feature in the live UPISim codebase:

#### 9a. Files to CREATE (new)
For each new file:
- Package: com.npci.UPISim.<package>
- Class name + type (Controller / Service / DTO / Repository / Entity)
- Key methods with signature
- Annotations required (@RestController, @Service, @XmlRootElement, etc.)

#### 9b. Files to MODIFY (existing)
For each modified file:
- Full class path (e.g. com.npci.UPISim.service.TransactionCoordinator)
- Exact method to modify or new method to add
- What changes: new event case / new XML attribute / new routing rule

#### 9c. TransactionCoordinator Changes
If the state machine needs updating:
- New constant to add (e.g. public static final String REQ_LOYALTY = "ReqLoyalty";)
- New case/branch in the coordinator logic
- Order in the flow (after which existing event)

#### 9d. Database Changes
- New JPA Entity class (if needed) with table name and fields
- New Repository interface extending JpaRepository
- application.properties changes (if any new config needed)

#### 9e. PSP/Bank Service Changes
For PayerPSP, PayeePSP, RemitterBank, BeneficiaryBank:
- New endpoint URL and Controller method
- New Service method
- DTO changes (add @XmlAttribute to existing class or new class)

#### 9f. End-to-End Test Scenario for UPISim
Provide a curl-based test sequence showing how to trigger and verify the full feature flow:
```bash
# Step 1: Trigger from PayerPSP
curl -X POST http://localhost:8080/upi/<endpoint> ...
# Step 2: Verify in UPISim dashboard
curl http://localhost:8081/dashboard/status/<txnId>
# Step N: Verify final result
curl http://localhost:8081/dashboard/txn/<txnId>
```

Be specific. Reference exact NPCI element names. Avoid generic answers.
Use actual Java class names from the UPISim codebase listed above.
"""

        # Run deployment plan and API specs in parallel
        deployment_result, api_specs_result = await asyncio.gather(
            call_openai(deployment_prompt),
            call_openai(api_specs_prompt),
        )

        return {
            "success":    True,
            "deployment": deployment_result,
            "apiSpecs":   api_specs_result,
        }
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 8a — CERTIFICATION TEST CASES
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/certification")
async def feature_certification(body: CertificationRequest):
    try:
        canvas_summary = ""
        if body.canvas:
            canvas_summary = f"""
- Feature: {body.canvas.get('feature_summary', '')}
- Need: {body.canvas.get('need_why', '')}
- Technical APIs: {body.canvas.get('technical_apis', '')}
- Architecture: {body.canvas.get('technical_architecture', '')}
"""
        prompt = f"""
You are an NPCI UPI certification expert. Generate UPI certification test cases for the new feature: **{body.featureName}**.

## FEATURE DESCRIPTION:
{body.featureDescription or "See canvas summary."}

## CANVAS SUMMARY:
{canvas_summary}

## TASK:
Generate realistic UPI certification test cases following NPCI's official certification test case format.
Return ONLY valid JSON (no markdown, no code fences) with this exact structure:

{{
  "metaApi": [
    {{
      "sNo": 1,
      "testId": "MT_1",
      "apiDetails": "API name and purpose",
      "description": "What this API does for this feature",
      "type": "UPI 1.0",
      "status": "Success",
      "payer": "Y",
      "payee": "Y",
      "remitter": "Y",
      "beneficiary": "Y",
      "entity": "NPCI",
      "testSteps": "1. Step one\\n2. Step two\\n3. Step three"
    }}
  ],
  "payerPsp": [
    {{
      "sNo": 1,
      "testId": "PR_1",
      "details": "Feature-specific transaction detail label",
      "description": "A Pay scenario specific to {body.featureName} where Payer is using VPA & Payee is VPA. FRM Success case (response code -00)",
      "scope": "UPI 1.0",
      "txnInitiatedBy": "Bank",
      "status": "Success",
      "testSteps": "1. Payer PSP initiates a Pay Request for {body.featureName}...\\n2. UPI sends ReqAuthDetail to Payee PSP...\\n3. Payee PSP validates and responds...\\n4. UPI routes to Remitter Bank for authentication...\\n5. Payer authenticates with UPI PIN...\\n6. Remitter Bank debits and confirms...\\n7. Beneficiary Bank credits...\\n8. Success response returned to Payer"
    }}
  ],
  "payeePsp": [
    {{
      "sNo": 1,
      "testId": "PE_1",
      "details": "Collect request detail",
      "description": "A Collect scenario for {body.featureName} where Payee initiates collect request",
      "scope": "UPI 1.0",
      "txnInitiatedBy": "Bank",
      "status": "Success",
      "testSteps": "1. Payee PSP initiates a Collect Request...\\n2. UPI forwards to Payer PSP...\\n3. Payer authenticates and approves...\\n4. Transaction completes"
    }}
  ],
  "remitter": [
    {{
      "sNo": 1,
      "testId": "RE_1",
      "details": "Remitter bank scenario detail",
      "pspAs": "Remitter",
      "description": "A Pay Scenario for {body.featureName} where Payer uses A/C No + IFSC & Payee is VPA",
      "scope": "UPI 1.0",
      "txnInitiatedBy": "NPCI",
      "status": "Success",
      "testSteps": "1. NPCI initiates ReqPay to Remitter Bank...\\n2. Remitter Bank validates account...\\n3. OTP/PIN authentication...\\n4. Debit confirmation sent"
    }}
  ],
  "beneficiary": [
    {{
      "sNo": 1,
      "testId": "BE_1",
      "details": "Beneficiary bank scenario detail",
      "pspAs": "Beneficiary",
      "description": "A Pay Scenario for {body.featureName} where Beneficiary Bank credits payee account",
      "scope": "UPI 1.0",
      "txnInitiatedBy": "NPCI",
      "status": "Success",
      "testSteps": "1. NPCI sends credit instruction to Beneficiary Bank...\\n2. Beneficiary Bank validates VPA/account...\\n3. Credit applied to account...\\n4. Confirmation sent to NPCI"
    }}
  ]
}}

## GENERATION RULES:
1. Generate EXACTLY: 4 META-API cases, 10 PAYER PSP cases, 5 PAYEE PSP cases, 6 REMITTER cases, 5 BENEFICIARY cases
2. PAYER PSP cases must cover: Success (VPA), Success (A/C+IFSC), Success (Aadhaar), Failure (insufficient funds - Z9), Failure (invalid PIN - ZM), Failure (PIN tries exceeded - Z6), Failure (amount limit - Z8), Failure (account frozen - YF), Failure (fraud detected - ZI), Timeout case
3. REMITTER cases must cover: Success, Insufficient funds (Z9), Invalid PIN (ZM), CBS offline (XY), Account frozen (YF), Timeout
4. All test steps must reference {body.featureName}-specific flows
5. Status field: "Success" for success cases, use UPI error codes for failure cases (Z9, ZM, Z6, Z8, YF, ZI, XY, XI, etc.)
6. Test steps should be detailed, 6-12 numbered steps per case
7. Use realistic UPI API message names: ReqPay, RespPay, ReqAuthDetail, RespAuthDetail, ReqBalEnq, RespBalEnq
"""
        # Certification generates 30 test cases — needs higher token limit to avoid JSON truncation
        raw = await call_openai(prompt, model=LLM_MODEL_FAST, max_tokens=3000)
        cert_cases = json.loads(clean_json(raw))
        return {"success": True, "certCases": cert_cases}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 8b — SAMPLE MESSAGE DUMPS (NPCI Spec V1.2.3 Compliant)
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/message-dumps")
async def feature_message_dumps(body: MessageDumpRequest):
    try:
        canvas_summary = ""
        if body.canvas:
            canvas_summary = f"Feature: {body.canvas.get('feature_summary', '')} | APIs: {body.canvas.get('technical_apis', '')}"

        feat_id = body.featureName[:8].upper().replace(' ', '')
        txn_id  = f"TXN{feat_id}20260321001ABCDEF0012"[:35]

        prompt = f"""You are a UPI API integration expert with deep knowledge of the NPCI UPI API Technology Specifications V1.2.3.
Generate complete, realistic, spec-compliant XML message logs for the UPI feature: **{body.featureName}**.

## FEATURE: {body.featureDescription or "UPI payment feature"}
## CONTEXT: {canvas_summary}

## MANDATORY SPEC RULES (from NPCI UPI API Spec V1.2.3):
- Namespace: xmlns:upi="http://npci.org/upi/schema/"
- URL pattern: https://<host>/upi/<ApiName>/1.0/urn:txnid:<txnId>
- Head.ts format: YYYY-MM-DDThh:mm:ss+05:30 (max 25 chars)
- Head.orgId: organisation ID assigned by NPCI (max 20)
- Head.msgId: unique per message, used for Req/Resp correlation (max 35)
- Txn.id: SAME value across ALL messages in one transaction flow (max 35, UUID-style)
- Txn.note: free text printed on passbook (max 50)
- Txn.refId: external reference (max 35)
- Txn.custRef: customer reference (max 12)
- Payer.addr / Payee.addr: VPA format user@bank (max 255)
- Amount value: decimal fractionDigits=2, totalDigits=15
- Cred.Data: Base64 + AES encrypted, ki = key date yyyymmdd
- ACK response (immediate): <upi:Ack xmlns:upi="http://npci.org/upi/schema/" api="ReqPay" reqMsgId="[msgId]" err="" ts="[ts]"/>
- Resp.result: SUCCESS | FAILURE | PARTIAL | DEEMED
- Resp.errCode: 00=success | Z9=insufficient funds | ZM=invalid PIN | XY=bank offline | XI=timeout

## TEST DATA TO USE:
- Txn.id: {txn_id}
- Payer: addr="kalai.kumar@okaxis", name="Kalai Kumar", type=PERSON, IFSC=UTIB0000001, ACTYPE=SAVINGS
- Payee: addr="{body.featureName[:10].lower().replace(' ','')}.merchant@ybl", name="Merchant", type=ENTITY, MCC=5411
- Amount: 500.00 INR (PURCHASE)
- orgId (Payer PSP): "axisbank" | orgId (Payee PSP): "yesbk" | orgId (NPCI): "NPCI"
- Timestamps: 2026-03-21T10:15:00+05:30 → increment by +2s per message
- RiskScore: provider=sp value=10, provider=npci value=5
- approvalNum Payer: "AX7K2M" | approvalNum Payee: "YB9P4R"
- Feature-specific note in Txn.note: reference {body.featureName}

## GENERATE ALL 9 MESSAGE TYPES IN SEQUENCE:

<!-- ═══════════════════════════════════════════════════════════════ -->
<!-- MESSAGE 0: ACK — Immediate acknowledgement from NPCI to Payer PSP -->
<!-- ═══════════════════════════════════════════════════════════════ -->
<!-- Then for each message below, show the full XML: -->

1. **ReqPay** — Payer PSP → NPCI
   (type=PAY, include: Head, Meta[PAYREQSTART/PAYREQEND], Txn[id/note/custRef/refId/refUrl/ts/type]+RiskScores,
    Payer[addr/name/seqNum=1/type/code]+Info+Device[all 9 Tags]+Ac[ACCOUNT]+Creds[PIN/MPIN]+Amount[+Split PURCHASE],
    Payees→Payee[addr/name/seqNum=2/type/code]+Amount)
   -- Add feature-specific elements if this feature needs new XML extensions

2. **ACK** — NPCI→Payer PSP (immediate, before processing)

3. **ReqAuthDetails** — NPCI → Payee PSP
   (orgId="NPCI", same Txn.id, include Payer+amount, Payee+amount; no Creds in ReqAuthDetails)

4. **RespAuthDetails** — Payee PSP → NPCI
   (orgId="yesbk", Resp reqMsgId+result=SUCCESS,
    Payer with Ac[addrType=ACCOUNT, IFSC/ACTYPE/ACNUM]+Creds[PIN/MPIN Data ki+encrypted],
    Payee with Ac[addrType=ACCOUNT]+Amount)
   -- Include feature-specific Ac details if needed

5. **RespPay (to Payer PSP — SUCCESS)** — NPCI → Payer PSP
   (orgId="NPCI", same Txn.id, result=SUCCESS, errCode=00,
    Ref type=PAYER seqNum=1 with settAmount/orgAmount/approvalNum/respCode=00/acNum/regName,
    Ref type=PAYEE seqNum=2 with settAmount/orgAmount/approvalNum/respCode=00/acNum/regName)

6. **ReqTxnConfirmation** — NPCI → Payee PSP
   (orgId="NPCI", TxnConfirmation orgStatus=SUCCESS)

7. **RespTxnConfirmation** — Payee PSP → NPCI
   (result=SUCCESS)

8. **ReqChkTxn** — Payer PSP → NPCI (status check scenario — sent after timeout)
   (type=ChkTxn, orgMsgId=[original msgId], orgTxnId=[same txnId])

9. **RespChkTxn** — NPCI → Payer PSP
   (result=SUCCESS or PENDING, Ref details)

## FORMAT RULES:
- Each message starts with: <!-- ═══ MESSAGE N: <ApiName> | Direction | Timestamp ═══ -->
- Show full XML — do NOT omit mandatory elements
- Comments inside XML to explain feature-specific additions
- After the 9 success-path messages, add ONE FAILURE SCENARIO:

<!-- ═══ FAILURE SCENARIO: Z9 — Insufficient Funds ═══ -->
<!-- Show: ReqPay → ACK → ReqAuthDetails → RespAuthDetails → RespPay(result=FAILURE, errCode=Z9) -->

Return ONLY XML content. No markdown fences. No explanation outside XML comments."""

        message_dumps = await call_openai(prompt, model=LLM_MODEL_FAST)
        if "```xml" in message_dumps:
            message_dumps = message_dumps.split("```xml")[1].split("```")[0].strip()
        elif "```" in message_dumps:
            message_dumps = message_dumps.split("```")[1].split("```")[0].strip()
        return {"success": True, "messageDumps": message_dumps}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 8c — XSD SCHEMA (NPCI Spec V1.2.3 Compliant)
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/xsd")
async def feature_xsd(body: XSDRequest):
    try:
        canvas_summary = ""
        if body.canvas:
            canvas_summary = (
                f"Feature: {body.canvas.get('feature_summary', '')} | "
                f"APIs: {body.canvas.get('technical_apis', '')} | "
                f"Architecture: {body.canvas.get('technical_architecture', '')}"
            )

        feature_ns = body.featureName.lower().replace(' ', '-')

        prompt = f"""You are a UPI XML Schema Definition expert at NPCI with deep knowledge of the NPCI UPI API Technology Specifications V1.2.3.
Generate a complete, valid, production-grade XSD for the UPI feature: **{body.featureName}**.

## FEATURE: {body.featureDescription or "UPI payment feature"}
## TECHNICAL CONTEXT: {canvas_summary}

## MANDATORY SPEC RULES (from NPCI UPI API Spec V1.2.3):
- Base UPI namespace: http://npci.org/upi/schema/
- Feature extension namespace: http://npci.org/upi/{feature_ns}/schema/
- All attribute data types, lengths, and allowed values must match the NPCI spec exactly:
  * Head.ver: string [1..6]
  * Head.ts: ISODateTime YYYY-MM-DDThh:mm:ss+05:30 [max 25]
  * Head.orgId: alphanumeric [1..20]
  * Head.msgId: alphanumeric [1..35]
  * Txn.id: alphanumeric UUID [1..35]
  * Txn.note: alphanumeric [1..50]
  * Txn.refId: alphanumeric [1..35]
  * Txn.refUrl: alphanumeric [1..35]
  * Txn.custRef: alphanumeric [1..12]
  * Txn.type: enumeration PAY|COLLECT|DEBIT|CREDIT|REVERSAL|REFUND
  * Payer/Payee.addr: alphanumeric [1..255]
  * Payer/Payee.name: alphanumeric [1..99]
  * Payer/Payee.seqNum: numeric [1..3]
  * Payer/Payee.type: enumeration PERSON|ENTITY
  * Payer/Payee.code (MCC): numeric [4..4]
  * Identity.type: enumeration PAN|UIDAI|BANK
  * Identity.verifiedName: alphanumeric [1..99]
  * Rating.VerifiedAddress: enumeration TRUE|FALSE
  * Device.Tag.name: enumeration MOBILE|GEOCODE|LOCATION|IP|TYPE|ID|OS|APP|CAPABILITY
  * Ac.addrType: enumeration AADHAAR|ACCOUNT|MOBILE|CARD
  * Ac.Detail.name (ACCOUNT): enumeration IFSC|ACTYPE|ACNUM
  * Ac.Detail.name (AADHAAR): enumeration IIN|UIDNUM
  * Ac.Detail.name (MOBILE): enumeration MMID|MOBNUM
  * Cred.type: enumeration AADHAAR|OTP|PIN|CARD|PreApproved
  * Cred.subType (PIN): MPIN | (AADHAAR): IIR|FMR|FIR|OTP | (OTP): SMS|EMAIL|HOTP|TOTP | (CARD): CVV1|CVV2|EMV
  * Amount.value: decimal fractionDigits=2 totalDigits=15 minInclusive=0
  * Amount.curr: string [1..3]
  * Amount.Split.name: enumeration PURCHASE|CASHBACK|PARAMOUNT
  * RiskScore.provider: string [1..20]
  * RiskScore.value: integer [0..100]
  * Rule.name: enumeration EXPIREAFTER|MINAMOUNT
  * Resp.result: enumeration SUCCESS|FAILURE|PARTIAL|DEEMED|PENDING
  * Resp.errCode: alphanumeric [1..3]
  * Ref.type: enumeration PAYER|PAYEE
  * Ref.settAmount: decimal fractionDigits=2 totalDigits=15
  * Ref.approvalNum: alphanumeric [1..6]
  * Ref.respCode: alphanumeric [1..3]
  * Resp.reqMsgId: alphanumeric [1..35]

## STRUCTURE TO GENERATE:

### SECTION 1 — Common Base Types (reusable complex types from NPCI spec):
- HeadType (ver, ts, orgId, msgId attributes)
- TxnType (id, note, custRef, refId, refUrl, ts, type, orgTxnId, orgRespCode)
- RiskScoreType (provider, type, value)
- RuleType (name, value)
- DeviceTagType (name, value — enumerated names)
- AcDetailType (name, value)
- AcType (addrType, sequence of AcDetail)
- CredDataType (code, ki, content=base64)
- CredType (type, subType, Data, Skey, Hmac)
- AmountSplitType (name, value)
- AmountType (value, curr, optional Split)
- IdentityType (type, verifiedName)
- RatingType (VerifiedAddress)
- InfoType (Identity, Rating)
- RefType (type, seqNum, addr, settAmount, orgAmount, settCurrency, acNum, approvalNum, respCode, reversalRespCode, regName)
- RespType (reqMsgId, result, errCode, sequence of Ref)

### SECTION 2 — Core UPI Message Types:
- ReqPayType (Head, Meta[optional], Txn+RiskScores+Rules, Payer+Info+Device+Ac+Creds+Amount, Payees→Payee)
- RespPayType (Head, Txn+RiskScores, Resp[reqMsgId+result+errCode]+Ref[PAYER]+Ref[PAYEE])
- ReqAuthDetailsType (Head, Txn+RiskScores, Payer+Info+Amount, Payees→Payee+Info+Amount)
- RespAuthDetailsType (Head, Resp, Txn, Payer+Info+Ac+Creds+Amount, Payees→Payee+Ac+Amount)
- ReqChkTxnType (Head, Txn[orgMsgId, orgTxnId])
- RespChkTxnType (Head, Txn, Resp+Ref[PAYER]+Ref[PAYEE])
- ReqTxnConfirmationType (Head, Txn, TxnConfirmation[orgStatus, Ref])
- AckType (api, reqMsgId, err, ts)

### SECTION 3 — Feature Extension Types (ONLY if {body.featureName} requires new XML elements):
Define any NEW elements or attribute extensions that this feature introduces.
These MUST be backward-compatible extensions (optional new attributes, new optional child elements).
Use the feature extension namespace: http://npci.org/upi/{feature_ns}/schema/
Document each new element with xs:annotation + xs:documentation.
If no new elements needed, state: <!-- No new elements required — feature uses existing UPI API ReqPay/RespPay -->

### SECTION 4 — Root Element Declarations:
<xs:element name="ReqPay" type="upi:ReqPayType"/>
<xs:element name="RespPay" type="upi:RespPayType"/>
<xs:element name="ReqAuthDetails" type="upi:ReqAuthDetailsType"/>
<xs:element name="RespAuthDetails" type="upi:RespAuthDetailsType"/>
<xs:element name="ReqChkTxn" type="upi:ReqChkTxnType"/>
<xs:element name="RespChkTxn" type="upi:RespChkTxnType"/>
<xs:element name="Ack" type="upi:AckType"/>
<!-- Plus any feature-specific new root elements -->

## OUTPUT RULES:
- Start with: <?xml version="1.0" encoding="UTF-8"?>
- Use targetNamespace="http://npci.org/upi/schema/" for base types
- All xs:element and xs:attribute must have xs:annotation + xs:documentation with the NPCI spec definition
- Include xs:restriction with exact enumerations for all enum types
- Include minLength, maxLength, pattern constraints as per spec
- Return ONLY valid XSD XML. No markdown. No explanation outside XSD comments."""

        xsd_schema = await call_openai(prompt, model=LLM_MODEL_FAST)
        if "```xml" in xsd_schema:
            xsd_schema = xsd_schema.split("```xml")[1].split("```")[0].strip()
        elif "```" in xsd_schema:
            xsd_schema = xsd_schema.split("```")[1].split("```")[0].strip()
        return {"success": True, "xsdSchema": xsd_schema}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 8c-2 — XSD REMODIFY (apply user comments)
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/xsd/remodify")
async def feature_xsd_remodify(body: XSDRemodifyRequest):
    try:
        canvas_summary = ""
        if body.canvas:
            canvas_summary = (
                f"Feature: {body.canvas.get('feature_summary', '')} | "
                f"APIs: {body.canvas.get('technical_apis', '')} | "
                f"Architecture: {body.canvas.get('technical_architecture', '')}"
            )

        prompt = f"""You are a UPI XML Schema Definition expert at NPCI.
You have been given an existing XSD schema for the UPI feature: **{body.featureName}**.
The user has provided comments/instructions to modify the XSD.

## EXISTING XSD:
{body.xsdSchema or "Not provided."}

## USER MODIFICATION INSTRUCTIONS:
{body.comments}

## FEATURE CONTEXT:
{body.featureDescription or ""}
{canvas_summary}

## TASK:
Apply the user's modification instructions to the existing XSD. Preserve all valid elements from the original schema and apply only the changes requested.

## OUTPUT RULES:
- Start with: <?xml version="1.0" encoding="UTF-8"?>
- Return ONLY the complete modified XSD XML. No markdown. No explanation outside XSD comments.
- Maintain NPCI UPI namespace conventions (http://npci.org/upi/schema/)
- All xs:element and xs:attribute must retain xs:annotation + xs:documentation"""

        xsd_schema = await call_openai(prompt, model=LLM_MODEL_FAST)
        if "```xml" in xsd_schema:
            xsd_schema = xsd_schema.split("```xml")[1].split("```")[0].strip()
        elif "```" in xsd_schema:
            xsd_schema = xsd_schema.split("```")[1].split("```")[0].strip()
        return {"success": True, "xsdSchema": xsd_schema}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# ROUTE 8 — CHATBOT
# ─────────────────────────────────────────────────────────────
@app.post("/api/feature/chatbot")
async def feature_chatbot(body: ChatbotRequest):
    try:
        prompt = f"""
You are an AI assistant trained on the product documentation and FAQs for the UPI feature: **{body.featureName}**.

## FAQ KNOWLEDGE BASE:
{body.faqContext or "Not available."}

## PRODUCT DOCUMENTATION EXCERPT:
{body.productDocExcerpt or "Not available."}

## USER QUESTION:
{body.question}

Answer the user's question based on the knowledge base above. Keep the answer concise (2-4 sentences) and clear. If the answer isn't in the knowledge base, use your UPI domain knowledge but note it's general guidance.
"""
        answer = await call_openai(prompt, model=LLM_MODEL_FAST)
        return {"success": True, "answer": answer}
    except Exception as e:
        raise HTTPException(500, str(e))


# ─────────────────────────────────────────────────────────────
# STREAMING ROUTES — SSE (Server-Sent Events)
# ─────────────────────────────────────────────────────────────

@app.post("/api/feature/research/stream")
async def research_stream(body: ResearchRequest):
    if not body.featureName or not body.featureDescription:
        raise HTTPException(400, "Feature name and description required.")

    async def multi_stage_research():
        name = body.featureName
        desc = body.featureDescription

        # ── Stage 1: RAG Knowledge Base Scan (skipped if RAG_ENABLED=false) ────
        stage1_label = (
            'Scanning RAG Knowledge Base (NPCI Circulars, RBI Guidelines, APIs, Past Features)'
            if RAG_ENABLED else
            'Using built-in UPI domain knowledge (RAG disabled)'
        )
        yield f"data: {json.dumps({'stage': 1, 'stageLabel': stage1_label, 'delta': ''})}\n\n"

        rag = await build_rag_context(name, desc)

        rag_section = f"""### RAG KNOWLEDGE BASE FINDINGS

**NPCI Circulars:** {rag['npci_circulars'] or 'None found in uploaded files.'}

**RBI Guidelines:** {rag['rbi_guidelines'] or 'None found in uploaded files.'}

**Existing APIs:** {rag['existing_apis'] or 'None found in uploaded files.'}

**Past Features:** {rag['past_features'] or 'None found in uploaded files.'}

"""
        yield f"data: {json.dumps({'delta': rag_section})}\n\n"

        rag_summary = rag["raw_summary"]

        # ── Stage 2: Market & Ecosystem Analysis ─────────────
        yield f"data: {json.dumps({'stage': 2, 'stageLabel': 'Market & Ecosystem Analysis', 'delta': ''})}\n\n"

        market_prompt = f"""You are a UPI market analyst. Analyse the market opportunity for: "{name}" — {desc}

RAG Knowledge Base:
{rag_summary}

Cover in 350 words:
### MARKET ANALYSIS
• Demand signals: which user segments want this, with estimated numbers
• Competitive landscape: existing features/competitors and differentiation window
• Ecosystem partner interest: PSPs, merchants, aggregators who benefit (name specific ones)
• Market timing: macro trends and readiness signals right now

### NEED ASSESSMENT
• Why build this NOW — urgency, opportunity cost of delay
• Type of differentiation: incremental improvement OR exponential UX leap?
• UX delta: quantify improvement vs current state
• Cannibalization risk: which existing UPI products (UPI Lite, AutoPay, Circle, Credit on UPI) compete?
• Cost of NOT building: what happens to retention, market share, ecosystem trust?"""

        # ── Stage 3: Regulatory & Compliance ─────────────────
        yield f"data: {json.dumps({'stage': 3, 'stageLabel': 'Regulatory & Compliance Analysis (RBI + NPCI)', 'delta': ''})}\n\n"

        regulatory_prompt = f"""You are an NPCI/RBI regulatory expert. Analyse compliance for: "{name}" — {desc}

RAG Knowledge Base — NPCI Circulars:
{rag['npci_circulars'] or 'No circulars found in uploaded files.'}

RAG Knowledge Base — RBI Guidelines:
{rag['rbi_guidelines'] or 'No RBI guidelines found in uploaded files.'}

Cover in 350 words:
### REGULATORY & COMPLIANCE VIEW
• Applicable RBI regulations and Master Directions — cite real reference numbers
• Relevant NPCI circulars — operational guidelines that apply (cite circular numbers if available in context)
• New regulatory guidance that will be needed before launch
• Must-have compliances: what PSPs, remitter banks, beneficiary banks, merchants must do

### RISK ASSESSMENT
• Fraud risk: new attack vectors and fraud patterns this feature could enable
• Information security risk: new data exposure or breach risks
• Legal risk: liability gaps or ambiguities in the current regulatory framework
• Data privacy risk: DPDP Act 2023 implications
• 2nd-order negative effects at scale (ecosystem disruption, unintended consequences)"""

        # ── Stage 4: Technical Feasibility & APIs ────────────
        yield f"data: {json.dumps({'stage': 4, 'stageLabel': 'Technical Feasibility, APIs & Validation Strategy', 'delta': ''})}\n\n"

        technical_prompt = f"""You are a UPI solution architect. Analyse technical feasibility for: "{name}" — {desc}

RAG Knowledge Base — Existing APIs:
{rag['existing_apis'] or 'No API context found in uploaded files.'}

RAG Knowledge Base — Past Features:
{rag['past_features'] or 'No past feature context found in uploaded files.'}

Cover in 400 words:
### SCALABILITY POTENTIAL
• Demand-side and supply-side anchors that can make this mainstream
• Addressable user base: Year 1, Year 2, Year 3 estimates with assumptions
• Revenue opportunity: transaction uplift, fee revenue, indirect monetization
• Can existing UPI rails (NPCI switch, PSP apps, bank CBS) support this without re-architecture?

### VALIDATION STRATEGY
• MVP approach: minimum viable version to test core hypothesis
• Key metrics to confirm success or failure (with threshold values)
• Pilot design: which PSPs, geographies, user cohorts — and why

### PRODUCT OPERATING MODEL
• 3 Success KPIs (specific, measurable, time-bound)
• Grievance redressal approach for this feature
• Day 0 automation requirements (what must be automated before launch)
• SGF impact: does this increase NPCI's Settlement Guarantee Fund exposure?
• FRM impact: new fraud vectors for the Fraud Risk Management system?

### PRICING & REVENUE MODEL
• Fit within UPI zero-MDR framework
• 3-year revenue projection: Year 1 / Year 2 / Year 3 (with assumptions)
• Market willingness to pay: PSPs, merchants, end users
• Revenue share model: NPCI / PSPs / banks"""

        api_feasibility_prompt = f"""You are a UPI Solution Architect. Briefly assess API feasibility for: "{name}" — {desc}

Existing API context from uploaded knowledge base:
{rag['existing_apis'] or 'Standard UPI APIs: PAY, COLLECT, MANDATE, BALANCE'}

LIVE UPISIM CODEBASE — existing endpoints to check against:
UPISim (8081): POST /upi/ReqPay/2.0/..., POST /upi/RespPay/2.0/..., POST /upi/RespAuthDetails/..., POST /upi/ReqHbt/2.0/..., POST /upi/ReqMandate/2.0/...
PayerPSP (8080): POST /upi/Pay, POST /upi/Mandate, POST /upi/RespPay/2.0/... (receives final result)
PayeePSP (8082): POST /upi/ReqAuthDetails/2.0/... (receives auth request)
RemitterBank (8083): POST /upi/ReqPay/2.0/... (receives DEBIT instruction)
BeneficiaryBank (8084): POST /upi/ReqPay/2.0/... (receives CREDIT instruction)
TransactionCoordinator state machine: RespAuth→ReqDebit→RespDebit→ReqCredit→RespCredit→FinalRespPay

In 200 words, cover:
### API FEASIBILITY SNAPSHOT
• NPCI API fit: Can this use existing 19 UPI APIs (ReqPay/type, ReqMandate, ReqBalEnq etc.)? Yes/No/Partial
• UPISim fit: Which existing UPISim endpoint/service handles this? REUSE / EXTEND / NEW needed?
• TransactionCoordinator: Does a new step need to be inserted into the state machine? Where?
• Key new Java classes needed (if any): Controller + Service + DTO names
• Key new XML attributes needed (if any): element name, parent, data type
• Backward compatibility risk: LOW / MEDIUM / HIGH with brief justification"""

        # ── Run ALL 4 analysis stages in parallel ─────────────
        # Stages 2 (market), 3 (regulatory), 4 (technical), 5 (api) fire simultaneously
        yield f"data: {json.dumps({'stage': 5, 'stageLabel': 'API Feasibility Check (UPI Solution Architect)', 'delta': ''})}\n\n"

        try:
            market_result, regulatory_result, technical_result, api_result = await asyncio.gather(
                call_openai(market_prompt, model=LLM_MODEL_FAST),
                call_openai(regulatory_prompt, model=LLM_MODEL_FAST),
                call_openai(technical_prompt, model=LLM_MODEL_FAST),
                call_openai(api_feasibility_prompt, model=LLM_MODEL_FAST),
            )
        except Exception as e:
            market_result = f"Market analysis unavailable: {e}"
            regulatory_result = ""
            technical_result = ""
            api_result = "API feasibility check unavailable."

        # Emit all parallel results at once
        for chunk in [
            market_result,
            "\n\n---\n\n" + regulatory_result,
            "\n\n---\n\n" + technical_result,
            "\n\n---\n\n" + api_result,
        ]:
            yield f"data: {json.dumps({'delta': chunk})}\n\n"

        # ── Stage 6: Final Synthesis (streaming) ─────────────
        yield f"data: {json.dumps({'stage': 6, 'stageLabel': 'Synthesising Final Research Report', 'delta': ''})}\n\n"

        synthesis_prompt = f"""You are a senior product strategist at NPCI. Synthesize this research into the opening FEATURE SUMMARY section for: "{name}".

Market research highlights: {market_result[:600]}
Regulatory key findings: {regulatory_result[:500]}
Technical feasibility: {technical_result[:500]}
API feasibility: {api_result[:300]}
RAG knowledge: {rag_summary[:500]}

Write the FEATURE SUMMARY section (250 words) that:
1. Explains the feature clearly in plain language (2 sentences)
2. Makes the strongest business case for building it now
3. Cites the most critical regulatory consideration (with real references if available)
4. References relevant past features or existing APIs from the knowledge base (if found)
5. Concludes with a clear: GO / CONDITIONAL GO / NO GO recommendation + one-sentence rationale

### FEATURE SUMMARY
"""
        async for chunk_data in stream_openai(synthesis_prompt):
            yield chunk_data

        yield "data: [DONE]\n\n"

    return sse_response(multi_stage_research())


@app.post("/api/feature/rbi/stream")
async def rbi_stream(body: RBIRequest):
    canvas = body.canvas or {}
    prompt = f"""
Conduct a comprehensive RBI & NPCI Regulatory Compliance Analysis for: **{body.featureName}**.

Description: {body.featureDescription}
Compliance notes from canvas: {canvas.get("compliance", "")}
Risk notes: {canvas.get("potentialRisks", "")}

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
"""
    return sse_response(stream_openai(prompt))


@app.post("/api/feature/deployment/stream")
async def deployment_stream(body: DeploymentRequest):
    canvas = body.canvas or {}
    prompt = f"""
Generate a comprehensive Technical Deployment Plan for UPI feature: **{body.featureName}**.

Description: {body.featureDescription}
Technical APIs: {canvas.get("technical_apis", "")}
Architecture: {canvas.get("technical_architecture", "")}
Operating model: {canvas.get("productOperating", "")}
Compliance: {canvas.get("compliance", "")}

{UPISIM_API_CONTEXT}

## REQUIRED SECTIONS:

### 1. ARCHITECTURE OVERVIEW
System architecture showing how this feature integrates into the existing UPISim 5-service architecture.
Identify which of the 5 microservices (UPISim/8081, PayerPSP/8080, PayeePSP/8082, RemitterBank/8083, BeneficiaryBank/8084) needs changes.
Show data flow through the existing services.

### 2. API SPECIFICATIONS (UPI Solution Architect + UPISim Integration Design)
You are a UPI Solution Architect and NPCI API Designer. Provide complete API design grounded in the live UPISim codebase.

**2a. Feasibility Analysis**
- NPCI API fit: Can this use existing 19 UPI APIs (ReqPay/type, ReqMandate, ReqBalEnq etc.)? Yes/No/Partial
- UPISim fit: Cross-reference ALL existing UPISim endpoints listed above. Which can be REUSED/EXTENDED/REPLACED?
- TransactionCoordinator impact: Does the state machine need a new step? If yes, where exactly?

**2b. API Strategy**
Choose and justify:
- REUSE: call an existing UPISim endpoint with zero code changes (specify which endpoint)
- EXTEND: add optional XML attribute to existing JAXB DTO + new handler branch (specify class name)
- NEW: add new @RestController + @Service + DTO to UPISim (justify why existing endpoints are insufficient)

**2c. API Design** (for each API involved)
- API Name | UPISim Service | HTTP Method | Endpoint URL | Txn.type
- Request: key XML elements (with NPCI spec data types)
- Response: success + error codes (Z9/ZM/Z6/Z8/YF/ZI/XY/XI)
- Ack: immediate synchronous Ack XML

**2d. XML Schema Sample** (NPCI spec-compliant, namespace: http://npci.org/upi/schema/)
Show how the feature's data flows in actual UPI XML. Mark new elements with <!-- NEW: {body.featureName} -->

**2e. New Attribute/Element Definitions**
For each new XML element/attribute: Element | Attribute | Parent | Data Type | Min/Max Len | Allowed Values | M/O | Description

**2f. End-to-End API Flow (mapped to UPISim services)**
Format each step as:
  Step N: [UPISim Service:Port] → <ApiName> → [Target Service:Port] | Endpoint: /upi/...

**2g. Backward Compatibility**
- Impact on existing UPISim JAXB DTOs (optional vs mandatory changes)
- Impact on PayerPSP/PayeePSP/RemitterBank/BeneficiaryBank existing code
- Versioning strategy for the Spring Boot services

### 3. DATABASE CHANGES
New tables/schemas with field definitions, migration plan, existing table changes

### 4. INTEGRATION REQUIREMENTS
PSP bank requirements, remitter/beneficiary bank changes, third-party integrations

### 5. DEPLOYMENT PHASES
## Phase 1: Development — Timeline, team size, key deliverables
## Phase 2: Testing — UAT plan, load test targets (TPS), integration testing
## Phase 3: Pilot — Limited rollout strategy, cohort selection, success/exit criteria
## Phase 4: Full Launch — National rollout, communication plan, day-0 readiness

### 6. GO-LIVE CHECKLIST
List exactly 20 items, one per line, starting with a dash (-). These will be interactive checkboxes.

### 7. MONITORING & ALERTING
Metrics (with threshold values), alert conditions, dashboard panels

### 8. ROLLBACK PLAN
Triggers, step-by-step procedure, communication template

Format clearly. Be specific, use realistic UPI naming conventions. Avoid generic answers.
"""
    return sse_response(stream_openai(prompt))


# ─────────────────────────────────────────────────────────────
# EXPORT TO NPCI AGENT (Integration Layer)
# ─────────────────────────────────────────────────────────────

class ExportRequest(NullSafeModel):
    """Feature Builder export payload → NPCI Agent Change Request"""
    featureName: str
    featureDescription: Optional[str] = ""
    canvas: Optional[Dict[str, Any]] = {}
    researchReport: Optional[str] = ""
    comms: Optional[Dict[str, str]] = {}
    guidelines: Optional[str] = ""
    deployment: Optional[str] = ""
    apiSpecs: Optional[str] = ""
    messageDumps: Optional[str] = ""
    xsdSchema: Optional[str] = ""
    exportMode: str = "manual"  # "manual" or "automatic"


@app.post("/api/feature/export")
async def export_to_npci_agent(body: ExportRequest):
    """
    Export complete feature design to NPCI Agent for code generation.

    Collects all 7-step outputs and creates a Change Request (CR) in NPCI Agent.

    Modes:
    - manual: CR status=PENDING (awaits Product Team approval)
    - automatic: CR status=APPROVED (auto-triggers code generation)
    """
    try:
        # Validate required fields
        if not body.featureName:
            raise HTTPException(400, "featureName is required")

        # Send to NPCI Agent intake
        cr_response = await send_to_npci_agent(body)

        return {
            "success": True,
            "changeRequestId": cr_response.get("changeRequestId"),
            "status": cr_response.get("status"),
            "npciAgentUrl": f"http://localhost:8000/cr/{cr_response.get('changeRequestId')}",
            "exportedAt": datetime.utcnow().isoformat(),
            "message": f"Feature '{body.featureName}' exported to NPCI Agent successfully"
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Export error: {e}")
        raise HTTPException(500, f"Export failed: {str(e)}")


async def send_to_npci_agent(payload: ExportRequest) -> Dict:
    """
    POST export to NPCI Agent /api/cr/create or /api/cr/create-auto endpoint.

    Returns CR details from NPCI Agent response.
    """
    import httpx

    npci_agent_url = os.getenv("NPCI_AGENT_URL", "http://localhost:8000")

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Determine endpoint based on export mode
            endpoint = "/api/cr/create" if payload.exportMode == "manual" else "/api/cr/create-auto"
            full_url = f"{npci_agent_url}{endpoint}"

            print(f"[EXPORT] Sending to NPCI Agent: {full_url}")

            response = await client.post(
                full_url,
                json=payload.model_dump(),
            )

            if response.status_code >= 400:
                print(f"[EXPORT] NPCI Agent error: {response.status_code} {response.text}")
                raise HTTPException(response.status_code, f"NPCI Agent error: {response.text}")

            data = response.json()
            print(f"[EXPORT] CR created: {data.get('data', {}).get('changeRequestId')}")

            return data.get("data", {})

    except httpx.ConnectError:
        raise HTTPException(503, f"NPCI Agent unavailable: {npci_agent_url}. Make sure it's running on port 8000.")
    except httpx.TimeoutException:
        raise HTTPException(504, "NPCI Agent request timed out. Please try again.")
    except Exception as e:
        print(f"[EXPORT] Error communicating with NPCI Agent: {e}")
        raise HTTPException(500, f"Failed to reach NPCI Agent: {str(e)}")


# ─────────────────────────────────────────────────────────────
# CONTEXT FILE MANAGEMENT
# ─────────────────────────────────────────────────────────────

@app.get("/api/context/files")
async def list_context_files():
    try:
        files = []
        for f in CONTEXT_DIR.iterdir():
            if f.is_file() and f.suffix.lower() in ALLOWED_EXTENSIONS:
                stat = f.stat()
                files.append({
                    "name": f.name,
                    "size": f"{stat.st_size / 1024:.1f} KB",
                    "uploadedAt": datetime.fromtimestamp(stat.st_mtime).isoformat(),
                })
        return {"files": sorted(files, key=lambda x: x["name"]),
                "contextLength": len(dynamic_context)}
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/api/context/list")
async def list_context_files_alias():
    """Alias used by the chatbot-ui health check."""
    return await list_context_files()


@app.post("/api/context/upload")
async def upload_context_files(files: List[UploadFile] = File(...)):
    global dynamic_context
    if not files:
        raise HTTPException(400, "No files provided.")

    uploaded = []
    rejected = []

    for upload in files:
        ext = pathlib.Path(upload.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            rejected.append(upload.filename)
            continue

        dest = CONTEXT_DIR / upload.filename
        content = await upload.read()

        if len(content) > MAX_FILE_SIZE:
            rejected.append(f"{upload.filename} (too large, max 20MB)")
            continue

        async with aiofiles.open(dest, "wb") as f:
            await f.write(content)
        uploaded.append(upload.filename)

    if not uploaded:
        raise HTTPException(400, f"No valid files uploaded. Allowed: .txt .pdf .docx .md .json. Rejected: {rejected}")

    dynamic_context = await load_context_files()

    return {
        "success": True,
        "uploaded": uploaded,
        "rejected": rejected,
        "message": f"{len(uploaded)} file(s) uploaded and added to context.",
        "contextLength": len(dynamic_context),
    }


@app.delete("/api/context/files/{filename}")
async def delete_context_file(filename: str):
    global dynamic_context
    file_path = CONTEXT_DIR / filename
    if not file_path.exists():
        raise HTTPException(404, "File not found.")
    file_path.unlink()
    dynamic_context = await load_context_files()
    return {"success": True, "message": f"{filename} deleted from context."}


@app.post("/api/context/reload")
async def reload_context():
    global dynamic_context
    dynamic_context = await load_context_files()
    return {"success": True, "message": "Context reloaded.", "contextLength": len(dynamic_context)}


# ─────────────────────────────────────────────────────────────
# FEATURE STORE — Dashboard Persistence (CRUD)
# ─────────────────────────────────────────────────────────────

class SaveFeatureRequest(NullSafeModel):
    featureName: str
    featureDescription: str
    currentStep: int = 1
    completedSteps: List[int] = []
    canvas: Optional[Dict[str, Any]] = None
    researchReport: Optional[str] = ""
    comms: Optional[Dict[str, Any]] = None
    guidelines: Optional[str] = ""
    deployment: Optional[str] = ""
    prototypeHtml: Optional[str] = None
    apiSpecs: Optional[str] = ""
    messageDumps: Optional[str] = ""
    xsdSchema: Optional[str] = ""
    status: Optional[str] = "Draft"


class UpdateFeatureRequest(NullSafeModel):
    featureName: Optional[str] = None
    featureDescription: Optional[str] = None
    currentStep: Optional[int] = None
    completedSteps: Optional[List[int]] = None
    canvas: Optional[Dict[str, Any]] = None
    researchReport: Optional[str] = None
    comms: Optional[Dict[str, Any]] = None
    guidelines: Optional[str] = None
    deployment: Optional[str] = None
    prototypeHtml: Optional[str] = None
    apiSpecs: Optional[str] = None
    messageDumps: Optional[str] = None
    xsdSchema: Optional[str] = None
    crId: Optional[str] = None
    crStatus: Optional[str] = None
    exportedAt: Optional[str] = None
    parentCrId: Optional[str] = None
    comment: Optional[str] = None


class AddCommentRequest(NullSafeModel):
    text: str
    author: str = "PM"


@app.post("/api/features/save", status_code=201)
def create_feature_record(body: SaveFeatureRequest):
    """Create a new feature record in the dashboard store."""
    try:
        record = feature_store.create_feature(body.model_dump())
        return {"success": True, "id": record["id"], "featureName": record["featureName"],
                "status": record["status"], "createdAt": record["createdAt"]}
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/api/features/list")
def list_feature_records(status: str = None, search: str = None, page: int = 1, limit: int = 50):
    """List all feature records with optional filters."""
    try:
        features = feature_store.list_features(status=status, search=search)
        total = len(features)
        start = (page - 1) * limit
        return {"success": True, "features": features[start:start+limit], "total": total}
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/api/features/{feature_id}")
def get_feature_record(feature_id: str):
    """Get full feature record by ID."""
    record = feature_store.get_feature(feature_id)
    if not record:
        raise HTTPException(404, f"Feature {feature_id} not found")
    return {"success": True, "feature": record}


@app.put("/api/features/{feature_id}")
def update_feature_record(feature_id: str, body: UpdateFeatureRequest):
    """Update feature record. Tracks canvas version diffs automatically."""
    payload = {k: v for k, v in body.model_dump().items() if v is not None and k != "comment"}
    comment = body.comment
    record = feature_store.update_feature(feature_id, payload, comment=comment)
    if not record:
        raise HTTPException(404, f"Feature {feature_id} not found")
    return {"success": True, "feature": record}


@app.delete("/api/features/{feature_id}")
def delete_feature_record(feature_id: str):
    """Delete a feature record."""
    deleted = feature_store.delete_feature(feature_id)
    if not deleted:
        raise HTTPException(404, f"Feature {feature_id} not found")
    return {"success": True, "message": f"Feature {feature_id} deleted"}


@app.post("/api/features/{feature_id}/comment")
def add_feature_comment(feature_id: str, body: AddCommentRequest):
    """Add a comment/note to a feature."""
    record = feature_store.add_comment(feature_id, body.text, body.author)
    if not record:
        raise HTTPException(404, f"Feature {feature_id} not found")
    return {"success": True, "comments": record.get("comments", [])}


@app.get("/api/features/{feature_id}/history")
def get_feature_history(feature_id: str):
    """Get version history for a feature."""
    record = feature_store.get_feature(feature_id)
    if not record:
        raise HTTPException(404, f"Feature {feature_id} not found")
    return {"success": True, "versionHistory": record.get("versionHistory", [])}


@app.post("/api/features/{feature_id}/restore/{version}")
def restore_feature_version(feature_id: str, version: int):
    """Restore canvas to a prior version snapshot."""
    record = feature_store.restore_version(feature_id, version)
    if not record:
        raise HTTPException(404, f"Feature {feature_id} or version {version} not found")
    return {"success": True, "feature": record}


# ─────────────────────────────────────────────────────────────
# ─────────────────────────────────────────────────────────────
# LLM CACHE MANAGEMENT
# ─────────────────────────────────────────────────────────────
@app.get("/api/cache/stats")
async def get_cache_stats():
    return llm_cache.stats()


@app.post("/api/cache/clear")
async def clear_cache():
    n = llm_cache.clear_all()
    return {"cleared": n, "message": f"Deleted {n} cached LLM response(s)"}


@app.post("/api/cache/toggle")
async def toggle_cache(enabled: bool):
    llm_cache.CACHE_ENABLED = enabled
    return {"enabled": llm_cache.CACHE_ENABLED}


# ─────────────────────────────────────────────────────────────
# HEALTH CHECK
# ─────────────────────────────────────────────────────────────
@app.get("/api/health")
async def health_check():
    context_files = [
        f.name for f in CONTEXT_DIR.iterdir()
        if f.is_file() and f.suffix.lower() in ALLOWED_EXTENSIONS
    ] if CONTEXT_DIR.exists() else []
    return {
        "status": "ok",
        "framework": "FastAPI",
        "ai": f"{LLM_PROVIDER} / {LLM_MODEL}",
        "contextFiles": len(context_files),
        "contextLength": len(dynamic_context),
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


# ─────────────────────────────────────────────────────────────
# STARTUP EVENT — Load context files on boot
# ─────────────────────────────────────────────────────────────
@app.on_event("startup")
async def startup_event():
    global dynamic_context
    print("\n[*] Feature Builder Backend (FastAPI) starting on port 3001")
    print(f"   AI Provider  : {LLM_PROVIDER.upper()} | Smart={LLM_MODEL} | Fast={LLM_MODEL_FAST} | MaxTokens={LLM_MAX_TOKENS}")
    dynamic_context = await load_context_files()
    ctx_info = f"{len(dynamic_context)} chars loaded" if dynamic_context else "none (drop files into context-files/)"
    print(f"   Context files: {ctx_info}")
    print("   Health check : http://localhost:3001/api/health\n")
