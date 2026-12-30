"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  ALLOWED_MIME,
  CONTENT_BUCKET,
  KIND_LABEL,
  MAX_UPLOAD_BYTES,
  MEDIA_KINDS,
  MEDIA_SOURCES,
  MEDIA_THEMES,
  SOURCE_LABEL,
  THEME_LABEL,
  type MediaAsset,
  type MediaKind,
  type MediaSource,
  type MediaTheme,
} from "@/lib/content-media";

type Asset = MediaAsset & { preview_url: string | null };
type QueueItem = { key: string; name: string; status: "wartet" | "lädt" | "beschreibt" | "fertig" | "fehler"; error?: string };

const label = "font-label text-[10px] font-bold uppercase tracking-widest text-outline";
const input =
  "w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 font-body text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const chip = (on: boolean) =>
  `min-h-9 rounded-full px-4 py-1.5 font-label text-xs font-bold uppercase tracking-widest transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
    on ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest"
  }`;

// ── Vorschau im Browser erzeugen (JPEG, max. 1024 px) ────────────────────────
type Probe = { preview: Blob | null; width?: number; height?: number; duration?: number };

function canvasToJpeg(src: CanvasImageSource, w: number, h: number): Promise<Blob | null> {
  const scale = Math.min(1, 1024 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82));
}

