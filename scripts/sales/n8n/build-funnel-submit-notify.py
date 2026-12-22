# Baut scripts/sales/n8n/funnel-submit-notify.json.
# Reserve-Benachrichtigung bei neuen Funnel-Anfragen: /api/apply ruft den
# Webhook nur, wenn der eigene SMTP-Versand scheitert, und schickt die
# fertige Mail (to, subject, text) mit. Der Webhook verlangt das App-Secret
# (X-Webhook-Secret) — ohne wäre er eine offene Mail-Schleuder.
# Aufruf aus dem Repo-Root: python scripts/sales/n8n/build-funnel-submit-notify.py
import json, os

D = os.path.dirname(os.path.abspath(__file__))
AP = {"httpHeaderAuth": {"id": "neuronicAppHook1", "name": "App Webhook Secret"}}
SMTP = {"smtp": {"id": "neuronicSmtp001", "name": "Neuronic SMTP (office@)"}}
FROM = "Neuronic Funnels <office@neuronic-automation.ai>"
FALLBACK_TO = "office@neuronic-automation.ai"

nodes, conn = [], {}


def node(name, typ, ver, params, pos, cred=None, **extra):
    n = {"id": f"fsn-{len(nodes)}", "name": name, "type": typ, "typeVersion": ver,
         "position": pos, "parameters": params, **extra}
    if cred:
        n["credentials"] = cred
    nodes.append(n)


def link(a, b, out=0):
    m = conn.setdefault(a, {"main": []})["main"]
    while len(m) <= out:
        m.append([])
    m[out].append({"node": b, "type": "main", "index": 0})


def respond(body, code):
    return {"respondWith": "json", "responseBody": body, "options": {"responseCode": code}}


node("Webhook", "n8n-nodes-base.webhook", 2,
     {"httpMethod": "POST", "path": "funnel-submit-notify", "authentication": "headerAuth",
      "responseMode": "responseNode", "options": {}},
     [0, 300], {"httpHeaderAuth": AP["httpHeaderAuth"]}, webhookId="funnel-submit-notify")
node("Mail aufbereiten", "n8n-nodes-base.code", 2, {"jsCode": r"""
const b = $input.first().json.body || {};
const one = v => String(v ?? '').replace(/[\r\n]+/g, ' ').trim();
const to = one(b.to);
const valid = /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(to);
// Ältere App-Versionen schicken nur die Eckdaten — daraus eine Mail bauen.
const text = b.text ? String(b.text).slice(0, 5000) : [
  'Name: ' + one(b.person_name),
  'Telefon: ' + (one(b.phone) || '–'),
  'Funnel: ' + one(b.funnel_name),
  'Seite: ' + one(b.side),
].join('\n');
return [{ json: {
  to: valid ? to : '""" + FALLBACK_TO + r"""',
  subject: (one(b.subject) || ('Neue Anfrage: ' + one(b.funnel_name))).slice(0, 200),
  text: text + '\n\n— Reserve-Versand über n8n (App-SMTP war nicht erreichbar)',
} }];
"""}, [220, 300])
node("Mail senden", "n8n-nodes-base.emailSend", 2.1,
     {"fromEmail": FROM, "toEmail": "={{ $json.to }}", "subject": "={{ $json.subject }}",
      "emailFormat": "text", "text": "={{ $json.text }}", "options": {"appendAttribution": False}},
     [440, 300], SMTP, onError="continueErrorOutput")
# Erfolg nur, wenn der Mailserver Empfänger bestätigt hat. Bei Verbindungsfehlern
# (z.B. Hetzner sperrt Port 465) gab der Node sonst {"error": ""} als Erfolg aus.
node("Angenommen?", "n8n-nodes-base.if", 2, {"conditions": {
    "options": {"version": 2, "caseSensitive": True, "typeValidation": "loose"},
    "conditions": [{"leftValue": "={{ Array.isArray($json.accepted) && $json.accepted.length > 0 && !$json.error }}",
                    "rightValue": True, "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
    "combinator": "and"}, "options": {}}, [660, 200])
node("Antwort 200", "n8n-nodes-base.respondToWebhook", 1.1, respond('={{ JSON.stringify({ ok: true }) }}', 200), [880, 120])
node("Antwort 502", "n8n-nodes-base.respondToWebhook", 1.1,
     respond("={{ JSON.stringify({ ok: false, error: 'SMTP-Versand fehlgeschlagen' }) }}", 502), [880, 400])
link("Webhook", "Mail aufbereiten")
link("Mail aufbereiten", "Mail senden")
link("Mail senden", "Angenommen?", 0)
link("Angenommen?", "Antwort 200", 0)
link("Angenommen?", "Antwort 502", 1)
link("Mail senden", "Antwort 502", 1)

wf = {"id": "funnelSubmitNtf1", "name": "Funnel Submit — Email Notification", "nodes": nodes,
      "connections": conn, "settings": {"executionOrder": "v1"}, "active": False}
with open(os.path.join(D, "funnel-submit-notify.json"), "w", encoding="utf8") as f:
    json.dump(wf, f, ensure_ascii=False, indent=2)
    f.write("\n")
print("ok")
