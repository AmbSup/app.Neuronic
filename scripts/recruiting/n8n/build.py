# Baut die drei Recruiting-Workflows für n8n (Anruf direkt über die Vapi-API,
# wie bei Sales). Aufruf aus dem Repo-Root:  python scripts/recruiting/n8n/build.py
# Ergebnis: scripts/recruiting/n8n/*.json  → Import per `n8n import:workflow`.
import json, os

D = os.path.dirname(os.path.abspath(__file__))
SUPA = "https://frsobblncygkmdtrarhq.supabase.co/rest/v1"
SB = {"supabaseApi": {"id": "neuronicSupabase", "name": "Supabase account"}}
VA = {"httpHeaderAuth": {"id": "neuronicVapiKey1", "name": "Vapi API"}}
AP = {"httpHeaderAuth": {"id": "neuronicAppHook1", "name": "App Webhook Secret"}}

RECRUITER_ASSISTANT = "d93bec52-7a3b-4504-bdaa-f59810b51e84"  # Vapi "Ki Recruiter"
TWILIO_NUMBER_ID = "dd0e4a5f-41ca-4786-ba53-9706314cf195"     # Vapi-Import der Twilio-Nummer


class WF:
    def __init__(self, wid, name):
        self.d = {"id": wid, "name": name, "nodes": [], "connections": {},
                  "settings": {"executionOrder": "v1"}, "active": False}
        self.x = 0

    def node(self, name, typ, ver, params, pos, cred=None, **extra):
        n = {"id": f"{self.d['id']}-{len(self.d['nodes'])}", "name": name, "type": typ,
             "typeVersion": ver, "position": pos, "parameters": params, **extra}
        if cred:
            n["credentials"] = cred
        self.d["nodes"].append(n)
        return name

    def link(self, a, b, out=0):
        m = self.d["connections"].setdefault(a, {"main": []})["main"]
        while len(m) <= out:
            m.append([])
        m[out].append({"node": b, "type": "main", "index": 0})

    def save(self, fname):
        with open(os.path.join(D, fname), "w", encoding="utf8") as f:
            json.dump(self.d, f, ensure_ascii=False, indent=2)


def http(url, method="GET", cred=None, generic=True, body=None, timeout=15000, never=True, full=False):
    p = {"method": method, "url": url, "options": {"timeout": timeout}}
    if never or full:
        p["options"]["response"] = {"response": {"neverError": never, "fullResponse": full}}
    if cred is SB:
        p["authentication"] = "predefinedCredentialType"
        p["nodeCredentialType"] = "supabaseApi"
    elif cred:
        p["authentication"] = "genericCredentialType"
        p["genericAuthType"] = "httpHeaderAuth"
    if body is not None:
        p.update(sendBody=True, specifyBody="json", jsonBody=body,
                 sendHeaders=True, headerParameters={"parameters": [{"name": "Content-Type", "value": "application/json"}]})
    return p


