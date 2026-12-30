"use client";

import { useEffect, useRef, useState } from "react";
import { KROMATIC_PRODUCTS, type KromaticProduct } from "./products";
import s from "./kromatic.module.css";

// Bedarfstest (Fake-Door): Die Buttons nehmen Interesse auf, keine Bestellung.
const STORAGE_KEY = "kromatic-interest";
const VISITOR_KEY = "kromatic-visitor";
const CATS = ["Alle", ...Array.from(new Set(KROMATIC_PRODUCTS.map((p) => p.cat)))];
const COLLAGE = ["jacke", "guertel-rot", "schal", "tasche-grau", "stiefel", "guertel-gruen"];
const img = (id: string) => `/kromatic/${id}.jpg`;

function readLiked(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function KromaticShop() {
  const [filter, setFilter] = useState("Alle");
  const [liked, setLiked] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState<KromaticProduct | null>(null);
  const [variant, setVariant] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"ask" | "sending" | "sent">("ask");
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const zoomRef = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState<KromaticProduct | null>(null);

  useEffect(() => {
    // Gespeicherte Merkliste erst nach dem Mount lesen (kein Hydration-Mismatch).
    setLiked(readLiked());
  }, []);

  function showZoom(p: KromaticProduct) {
    setZoomed(p);
    zoomRef.current?.showModal();
  }

  function open(p: KromaticProduct) {
    zoomRef.current?.close();
    setCurrent(p);
    setVariant(p.variants[0] ?? "");
    setState("ask");
    setError(null);
    dialogRef.current?.showModal();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!current) return;
    if (email.trim() && !consent) {
      setError("Bitte bestätige, dass wir dich per E-Mail informieren dürfen.");
      return;
    }
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/kromatic/interest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product_id: current.id, variant, email: email.trim() || undefined, consent, visitor_id: visitorId() }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Das hat leider nicht geklappt.");
      }
      const next = { ...liked, [current.id]: variant };
      setLiked(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      setState("sent");
      setEmail("");
      setConsent(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Das hat leider nicht geklappt.");
      setState("ask");
    }
  }

  const products = KROMATIC_PRODUCTS.filter((p) => filter === "Alle" || p.cat === filter);

  return (
    <div className={s.page}>
      <nav className={s.nav} aria-label="Hauptnavigation">
        <a className={s.logo} href="#top" aria-label="Kromatic Austria, Start">
          <span className={s.logoMain}>KROMATIC</span>
          <span className={s.logoSub}>Austria</span>
        </a>
        <ul className={s.links}>
          <li><a href="#produkte">Produkte</a></li>
          <li><a href="#so">So funktioniert&apos;s</a></li>
        </ul>
        <span className={s.count} aria-live="polite">
          Gemerkt <span className={s.countNum}>{Object.keys(liked).length}</span>
        </span>
      </nav>

      <header className={s.band} id="top">
        <div className={`${s.wrap} ${s.hero}`}>
          <div>
            <h1 className={s.h1}>Leder, Samt und Kunstfell für die kalte Jahreszeit</h1>
            <p className={s.lead}>Taschen, Gürtel, Stiefel und Accessoires mit Wolfsmotiv, Schuppenprägung und Kunstfellbesatz. Entworfen in Österreich.</p>
            <p className={s.note}>Die Kollektion ist in Vorbereitung. Mit „Interesse melden“ zeigst du uns, welche Stücke wir zuerst fertigen sollen.</p>
            <a className={s.btn} href="#produkte">Kollektion ansehen</a>
          </div>
          <div className={s.collage}>
            {COLLAGE.map((id) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} src={img(id)} alt="" />
            ))}
          </div>
        </div>
      </header>

      <main className={s.band} id="produkte">
        <div className={s.wrap}>
          <h2 className={s.h2}>Die Kollektion</h2>
          <p className={s.sub}>{KROMATIC_PRODUCTS.length} Stücke · Preise folgen mit dem Verkaufsstart</p>
          <div className={s.filters} role="group" aria-label="Nach Kategorie filtern">
            {CATS.map((c) => (
              <button key={c} type="button" className={s.chip} aria-pressed={c === filter} onClick={() => setFilter(c)}>{c}</button>
            ))}
          </div>
          <div className={s.grid}>
            {products.map((p) => (
              <article key={p.id} className={s.card}>
                <button type="button" className={s.zoomBtn} onClick={() => showZoom(p)} aria-label={`${p.name} vergrößern`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img(p.id)} alt={p.name} loading="lazy" />
                </button>
                <div className={s.cardBody}>
                  <span className={s.meta}>{p.cat}</span>
                  <h3 className={s.cardTitle}>
                    <button type="button" className={s.titleBtn} onClick={() => showZoom(p)}>{p.name}</button>
                  </h3>
                  <p className={s.cardText}>{p.text}</p>
                  <button type="button" className={`${s.btn} ${s.cardBtn} ${liked[p.id] ? s.done : ""}`} onClick={() => open(p)}>
                    {liked[p.id] ? "Interesse gemeldet ✓" : "Interesse melden"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </main>

      <section className={`${s.band} ${s.how}`} id="so">
        <div className={s.wrap}>
          <h2 className={s.h2}>So funktioniert&apos;s</h2>
          <div className={s.steps}>
            <div className={s.step}><b className={s.stepTitle}>Interesse melden</b><p>Wähle ein Stück und klicke auf „Interesse melden“. Es entstehen keine Kosten und keine Bestellung.</p></div>
            <div className={s.step}><b className={s.stepTitle}>Wir zählen mit</b><p>Die Stücke mit der größten Nachfrage gehen zuerst in die Fertigung.</p></div>
            <div className={s.step}><b className={s.stepTitle}>Du erfährst es zuerst</b><p>Wenn du freiwillig deine E-Mail-Adresse angibst, sagen wir dir Bescheid, sobald dein Stück erhältlich ist.</p></div>
          </div>
        </div>
      </section>

      <footer className={`${s.band} ${s.footer}`}>
        <div className={s.wrap}>
          <span>© Kromatic Austria</span>
          <span>Testseite zur Bedarfsprüfung · keine Bestellung, keine Zahlung</span>
        </div>
      </footer>

      <dialog
        ref={zoomRef}
        className={`${s.dialog} ${s.zoom}`}
        aria-labelledby="kromatic-zoom-title"
        onClose={() => setZoomed(null)}
        onClick={(e) => { if (e.target === e.currentTarget) zoomRef.current?.close(); }}
      >
        {zoomed && (
          <div className={s.zoomInner}>
            <button type="button" className={s.closeBtn} onClick={() => zoomRef.current?.close()} aria-label="Schließen">×</button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={s.zoomImg} src={img(zoomed.id)} alt={zoomed.name} />
            <div className={s.zoomBody}>
              <span className={s.meta}>{zoomed.cat}</span>
              <h3 className={s.dlgTitle} id="kromatic-zoom-title">{zoomed.name}</h3>
              <p className={s.cardText}>{zoomed.text}</p>
              <p className={s.small}>Varianten: {zoomed.variants.join(", ")}</p>
              <button type="button" className={`${s.btn} ${s.cardBtn} ${liked[zoomed.id] ? s.done : ""}`} onClick={() => open(zoomed)}>
                {liked[zoomed.id] ? "Interesse gemeldet ✓" : "Interesse melden"}
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={dialogRef} className={s.dialog} aria-labelledby="kromatic-dlg-title" onClose={() => setCurrent(null)}>
        {current && (
          <form className={s.dlg} onSubmit={submit}>
            <div className={s.dlgHead}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img(current.id)} alt="" />
              <div>
                <h3 className={s.dlgTitle} id="kromatic-dlg-title">{current.name}</h3>
                <span className={s.small}>{current.cat}</span>
              </div>
            </div>
            {state !== "sent" ? (
              <>
                <p>Dieses Stück ist noch nicht erhältlich. Wir prüfen gerade, wie groß das Interesse ist.</p>
                <label className={s.label} htmlFor="kromatic-variant">Variante</label>
                <select id="kromatic-variant" className={s.input} value={variant} onChange={(e) => setVariant(e.target.value)}>
                  {current.variants.map((v) => <option key={v}>{v}</option>)}
                </select>
                <label className={s.label} htmlFor="kromatic-email">E-Mail für die Benachrichtigung (freiwillig)</label>
                <input id="kromatic-email" className={s.input} type="email" autoComplete="email" placeholder="name@beispiel.at" value={email} onChange={(e) => setEmail(e.target.value)} />
                {email.trim() && (
                  <label className={s.check} htmlFor="kromatic-consent">
                    <input id="kromatic-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>Ja, Kromatic Austria darf mich einmalig per E-Mail informieren, wenn dieses Stück erhältlich ist. Die Adresse wird nur dafür verwendet und auf Wunsch jederzeit gelöscht.</span>
                  </label>
                )}
                {error && <p className={s.err} role="alert">{error}</p>}
                <div className={s.row}>
                  <button className={s.btn} type="submit" disabled={state === "sending"}>{state === "sending" ? "Wird gespeichert …" : "Interesse melden"}</button>
                  <button className={`${s.btn} ${s.ghost}`} type="button" onClick={() => dialogRef.current?.close()}>Abbrechen</button>
                </div>
              </>
            ) : (
              <>
                <p>Danke! Dein Interesse ist vermerkt. Es wurde nichts bestellt und nichts berechnet.</p>
                <div className={s.row}>
                  <button className={`${s.btn} ${s.ghost}`} type="button" onClick={() => dialogRef.current?.close()}>Weiter stöbern</button>
                </div>
              </>
            )}
          </form>
        )}
      </dialog>
    </div>
  );
}