async function probe(file: File): Promise<Probe> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("image/")) {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { preview: await canvasToJpeg(img, img.naturalWidth, img.naturalHeight), width: img.naturalWidth, height: img.naturalHeight };
    }
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "metadata";
    video.playsInline = true;
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Video nicht lesbar"));
    });
    const duration = Number.isFinite(video.duration) ? video.duration : undefined;
    video.currentTime = Math.min(1, (duration ?? 2) / 2);
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      setTimeout(resolve, 4000);
    });
    const preview = video.videoWidth ? await canvasToJpeg(video, video.videoWidth, video.videoHeight) : null;
    return { preview, width: video.videoWidth || undefined, height: video.videoHeight || undefined, duration };
  } catch {
    return { preview: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function fmtSize(b: number | null) {
  if (!b) return "";
  return b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`;
}
function fmtDuration(s: number | null) {
  if (!s) return "";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}

export function MediathekClient() {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<MediaKind | "">("");
  const [themeFilter, setThemeFilter] = useState<MediaTheme | "">("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Asset | null>(null);

  // Upload-Einstellungen für den nächsten Stapel
  const [upKind, setUpKind] = useState<MediaKind>("foto_ich");
  const [upSource, setUpSource] = useState<MediaSource>("eigen");
  const [upLicense, setUpLicense] = useState("");
  const [upThemes, setUpThemes] = useState<MediaTheme[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (kindFilter) params.set("kind", kindFilter);
    if (themeFilter) params.set("theme", themeFilter);
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/content-media?${params}`);
    const json = (await res.json().catch(() => ({}))) as { assets?: Asset[]; error?: string };
    if (!res.ok) {
      setLoadError(json.error ?? `Laden fehlgeschlagen (${res.status})`);
      setAssets([]);
      return;
    }
    setLoadError(null);
    setAssets(json.assets ?? []);
  }, [kindFilter, themeFilter, q]);

  useEffect(() => {
    const t = setTimeout(() => void load(), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  // Neu laden, wenn der Tab wieder sichtbar wird: Medien können auch von außen
  // (Skripte, Automationen) hinzukommen.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [load]);

  const busy = queue.some((i) => i.status === "wartet" || i.status === "lädt" || i.status === "beschreibt");
  const envatoMissing = upSource === "envato" && !upLicense.trim();

  function setItem(key: string, patch: Partial<QueueItem>) {
    setQueue((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  async function uploadOne(file: File, key: string) {
    if (!ALLOWED_MIME.has(file.type)) {
      setItem(key, { status: "fehler", error: "Dateityp nicht erlaubt (iPhone-Fotos bitte als JPG exportieren)" });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setItem(key, { status: "fehler", error: "Größer als 500 MB" });
      return;
    }
    setItem(key, { status: "lädt" });
    const info = await probe(file);

    const urlRes = await fetch("/api/content-media/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, mimeType: file.type, size: file.size, withPreview: !!info.preview }),
    });
    const urlJson = (await urlRes.json().catch(() => ({}))) as {
      path?: string;
      token?: string;
      preview?: { path: string; token: string } | null;
      error?: string;
    };
    if (!urlRes.ok || !urlJson.path || !urlJson.token) {
      setItem(key, { status: "fehler", error: urlJson.error ?? "Upload nicht möglich" });
      return;
    }

    const storage = createClient().storage.from(CONTENT_BUCKET);
    const up = await storage.uploadToSignedUrl(urlJson.path, urlJson.token, file, { contentType: file.type });
    if (up.error) {
      setItem(key, {
        status: "fehler",
        error: /size|exceed|large/i.test(up.error.message) ? "Datei zu groß für das Speicherlimit von Supabase" : up.error.message,
      });
      return;
    }
    let previewPath: string | null = null;
    if (urlJson.preview && info.preview) {
      const pv = await storage.uploadToSignedUrl(urlJson.preview.path, urlJson.preview.token, info.preview, { contentType: "image/jpeg" });
      if (!pv.error) previewPath = urlJson.preview.path;
    }

    setItem(key, { status: "beschreibt" });
    const kind: MediaKind = file.type.startsWith("video/") ? "video" : upKind === "video" ? "foto" : upKind;
    const res = await fetch("/api/content-media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: urlJson.path,
        previewPath,
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        width: info.width,
        height: info.height,
        duration: info.duration,
        kind,
        source: upSource,
        licenseNote: upSource === "envato" ? upLicense : undefined,
        themes: upThemes,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { asset?: MediaAsset; error?: string };
    if (!res.ok || !json.asset) {
      setItem(key, { status: "fehler", error: json.error ?? `Speichern fehlgeschlagen (${res.status})` });
      return;
    }
    setItem(key, { status: "fertig" });
  }

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list);
    if (!files.length || envatoMissing) return;
    const items = files.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, name: f.name, status: "wartet" as const }));
    setQueue((prev) => [...items, ...prev.filter((p) => p.status !== "fertig")]);
    // nacheinander, damit große Videos die Leitung nicht blockieren
    for (let i = 0; i < files.length; i++) {
      try {
        await uploadOne(files[i], items[i].key);
      } catch (e) {
        setItem(items[i].key, { status: "fehler", error: e instanceof Error ? e.message : "Unbekannter Fehler" });
      }
    }
    void load();
  }

  const counts = useMemo(() => {
    const c = { total: assets?.length ?? 0, videos: 0 };
    for (const a of assets ?? []) if (a.kind === "video") c.videos++;
    return c;
  }, [assets]);

  return (
    <div className="px-5 pb-32 pt-10 sm:px-8">
      <div className="mb-8">
        <p className={`${label} mb-2`}>Marketing · Content</p>
        <h1 className="font-headline text-4xl italic leading-none text-on-surface sm:text-5xl">Mediathek</h1>
        <p className="mt-2 max-w-2xl font-body text-on-surface-variant">
          Fotos, Grafiken und Videos für LinkedIn, Instagram, TikTok und YouTube. Bilder werden beim Hochladen automatisch
          beschrieben und verschlagwortet, damit der Content-Plan passende Motive findet.
        </p>
      </div>

      {/* Upload */}
      <section aria-labelledby="upload-h" className="mb-10 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-6">
        <h2 id="upload-h" className="mb-4 font-headline text-2xl italic text-on-surface">Hochladen</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className={label}>Art (Videos werden automatisch erkannt)</span>
            <select className={`${input} mt-1.5`} value={upKind} onChange={(e) => setUpKind(e.target.value as MediaKind)}>
              {MEDIA_KINDS.filter((k) => k !== "video").map((k) => (
                <option key={k} value={k}>{KIND_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Herkunft</span>
            <select className={`${input} mt-1.5`} value={upSource} onChange={(e) => setUpSource(e.target.value as MediaSource)}>
              {MEDIA_SOURCES.map((s) => (
                <option key={s} value={s}>{SOURCE_LABEL[s]}</option>
              ))}
            </select>
          </label>
          {upSource === "envato" ? (
            <label className="block">
              <span className={label}>Envato-Projekt (Lizenz)</span>
              <input
                className={`${input} mt-1.5`}
                value={upLicense}
                onChange={(e) => setUpLicense(e.target.value)}
                placeholder="z. B. Neuronic Social Media 2027"
                aria-invalid={envatoMissing}
              />
            </label>
          ) : (
            <div className="hidden md:block" />
          )}
        </div>
        <fieldset className="mt-4">
          <legend className={label}>Passt zu Content-Block (optional, sonst schlägt die KI vor)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {MEDIA_THEMES.map((t) => {
              const on = upThemes.includes(t);
              return (
                <button key={t} type="button" aria-pressed={on} className={chip(on)} onClick={() => setUpThemes((p) => (on ? p.filter((x) => x !== t) : [...p, t]))}>
                  {THEME_LABEL[t]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={`mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragOver ? "border-primary bg-primary-container/30" : "border-outline-variant/50"
          }`}
        >
          <span className="material-symbols-outlined mb-2 text-4xl text-outline" aria-hidden="true">cloud_upload</span>
          <p className="font-body text-sm text-on-surface">Dateien hierher ziehen oder</p>
          <button
            type="button"
            disabled={envatoMissing}
            onClick={() => fileRef.current?.click()}
            className="mt-3 min-h-11 rounded-xl bg-primary px-5 py-2.5 font-label text-xs font-bold uppercase tracking-widest text-on-primary transition-colors hover:bg-primary-dim disabled:opacity-50"
          >
            Dateien auswählen
          </button>
          <p className="mt-3 font-body text-xs text-on-surface-variant">
            JPG, PNG, WebP, GIF, MP4, MOV, WebM · mehrere Dateien gleichzeitig möglich
            {envatoMissing ? " · Bei Envato zuerst das Projekt eintragen" : ""}
          </p>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept={[...ALLOWED_MIME].join(",")}
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {queue.length > 0 && (
          <ul className="mt-4 space-y-1.5" aria-live="polite">
            {queue.map((i) => (
              <li key={i.key} className="flex items-center gap-3 font-body text-sm">
                <span
                  className={`material-symbols-outlined text-base ${i.status === "fehler" ? "text-error" : i.status === "fertig" ? "text-primary" : "text-outline"}`}
                  aria-hidden="true"
                >
                  {i.status === "fehler" ? "error" : i.status === "fertig" ? "check_circle" : "progress_activity"}
                </span>
                <span className="min-w-0 flex-1 truncate text-on-surface">{i.name}</span>
                <span className={`shrink-0 text-xs ${i.status === "fehler" ? "text-error" : "text-on-surface-variant"}`}>
                  {i.status === "fehler" ? i.error : i.status === "beschreibt" ? "KI beschreibt …" : i.status}
                </span>
              </li>
            ))}
          </ul>
        )}
        {busy && <p className="sr-only">Upload läuft</p>}
      </section>

      {/* Filter */}
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="flex max-w-sm flex-1 items-center gap-2 rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-4 py-2.5">
          <span className="material-symbols-outlined text-sm text-outline" aria-hidden="true">search</span>
          <span className="sr-only">Suchen</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Suchen: bühne, laptop, funnel …"
            className="w-full bg-transparent font-body text-sm text-on-surface placeholder:text-outline focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Art filtern">
          <button type="button" aria-pressed={!kindFilter} className={chip(!kindFilter)} onClick={() => setKindFilter("")}>Alle</button>
          {MEDIA_KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kindFilter === k} className={chip(kindFilter === k)} onClick={() => setKindFilter(kindFilter === k ? "" : k)}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <select
          aria-label="Content-Block filtern"
          className={`${input} lg:w-56`}
          value={themeFilter}
          onChange={(e) => setThemeFilter(e.target.value as MediaTheme | "")}
        >
          <option value="">Alle Content-Blöcke</option>
          {MEDIA_THEMES.map((t) => (
            <option key={t} value={t}>{THEME_LABEL[t]}</option>
          ))}
        </select>
      </div>

      {loadError && <p className="mb-4 font-body text-sm text-error">{loadError}</p>}
      <p className="mb-4 font-body text-sm text-on-surface-variant">
        {assets === null ? "Lädt …" : `${counts.total} Dateien · davon ${counts.videos} Videos`}
      </p>

      {assets && assets.length === 0 && !loadError ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <span className="material-symbols-outlined mb-3 text-5xl text-outline-variant" aria-hidden="true">photo_library</span>
          <h3 className="mb-1 font-headline text-2xl italic text-on-surface">{q || kindFilter || themeFilter ? "Nichts gefunden" : "Noch keine Medien"}</h3>
          <p className="font-body text-on-surface-variant">
            {q || kindFilter || themeFilter ? "Filter ändern oder zurücksetzen." : "Lade oben die ersten Fotos von dir und deine Envato-Bilder hoch."}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {(assets ?? []).map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => setSelected(a)}
                className="group block w-full overflow-hidden rounded-xl bg-surface-container-lowest text-left shadow-[0_12px_32px_-4px_rgba(45,52,51,0.06)] transition-colors hover:bg-surface-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="relative aspect-square bg-surface-container-high">
                  {a.preview_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.preview_url} alt={a.title ?? a.file_name} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <span className="material-symbols-outlined absolute inset-0 m-auto h-fit w-fit text-4xl text-outline" aria-hidden="true">
                      {a.kind === "video" ? "movie" : "image"}
                    </span>
                  )}
                  {a.kind === "video" && (
                    <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 font-label text-[10px] font-bold text-white">
                      <span className="material-symbols-outlined text-xs" aria-hidden="true">play_arrow</span>
                      {fmtDuration(a.duration_s) || "Video"}
                    </span>
                  )}
                  {a.source === "envato" && (
                    <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 font-label text-[10px] font-bold uppercase tracking-wider text-white">Envato</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate font-body text-sm font-semibold text-on-surface">{a.title ?? a.file_name}</p>
                  <p className="mt-0.5 truncate font-body text-xs text-on-surface-variant">
                    {KIND_LABEL[a.kind]}
                    {a.tags.length ? ` · ${a.tags.slice(0, 3).join(", ")}` : ""}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <EditDialog
          asset={selected}
          onClose={() => setSelected(null)}
          onSaved={(a) => {
            setAssets((prev) => prev?.map((x) => (x.id === a.id ? { ...a, preview_url: x.preview_url } : x)) ?? null);
            setSelected(null);
          }}
          onDeleted={(id) => {
            setAssets((prev) => prev?.filter((x) => x.id !== id) ?? null);
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}

function EditDialog({
  asset,
  onClose,
  onSaved,
  onDeleted,
}: {
  asset: Asset;
  onClose: () => void;
  onSaved: (a: MediaAsset) => void;
  onDeleted: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(asset.title ?? "");
  const [description, setDescription] = useState(asset.description ?? "");
  const [kind, setKind] = useState<MediaKind>(asset.kind);
  const [source, setSource] = useState<MediaSource>(asset.source);
  const [license, setLicense] = useState(asset.license_note ?? "");
  const [themes, setThemes] = useState<MediaTheme[]>(asset.themes);
  const [tags, setTags] = useState(asset.tags.join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  // Am Handy: Teilen-Menü mit der Datei („Bild sichern“, Instagram, LinkedIn …).
  // Ohne Datei-Teilen (meist am Desktop) wird die Datei heruntergeladen.
  async function shareFile() {
    if (!originalUrl) return;
    setShareNote(null);
    try {
      const res = await fetch(originalUrl);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], asset.file_name, { type: blob.type || asset.mime_type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: asset.title ?? asset.file_name });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = asset.file_name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // Teilen abgebrochen
      setShareNote("Teilen hat nicht geklappt. Bitte „Original öffnen“ nutzen und das Bild lange antippen.");
    }
  }

  useEffect(() => {
    ref.current?.showModal();
    void fetch(`/api/content-media/${asset.id}`)
      .then((r) => r.json())
      .then((j: { url?: string }) => setOriginalUrl(j.url ?? null))
      .catch(() => {});
  }, [asset.id]);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/content-media/${asset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        kind,
        source,
        licenseNote: license,
        themes,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { asset?: MediaAsset; error?: string };
    setSaving(false);
    if (!res.ok || !json.asset) return setError(json.error ?? "Speichern fehlgeschlagen");
    onSaved(json.asset);
  }

  async function remove() {
    if (!confirm(`„${asset.title ?? asset.file_name}“ endgültig löschen? Die Datei wird aus dem Speicher entfernt.`)) return;
    setSaving(true);
    const res = await fetch(`/api/content-media/${asset.id}`, { method: "DELETE" });
    setSaving(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return setError(json.error ?? "Löschen fehlgeschlagen");
    }
    onDeleted(asset.id);
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="edit-h"
      className="m-auto w-[min(92vw,56rem)] rounded-2xl bg-surface-container-lowest p-0 text-on-surface backdrop:bg-black/50"
    >
      <div className="grid max-h-[90dvh] overflow-y-auto md:grid-cols-[1fr_1.1fr]">
        <div className="bg-surface-container-high">
          {asset.kind === "video" && originalUrl ? (
            <video src={originalUrl} controls poster={asset.preview_url ?? undefined} className="h-full max-h-[70dvh] w-full object-contain" />
          ) : asset.preview_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset.preview_url} alt={asset.title ?? asset.file_name} className="h-full max-h-[70dvh] w-full object-contain" />
          ) : null}
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="edit-h" className="font-headline text-2xl italic">Details</h2>
            <button type="button" onClick={() => ref.current?.close()} className="min-h-11 min-w-11 rounded-lg text-on-surface-variant hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label="Schließen">
              <span className="material-symbols-outlined" aria-hidden="true">close</span>
            </button>
          </div>
          <p className="font-body text-xs text-on-surface-variant">
            {asset.file_name} · {fmtSize(asset.size_bytes)}
            {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}
            {asset.ai_tagged ? " · von KI beschrieben" : ""}
            {asset.used_count ? ` · ${asset.used_count}× verwendet` : ""}
          </p>
          <label className="block">
            <span className={label}>Titel</span>
            <input className={`${input} mt-1.5`} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>Beschreibung</span>
            <textarea className={`${input} mt-1.5 min-h-20`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={label}>Art</span>
              <select className={`${input} mt-1.5`} value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
                {MEDIA_KINDS.map((k) => (
                  <option key={k} value={k}>{KIND_LABEL[k]}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={label}>Herkunft</span>
              <select className={`${input} mt-1.5`} value={source} onChange={(e) => setSource(e.target.value as MediaSource)}>
                {MEDIA_SOURCES.map((s) => (
                  <option key={s} value={s}>{SOURCE_LABEL[s]}</option>
                ))}
              </select>
            </label>
          </div>
          {source === "envato" && (
            <label className="block">
              <span className={label}>Envato-Projekt (Lizenz)</span>
              <input className={`${input} mt-1.5`} value={license} onChange={(e) => setLicense(e.target.value)} />
            </label>
          )}
          <fieldset>
            <legend className={label}>Content-Blöcke</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {MEDIA_THEMES.map((t) => {
                const on = themes.includes(t);
                return (
                  <button key={t} type="button" aria-pressed={on} className={chip(on)} onClick={() => setThemes((p) => (on ? p.filter((x) => x !== t) : [...p, t]))}>
                    {THEME_LABEL[t]}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="block">
            <span className={label}>Schlagwörter (mit Komma getrennt)</span>
            <input className={`${input} mt-1.5`} value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          {error && <p className="font-body text-sm text-error" role="alert">{error}</p>}
          {shareNote && <p className="font-body text-sm text-error" role="alert">{shareNote}</p>}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="min-h-11 rounded-xl bg-primary px-5 py-2.5 font-label text-xs font-bold uppercase tracking-widest text-on-primary hover:bg-primary-dim disabled:opacity-50"
            >
              Speichern
            </button>
            {originalUrl && (
              <button
                type="button"
                onClick={() => void shareFile()}
                className="min-h-11 rounded-xl bg-secondary-container px-4 py-2.5 font-label text-xs font-bold uppercase tracking-widest text-on-secondary-container hover:opacity-90"
              >
                Aufs Handy / Teilen
              </button>
            )}
            {originalUrl && (
              <a href={originalUrl} target="_blank" rel="noopener" className="min-h-11 rounded-xl px-4 py-2.5 font-label text-xs font-bold uppercase tracking-widest text-primary hover:bg-surface-container">
                Original öffnen
              </a>
            )}
            <button
              type="button"
              onClick={() => void remove()}
              disabled={saving}
              className="ml-auto min-h-11 rounded-xl px-4 py-2.5 font-label text-xs font-bold uppercase tracking-widest text-error hover:bg-error-container/40 disabled:opacity-50"
            >
              Löschen
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