def iff(expr, value=True):
    return {"conditions": {"options": {"version": 2, "caseSensitive": True, "typeValidation": "loose"},
                           "conditions": [{"leftValue": expr, "rightValue": value,
                                           "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
                           "combinator": "and"}, "options": {}}


def respond(body, code=200):
    return {"respondWith": "json", "responseBody": body, "options": {"responseCode": code}}


# ---------------------------------------------------------------------------
# 1) Recruiting — Start Calls   (POST /webhook/start-booking-call-v2)
#    Aufgerufen von src/services/cv-analysis.ts und /api/trigger-call.
#    Antwortet 200 erst, wenn Vapi den Anruf angenommen hat, sonst 502 —
#    die App setzt pipeline_stage=call_scheduled nur bei 200.
# ---------------------------------------------------------------------------
w = WF("recStartCalls01", "Recruiting — Start Calls")
w.node("Start Call Webhook", "n8n-nodes-base.webhook", 2,
       {"httpMethod": "POST", "path": "start-booking-call-v2", "responseMode": "responseNode", "options": {}},
       [0, 300], webhookId="start-booking-call-v2")
w.node("Payload bauen", "n8n-nodes-base.code", 2, {"jsCode": r"""
const b = $input.first().json.body || {};
let phone = String(b.candidate_phone_number || '').replace(/[\s\-\/()]/g, '');
if (phone.startsWith('00')) phone = '+' + phone.slice(2);
else if (phone.startsWith('0')) phone = '+43' + phone.slice(1);
else if (phone && !phone.startsWith('+')) phone = '+' + phone;
const valid = /^\+[1-9]\d{6,14}$/.test(phone);
const name = [b.candidate_first_name, b.candidate_last_name].filter(x => x && x !== '-').join(' ');
return [{ json: {
  valid,
  error: !b.application_id ? 'application_id fehlt' : (!valid ? 'Telefonnummer ungültig' : null),
  application_id: b.application_id || null,
  vapi_payload: {
    assistantId: '""" + RECRUITER_ASSISTANT + r"""',
    phoneNumberId: '""" + TWILIO_NUMBER_ID + r"""',
    customer: { number: phone, ...(name ? { name: name.slice(0, 40) } : {}) },
    assistantOverrides: { variableValues: {
      application_id: b.application_id, job_id: b.job_id || null, candidate_id: b.candidate_id || null,
      candidate_first_name: b.candidate_first_name || '', job_title: b.job_title || '',
    } },
    metadata: { pipeline: 'recruiting', application_id: b.application_id },
  },
} }];
"""}, [220, 300])
w.node("Eingaben ok?", "n8n-nodes-base.if", 2, iff("={{ $json.valid && !!$json.application_id }}"), [440, 300])
w.node("Vapi — Create Call", "n8n-nodes-base.httpRequest", 4.2,
       http("https://api.vapi.ai/call", "POST", VA, body="={{ JSON.stringify($json.vapi_payload) }}", full=True),
       [660, 200], VA)
w.node("Angenommen?", "n8n-nodes-base.if", 2,
       iff("={{ $json.statusCode >= 200 && $json.statusCode < 300 && !!($json.body && $json.body.id) }}"), [880, 200])
w.node("Antwort 200", "n8n-nodes-base.respondToWebhook", 1.1,
       respond("={{ JSON.stringify({ ok: true, vapi_call_id: $json.body.id }) }}"), [1100, 100])
w.node("Antwort 502 (Vapi)", "n8n-nodes-base.respondToWebhook", 1.1,
       respond("={{ JSON.stringify({ ok: false, error: 'Vapi hat den Anruf abgelehnt (' + $json.statusCode + ')' }) }}", 502),
       [1100, 320])
w.node("Antwort 400", "n8n-nodes-base.respondToWebhook", 1.1,
       respond("={{ JSON.stringify({ ok: false, error: $json.error }) }}", 400), [660, 420])
# Startfehler nach der Annahme (z.B. Twilio-Konto gesperrt): nach 5 s und 15 s nachsehen.
CHECK = r"""
const c = $input.first().json || {};
const reason = String(c.endedReason || '');
const ended = c.status === 'ended';
const failed = ended && /error|fail|reject/i.test(reason);
const running = ended || c.status === 'in-progress' || Boolean(c.startedAt);
const msg = String(c.endedMessage || '').replace(/AC[0-9a-f]{32}/g, 'AC…').replace(/\+?\d{8,}/g, '<nummer>');
return [{ json: {
  verdict: failed ? 'failed' : (running ? 'ok' : 'pending'),
  note: ('KI-Anruf nicht gestartet – Vapi: ' + reason + (msg ? ' – ' + msg : '')).slice(0, 500),
} }];"""
GET_CALL = "={{ 'https://api.vapi.ai/call/' + $('Vapi — Create Call').first().json.body.id }}"
w.node("Warten 5 s", "n8n-nodes-base.wait", 1.1, {"resume": "timeInterval", "amount": 5, "unit": "seconds"},
       [1320, 100], webhookId="rec-wait-5")
w.node("Vapi-Status (5 s)", "n8n-nodes-base.httpRequest", 4.2, http(GET_CALL, cred=VA, timeout=10000), [1540, 100], VA)
w.node("Startfehler? (5 s)", "n8n-nodes-base.code", 2, {"jsCode": CHECK}, [1760, 100])
w.node("Ergebnis (5 s)", "n8n-nodes-base.switch", 3, {"rules": {"values": [
    {"conditions": {"options": {"version": 2, "caseSensitive": True, "typeValidation": "strict"},
                    "conditions": [{"leftValue": "={{ $json.verdict }}", "rightValue": v,
                                    "operator": {"type": "string", "operation": "equals"}}], "combinator": "and"},
     "renameOutput": True, "outputKey": v} for v in ["failed", "pending"]]}, "options": {}}, [1980, 100])
w.node("Warten 10 s", "n8n-nodes-base.wait", 1.1, {"resume": "timeInterval", "amount": 10, "unit": "seconds"},
       [2200, 260], webhookId="rec-wait-10")
w.node("Vapi-Status (15 s)", "n8n-nodes-base.httpRequest", 4.2, http(GET_CALL, cred=VA, timeout=10000), [2420, 260], VA)
w.node("Startfehler? (15 s)", "n8n-nodes-base.code", 2, {"jsCode": CHECK}, [2640, 260])
w.node("Gescheitert? (15 s)", "n8n-nodes-base.if", 2, iff("={{ $json.verdict === 'failed' }}"), [2860, 260])
# Bewerbung zurück auf cv_analyzed + Grund in den Notizen, damit der Operator es sieht.
w.node("Bewerbung → Startfehler", "n8n-nodes-base.httpRequest", 4.2, http(
    "={{ '" + SUPA + "/applications?id=eq.' + $('Payload bauen').first().json.application_id }}", "PATCH", SB,
    body="={{ JSON.stringify({ pipeline_stage: 'cv_analyzed', next_call_scheduled_at: null, operator_notes: $json.note }) }}"),
    [3080, 100], SB)
for a, b in [("Start Call Webhook", "Payload bauen"), ("Payload bauen", "Eingaben ok?"),
             ("Vapi — Create Call", "Angenommen?"), ("Antwort 200", "Warten 5 s"),
             ("Warten 5 s", "Vapi-Status (5 s)"), ("Vapi-Status (5 s)", "Startfehler? (5 s)"),
             ("Startfehler? (5 s)", "Ergebnis (5 s)"), ("Warten 10 s", "Vapi-Status (15 s)"),
             ("Vapi-Status (15 s)", "Startfehler? (15 s)"), ("Startfehler? (15 s)", "Gescheitert? (15 s)"),
             ("Gescheitert? (15 s)", "Bewerbung → Startfehler")]:
    w.link(a, b)
w.link("Eingaben ok?", "Vapi — Create Call", 0); w.link("Eingaben ok?", "Antwort 400", 1)
w.link("Angenommen?", "Antwort 200", 0); w.link("Angenommen?", "Antwort 502 (Vapi)", 1)
w.link("Ergebnis (5 s)", "Bewerbung → Startfehler", 0); w.link("Ergebnis (5 s)", "Warten 10 s", 1)
w.save("start-calls.json")

# ---------------------------------------------------------------------------
# 2) Recruiting — Vapi Data Tools   (POST /webhook/vapi-data-tools)
#    Get_job / Get_company / Get_CV_analysis des Assistenten "Ki Recruiter".
#    Die Bewerbung kommt aus variableValues (gesetzt beim Start), Fallback:
#    Tool-Argument, dann jüngste Bewerbung zur Anrufernummer.
#    Beantwortet ALLE toolCalls einer Anfrage (der Assistent ruft parallel).
# ---------------------------------------------------------------------------
w = WF("recDataTools01", "Recruiting — Vapi Data Tools")
w.node("Tools Webhook", "n8n-nodes-base.webhook", 2,
       {"httpMethod": "POST", "path": "vapi-data-tools", "responseMode": "responseNode", "options": {}},
       [0, 300], webhookId="vapi-data-tools")
SEL = ("id,funnel_responses,applicant:applicants(full_name,email,phone),"
       "job:jobs(id,title,description,location,employment_type,salary_range,requirements,main_tasks,"
       "must_qualifications,nice_to_have_qualifications,ko_criteria,hard_skills,soft_skills,benefits,"
       "application_process,interview_questions,ideal_candidate,"
       "company:companies(id,name,industry,company_size,website,description)),"
       "cv:cv_analyses(summary,strengths,gaps,match_score,structured_data,analyzed_at)")
w.node("Anfrage lesen", "n8n-nodes-base.code", 2, {"jsCode": r"""
const msg = ($input.first().json.body || {}).message || {};
const call = msg.call || {};
const vars = (call.assistantOverrides && call.assistantOverrides.variableValues) || {};
const meta = call.metadata || {};
const list = msg.toolCallList || msg.toolCalls || [];
const calls = list.map(t => {
  const f = t.function || {};
  let args = f.arguments || {};
  if (typeof args === 'string') { try { args = JSON.parse(args); } catch { args = {}; } }
  return { id: t.id, name: f.name, args };
});
const uuid = s => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s) ? s : null;
const appId = uuid(vars.application_id) || uuid(meta.application_id)
  || calls.map(c => uuid(c.args.application_id)).find(Boolean) || null;
const phone = (call.customer && call.customer.number) || '';
const sel = '""" + SEL + r"""';
const base = '""" + SUPA + r"""/applications?select=';
const url = appId
  ? base + encodeURIComponent(sel) + '&id=eq.' + appId + '&cv.order=analyzed_at.desc&cv.limit=1'
  : base + encodeURIComponent(sel.replace('applicant:applicants(', 'applicant:applicants!inner(')) +
    '&applicant.phone=eq.' + encodeURIComponent(phone || 'none') + '&order=applied_at.desc&limit=1&cv.order=analyzed_at.desc&cv.limit=1';
return [{ json: { calls, url } }];
"""}, [220, 300])
# alwaysOutputData: eine leere Trefferliste würde den Ablauf sonst ohne Antwort beenden.
w.node("Bewerbung laden", "n8n-nodes-base.httpRequest", 4.2, http("={{ $json.url }}", cred=SB, timeout=10000),
       [440, 300], SB, alwaysOutputData=True)
w.node("Antworten bauen", "n8n-nodes-base.code", 2, {"jsCode": r"""
const raw = $input.first().json;
const rows = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.body) ? raw.body : (raw && raw.id ? [raw] : []));
const app = rows[0] || null;
const one = v => Array.isArray(v) ? v[0] || null : v || null;
const applicant = app ? one(app.applicant) : null;
const job = app ? one(app.job) : null;
const company = job ? one(job.company) : null;
const cv = app ? one(app.cv) : null;
const [first, ...rest] = String((applicant && applicant.full_name) || '').trim().split(/\s+/);
const bewerber = applicant ? { first_name: first || '', last_name: rest.join(' '), email: applicant.email || '' } : null;
const strip = o => { if (!o) return o; const c = { ...o }; delete c.company; return c; };
const result = name => {
  if (!app) return { error: 'Keine Bewerbung zu diesem Anruf gefunden. Frag den Bewerber nach Name und Stelle.' };
  if (name === 'Get_job') return job ? { bewerber, job: strip(job), funnel_antworten: app.funnel_responses || null } : { error: 'Stelle nicht gefunden' };
  if (name === 'Get_company') return company ? { bewerber, company } : { error: 'Firma nicht gefunden' };
  if (name === 'Get_CV_analysis') return cv ? { bewerber, cv_analysis: cv } : { bewerber, error: 'Noch keine CV-Analyse vorhanden' };
  return { error: 'Unbekanntes Tool: ' + name };
};
const calls = $('Anfrage lesen').first().json.calls;
return [{ json: { results: calls.map(c => ({ toolCallId: c.id, result: JSON.stringify(result(c.name)) })) } }];
"""}, [660, 300])
w.node("Antwort", "n8n-nodes-base.respondToWebhook", 1.1, respond("={{ JSON.stringify($json) }}"), [880, 300])
for a, b in [("Tools Webhook", "Anfrage lesen"), ("Anfrage lesen", "Bewerbung laden"),
             ("Bewerbung laden", "Antworten bauen"), ("Antworten bauen", "Antwort")]:
    w.link(a, b)
w.save("vapi-data-tools.json")

# ---------------------------------------------------------------------------
# 3) Recruiting — Vapi Call Processing   (POST /webhook/vapi-end-of-call)
#    Server-URL des Assistenten "Ki Recruiter". end-of-call-report →
#    POST /api/call-analyse (legt voice_calls an, Claude-Auswertung).
# ---------------------------------------------------------------------------
w = WF("recCallProc001", "Recruiting — Vapi Call Processing")
w.node("Vapi Webhook", "n8n-nodes-base.webhook", 2,
       {"httpMethod": "POST", "path": "vapi-end-of-call", "responseMode": "onReceived", "options": {}},
       [0, 300], webhookId="vapi-end-of-call")
w.node("Ist end-of-call-report?", "n8n-nodes-base.if", 2,
       iff("={{ !!($json.body && $json.body.message && $json.body.message.type === 'end-of-call-report') }}"), [220, 300])
w.node("Anrufdaten lesen", "n8n-nodes-base.code", 2, {"jsCode": r"""
const msg = $input.first().json.body.message;
const call = msg.call || {};
const vars = (call.assistantOverrides && call.assistantOverrides.variableValues) || {};
const meta = call.metadata || {};
const artifact = msg.artifact || {};
const transcriptMessages = (artifact.messages || [])
  .filter(m => typeof m.message === 'string' && m.message.trim() !== '' && m.role !== 'system')
  .map(m => ({ role: m.role, text: m.message.trim() }));
const transcriptText = artifact.transcript || transcriptMessages.map(m => `${m.role}: ${m.text}`).join('\n');
return [{ json: {
  application_id: vars.application_id || meta.application_id || '',
  vapi_call_id: call.id || null,
  started_at: msg.startedAt || null,
  ended_at: msg.endedAt || null,
  recording_url: artifact.recordingUrl || msg.recordingUrl || null,
  transcript_messages: transcriptMessages,
  transcript_text: transcriptText,
  summary: (msg.analysis && msg.analysis.summary) || msg.summary || null,
} }];
"""}, [440, 200])
w.node("Hat application_id?", "n8n-nodes-base.if", 2, iff("={{ !!$json.application_id }}"), [660, 200])
w.node("POST /api/call-analyse", "n8n-nodes-base.httpRequest", 4.2,
       http("https://app.neuronic-automation.ai/api/call-analyse", "POST", AP,
            body="={{ JSON.stringify($json) }}", timeout=65000, never=False), [880, 100], AP)
w.node("Überspringen", "n8n-nodes-base.noOp", 1, {}, [880, 320])
for a, b in [("Vapi Webhook", "Ist end-of-call-report?"), ("Anrufdaten lesen", "Hat application_id?")]:
    w.link(a, b)
w.link("Ist end-of-call-report?", "Anrufdaten lesen", 0)
w.link("Hat application_id?", "POST /api/call-analyse", 0); w.link("Hat application_id?", "Überspringen", 1)
w.save("vapi-call-processing.json")
print("ok")
