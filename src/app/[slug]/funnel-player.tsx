"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import { parseVideoUrl } from "@/lib/video-url-parser";

// Markdown-light-Renderer für Consent-Texte: parst `[Label](https://url)` und
// gibt React-Fragmente mit echten <a>-Tags zurück. Andere Markdown-Konstrukte
// werden bewusst NICHT unterstützt (keine Injection-Surface). target=_blank +
// rel=noopener für Sicherheit. Click-Propagation gestoppt damit der äußere
// Consent-Toggle-Button NICHT mit-getriggert wird wenn der User auf den Link
// klickt.
function renderTextWithLinks(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const regex = /\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    parts.push(
      <a
        key={`lnk-${key++}`}
        href={match[2]}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="underline hover:opacity-80"
      >
        {match[1]}
      </a>,
    );
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type BlockType =
  | "profile_header" | "multiple_choice" | "image_choice" | "list_choice"
  | "contact_form" | "text" | "button" | "image" | "divider" | "rating"
  | "welcome" | "loading_screen" | "thank_you" | "icon_cards" | "vertical_tiles" | "free_text"
  | "box" | "video";

type ChoiceItem = {
  id: string;
  label: string;
  icon: string;
  value: string;
  image_url?: string;
  sublabel?: string;
  // Per-item Bar-Overrides (image_choice). Fallback: item → block → default.
  tile_bar_padding_x?: number;
  tile_bar_padding_y?: number;
  tile_bar_height?: number;
  tile_bar_width?: number;
  tile_bar_radius?: number;
  tile_bar_bg_color?: string;
  tile_bar_bg_opacity?: number;
  // Per-item Text-Style-Overrides (image_choice). Fallback: item → block → default.
  tile_label_size?: string;
  tile_label_color?: string;
  tile_label_align?: string;
  tile_label_font?: string;
  tile_label_line_height?: number;
  tile_label_font_size?: number;
};

type BlockContent = {
  image_url?: string; name?: string; title_text?: string;
  headline?: string; subtext?: string; cta_text?: string;
  question?: string; selection?: "single" | "multiple";
  items?: ChoiceItem[]; cta?: string;
  show_cv_upload?: boolean; show_city?: boolean;
  content?: string; size?: "sm" | "md" | "lg" | "xl";
  align?: "left" | "center" | "right"; bold?: boolean;
  color?: string;
  headline_size?: string; headline_color?: string; headline_align?: string;
  subtext_size?: string; subtext_color?: string; subtext_align?: string;
  name_size?: string; name_color?: string; name_align?: string;
  title_size?: string; title_color?: string; title_align?: string;
  cta_size?: string; cta_color?: string;
  question_size?: string; question_color?: string; question_align?: string;
  [key: string]: unknown;
  label?: string; style?: "primary" | "outline";
  url?: string; alt?: string; rounded?: boolean;
  stars?: number; count?: string; source_text?: string;
  emoji?: string; spacing?: "sm" | "md" | "lg";
};

// Inline-Mini-Markdown: **fett** + {{material_icon}}. Kein verschachteltes Markdown.
function renderTextWithIcons(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\{\{[a-z_]+\}\})/g);
  return parts.map((part, i) => {
    const boldMatch = part.match(/^\*\*([^*]+)\*\*$/);
    if (boldMatch) return <strong key={i}>{boldMatch[1]}</strong>;
    const iconMatch = part.match(/^\{\{([a-z_]+)\}\}$/);
    if (iconMatch) return <span key={i} className="material-symbols-outlined align-middle" style={{ fontSize: "1.2em" }}>{iconMatch[1]}</span>;
    return part;
  });
}

function cssVal(val: string | undefined, fallback: string | undefined): string | undefined {
  if (!val) return fallback;
  if (/^\d+$/.test(val)) return `${val}px`;
  return val;
}

const sizeMap: Record<string, string> = { sm: "0.75rem", md: "0.875rem", lg: "1.125rem", xl: "1.5rem" };
const headlineSizeMap: Record<string, string> = { sm: "0.875rem", md: "1.125rem", lg: "1.5rem", xl: "2rem" };
const fontVarMap: Record<string, string> = {
  newsreader: "var(--font-exo-2)", manrope: "var(--font-ibm-plex-sans)",
  syne: "var(--font-syne)", inter: "var(--font-inter)",
  playfair: "var(--font-playfair)", montserrat: "var(--font-montserrat)",
  bebas: "var(--font-bebas)",
};

// Tile-Label-Style: identische Logik wie ts() im Editor, lokal nachgebaut.
// Fallback chain: item override → block content → defaults. `item` ist optional —
// für multiple_choice (kein per-item Override) wird null/undefined übergeben.
function tileLabelStyle(
  item: ChoiceItem | null | undefined,
  c: BlockContent,
  defaults: { color?: string; align?: "left" | "center" | "right"; lineHeight?: number }
): React.CSSProperties {
  const pxSize = item?.tile_label_font_size ?? (c.tile_label_font_size as number | undefined);
  const fontKey = item?.tile_label_font ?? (c.tile_label_font as string | undefined);
  const fontVar = fontKey ? fontVarMap[fontKey] : undefined;
  const lh = item?.tile_label_line_height ?? (c.tile_label_line_height as number | undefined);
  const sizeKey = item?.tile_label_size ?? (c.tile_label_size as string | undefined) ?? "sm";
  const color = item?.tile_label_color ?? (c.tile_label_color as string | undefined);
  const align = item?.tile_label_align ?? (c.tile_label_align as string | undefined) ?? defaults.align ?? "center";
  return {
    fontSize: pxSize ? `${pxSize}px` : sizeMap[sizeKey],
    color: color || defaults.color || "#111827",
    textAlign: align as "left" | "center" | "right",
    ...(fontVar ? { fontFamily: fontVar } : {}),
    ...(lh != null ? { lineHeight: lh } : (defaults.lineHeight != null ? { lineHeight: defaults.lineHeight } : {})),
  };
}

// Vertical-Tile-Typografie: gleiche Logik wie tileLabelStyle, aber für beliebigen
// fieldKey-Prefix (vtile_label / vtile_sublabel).
function vtileTextStyle(
  c: BlockContent,
  fieldKey: string,
  defaults: { color?: string; align?: "left" | "center" | "right"; lineHeight?: number }
): React.CSSProperties {
  const pxSize = c[`${fieldKey}_font_size`] as number | undefined;
  const fontKey = c[`${fieldKey}_font`] as string | undefined;
  const fontVar = fontKey ? fontVarMap[fontKey] : undefined;
  const lh = c[`${fieldKey}_line_height`] as number | undefined;
  return {
    fontSize: pxSize ? `${pxSize}px` : sizeMap[(c[`${fieldKey}_size`] as string) ?? "md"],
    color: (c[`${fieldKey}_color`] as string) || defaults.color || "#111827",
    textAlign: ((c[`${fieldKey}_align`] as string) || defaults.align || "left") as "left" | "center" | "right",
    ...(fontVar ? { fontFamily: fontVar } : {}),
    ...(lh != null ? { lineHeight: lh } : (defaults.lineHeight != null ? { lineHeight: defaults.lineHeight } : {})),
  };
}

// Headline-Style: liest <fieldKey>_size/_color/_align/_font/_font_size/_line_height aus
// block.content und mapped auf headlineSizeMap (größere Skala als sizeMap). Wird von ALLEN
// Block-Typen im Player für die Frage/Headline genutzt — sonst rendern manche hardcoded
// und ignorieren die Style-Settings aus dem Builder.
function headlineStyle(
  c: BlockContent,
  fieldKey: string = "question",
  defaults: { color?: string; align?: "left" | "center" | "right"; lineHeight?: number } = {},
): React.CSSProperties {
  const pxSize = c[`${fieldKey}_font_size`] as number | undefined;
  const fontKey = c[`${fieldKey}_font`] as string | undefined;
  const fontVar = fontKey ? fontVarMap[fontKey] : undefined;
  const lh = c[`${fieldKey}_line_height`] as number | undefined;
  return {
    fontSize: pxSize ? `${pxSize}px` : headlineSizeMap[(c[`${fieldKey}_size`] as string) ?? "md"],
    color: (c[`${fieldKey}_color`] as string) || defaults.color || "#111827",
    textAlign: ((c[`${fieldKey}_align`] as string) || defaults.align || "left") as "left" | "center" | "right",
    ...(fontVar ? { fontFamily: fontVar } : {}),
    ...(lh != null ? { lineHeight: lh } : (defaults.lineHeight != null ? { lineHeight: defaults.lineHeight } : {})),
  };
}

// Shadow-Skala (block_shadow + vtile_shadow). Werte spiegeln Tailwind shadow-* nach.
const shadowMap: Record<string, string> = {
  none: "none",
  sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
};

// Hex → rgba (für Tile-Bar-Hintergrund mit Opacity).
function hexToRgba(hex: string, opacityPercent: number): string {
  const clean = (hex || "").replace("#", "");
  const r = parseInt(clean.length === 3 ? clean[0] + clean[0] : clean.slice(0, 2), 16);
  const g = parseInt(clean.length === 3 ? clean[1] + clean[1] : clean.slice(2, 4), 16);
  const b = parseInt(clean.length === 3 ? clean[2] + clean[2] : clean.slice(4, 6), 16);
  const a = Math.max(0, Math.min(100, opacityPercent)) / 100;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// Bar-Werte auflösen: item → block → default (image_choice).
function resolveBar(item: ChoiceItem, c: BlockContent) {
  return {
    padX: item.tile_bar_padding_x ?? (c.tile_bar_padding_x as number | undefined) ?? 6,
    padY: item.tile_bar_padding_y ?? (c.tile_bar_padding_y as number | undefined) ?? 6,
    height: item.tile_bar_height ?? (c.tile_bar_height as number | undefined),
    width: item.tile_bar_width ?? (c.tile_bar_width as number | undefined) ?? 100,
    radius: item.tile_bar_radius ?? (c.tile_bar_radius as number | undefined) ?? 0,
    bgColor: item.tile_bar_bg_color ?? (c.tile_bar_bg_color as string | undefined),
    opacity: item.tile_bar_bg_opacity ?? (c.tile_bar_bg_opacity as number | undefined) ?? 100,
  };
}

type Block = { id: string; type: BlockType; content: BlockContent };

type FunnelPage = {
  id?: string; page_order: number; is_required: boolean; blocks: Block[];
  page_type?: string; question_text?: string; selection_type?: string;
  options?: { label: string; icon: string; value: string }[];
  settings?: Record<string, unknown>;
};

type FunnelBranding = { primary_color: string; button_text_color: string; logo_url?: string; font_pair?: string; bg_color?: string; bg_gradient?: string; content_width?: string; privacy_policy_url?: string; imprint_url?: string; [key: string]: unknown };

const fontFamilyMap: Record<string, { headline: string; body: string }> = {
  default: { headline: "var(--font-exo-2), sans-serif", body: "var(--font-ibm-plex-sans), sans-serif" },
  "syne-inter": { headline: "var(--font-syne), sans-serif", body: "var(--font-inter), sans-serif" },
  "playfair-montserrat": { headline: "var(--font-playfair), serif", body: "var(--font-montserrat), sans-serif" },
  "bebas-inter": { headline: "var(--font-bebas), sans-serif", body: "var(--font-inter), sans-serif" },
};

type Funnel = {
  id: string; name: string; slug: string; status: string;
  funnel_type: string; external_url: string | null;
  branding: FunnelBranding | null; consent_text: string | null;
  thank_you_text?: string | null;
  // Sprach-Code (de|en). Steuert hardcoded UI-Strings (Submit-Button,
  // Validation-Errors, Thank-You-Fallback, Test-Mode-Banner). Operator-
  // pflegbare Strings (cta_text, headlines, consent_text) bleiben DB-driven.
  language?: string | null;
  // Polymorph: genau eines von beiden ist gesetzt (DB-seitig via XOR-Check)
  job_id: string | null;
  sales_program_id: string | null;
  job: { title: string; company: { name: string } } | null;
};

type CallState = "starting" | "started" | "failed" | "blocked";
type CallInfo = { state: CallState; id?: string };

// Mini-i18n für hardcoded UI-Chrome im Funnel-Player. Operator-Content
// (Headlines, CTAs, Consent-Text) bleibt DB-driven und muss vom Operator
// selber in der richtigen Sprache gepflegt werden.
const I18N: Record<string, Record<string, string>> = {
  de: {
    submit_default: "Bewerbung absenden →",
    weiter: "Weiter →",
    contact_form_headline: "Wie können wir dich erreichen?",
    sending: "Wird gesendet…",
    name_missing: "Bitte Namen eingeben.",
    email_missing: "Bitte E-Mail eingeben.",
    consent_missing: "Bitte Datenschutz zustimmen.",
    ai_consent_missing: "Bitte der KI-Anruf-Einwilligung zustimmen.",
    thank_you_heading: "Vielen Dank!",
    thank_you_fallback: "Deine Anfrage wurde erfolgreich übermittelt. Wir melden uns gleich bei dir.",
    submit_failed_prefix: "Senden fehlgeschlagen",
    submit_retry: "Bitte erneut versuchen.",
    network_failed: "Verbindung zum Server fehlgeschlagen. Bitte Internet prüfen und erneut versuchen.",
    call_starting_heading: "Wir starten deinen Anruf …",
    call_starting_text: "Einen Moment bitte, das dauert nur ein paar Sekunden.",
    call_failed_heading: "Der Anruf klappt gerade nicht",
    call_failed_text: "Unser Anrufsystem hat gerade eine Störung. Deine Angaben sind gespeichert. Bitte versuch es später noch einmal.",
    call_blocked_heading: "Wir können diese Nummer nicht anrufen",
    call_blocked_text: "Deine Angaben sind gespeichert, aber an diese Nummer geht kein Anruf raus.",
    call_retry: "Nochmal versuchen",
    test_mode: 'TEST-MODUS aktiv — jeder Submit erzeugt einen frischen Lead und wird angerufen (unabhängig von altem Status)',
  },
  en: {
    submit_default: "Submit →",
    weiter: "Next →",
    contact_form_headline: "How can we reach you?",
    sending: "Sending…",
    name_missing: "Please enter your name.",
    email_missing: "Please enter your email.",
    consent_missing: "Please accept the privacy policy.",
    ai_consent_missing: "Please accept the AI-call consent.",
    thank_you_heading: "Thank you!",
    thank_you_fallback: "Your request was successfully submitted. We'll be in touch shortly.",
    submit_failed_prefix: "Submission failed",
    submit_retry: "Please try again.",
    network_failed: "Connection to server failed. Please check your internet and try again.",
    call_starting_heading: "Starting your call …",
    call_starting_text: "One moment please, this only takes a few seconds.",
    call_failed_heading: "The call isn't working right now",
    call_failed_text: "Our calling system is having a problem. Your details have been saved. Please try again later.",
    call_blocked_heading: "We can't call this number",
    call_blocked_text: "Your details have been saved, but no call will go out to this number.",
    call_retry: "Try again",
    test_mode: 'TEST MODE active — each submit creates a fresh lead and triggers the call (regardless of prior status)',
  },
};
function t(lang: string | null | undefined, key: string): string {
  const l = (lang ?? "de").toLowerCase();
  return I18N[l]?.[key] ?? I18N.de[key] ?? key;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uid() { return Math.random().toString(36).slice(2, 10); }

const defaultBranding: FunnelBranding = { primary_color: "#F9BE2A", button_text_color: "#1A1A1A" };

function migratePageToBlocks(page: FunnelPage): Block[] {
  if (page.blocks && page.blocks.length > 0) return page.blocks;
  const pt = page.page_type;
  const qt = page.question_text ?? "";
  const s = (page.settings ?? {}) as Record<string, unknown>;
  if (pt === "intro") return [{ id: uid(), type: "profile_header", content: { headline: qt, subtext: s.subtext as string ?? "", cta_text: s.cta_text as string ?? "Jetzt bewerben →", name: s.profile_name as string ?? "", title_text: s.profile_title as string ?? "", image_url: s.profile_image_url as string ?? "" } }];
  if (pt === "question_tiles") return [{ id: uid(), type: "multiple_choice", content: { question: qt, selection: (page.selection_type ?? "single") as "single" | "multiple", items: (page.options ?? []).map((o) => ({ id: uid(), label: o.label, icon: o.icon, value: o.value })), cta: "Weiter →" } }];
  if (pt === "question_images") return [{ id: uid(), type: "image_choice", content: { question: qt, selection: "single", items: (page.options ?? []).map((o) => ({ id: uid(), label: o.label, icon: "", value: o.value, image_url: "" })), cta: "Weiter →" } }];
  if (pt === "contact_form") return [{ id: uid(), type: "contact_form", content: { headline: qt || "Wie können wir dich erreichen?", cta_text: s.cta_text as string ?? "Bewerbung absenden →", show_cv_upload: s.show_cv_upload as boolean ?? true, show_city: false } }];
  if (pt === "loading") return [{ id: uid(), type: "loading_screen", content: { headline: qt, subtext: s.subtext as string ?? "" } }];
  if (pt === "thank_you") return [{ id: uid(), type: "thank_you", content: { headline: qt, subtext: s.subtext as string ?? "" } }];
  return [];
}

// ─── Facebook App Events helper ───────────────────────────────────────────────

type FbWindow = Window & { FB?: { init: (opts: Record<string, unknown>) => void; AppEvents?: { logEvent: (name: string, value?: number | null, params?: Record<string, string | number>) => void } } };

function fbAppEvent(name: string, value?: number | null, params?: Record<string, string | number>) {
  if (typeof window === "undefined") return;
  (window as FbWindow).FB?.AppEvents?.logEvent(name, value ?? null, params ?? {});
}

function loadFbSdk(appId: string) {
  if (typeof window === "undefined") return;
  if (document.getElementById("facebook-jssdk")) return;
  const js = document.createElement("script");
  js.id = "facebook-jssdk";
  js.src = "https://connect.facebook.net/en_US/sdk.js";
  js.onload = () => {
    (window as FbWindow).FB?.init({
      appId,
      autoLogAppEvents: true,
      xfbml: false,
      version: "v21.0",
    });
  };
  document.body.appendChild(js);
}

// ─── renderBlock — top-level recursive render ────────────────────────────────
// Wickelt jeden Block in den Page-Wrapper-Style (background, padding, radius,
// shadow). Box-Blocks bekommen zusätzlich Flex-Layout + rekursive Children.

type RenderCtx = {
  color: string;
  textColor: string;
  branding: FunnelBranding;
  language: string;
  answers: Record<string, string[]>;
  answerKey: (block: Block) => string;
  toggleChoice: (blockId: string, value: string, selection: "single" | "multiple", questionKey?: string) => void;
  advance: () => void;
  form: Record<string, string>;
  setForm: (updater: (f: Record<string, string>) => Record<string, string>) => void;
  consent: boolean;
  setConsent: (v: boolean) => void;
  aiConsent: boolean;
  setAiConsent: (v: boolean) => void;
  consentText: string | null;
  cvFile: File | null;
  setCvFile: (f: File | null) => void;
  submitting: boolean;
  handleSubmit: () => Promise<void>;
  submitted: boolean;
  submitError: string | null;
};

function boxStyle(c: BlockContent): React.CSSProperties {
  const layout = (c.box_layout as string | undefined) ?? "block";
  const direction = (c.box_direction as string | undefined) ?? "row";
  const justify = (c.box_justify as string | undefined) ?? "start";
  const align = (c.box_align as string | undefined) ?? "stretch";
  const gap = (c.box_gap as number | undefined) ?? 12;
  const width = (c.box_width as string | undefined) || "100%";
  const height = (c.box_height as string | undefined) || "auto";
  const maxWidth = c.box_max_width as string | undefined;
  const borderColor = c.box_border_color as string | undefined;
  const borderWidth = c.box_border_width as number | undefined;
  const flexJustifyMap: Record<string, string> = {
    start: "flex-start", center: "center", end: "flex-end",
    "space-between": "space-between", "space-around": "space-around",
  };
  const flexAlignMap: Record<string, string> = {
    start: "flex-start", center: "center", end: "flex-end", stretch: "stretch",
  };
  return {
    width, height, maxWidth,
    ...(borderColor && borderWidth ? { border: `${borderWidth}px solid ${borderColor}` } : {}),
    ...(layout === "flex" ? {
      display: "flex",
      flexDirection: direction === "column" ? "column" : "row",
      justifyContent: flexJustifyMap[justify] ?? "flex-start",
      alignItems: flexAlignMap[align] ?? "stretch",
      gap: `${gap}px`,
      flexWrap: "wrap",
    } : {
      display: "flex",
      flexDirection: "column",
      gap: `${gap}px`,
    }),
  };
}

function renderBlock(block: Block, ctx: RenderCtx): React.ReactNode {
  const c = block.content;
  const wrapperStyle: React.CSSProperties = {
    background: (c.bg_gradient as string) ?? (c.bg_color as string) ?? undefined,
    paddingTop: (c.block_padding_t as number) != null ? `${c.block_padding_t}px` : undefined,
    paddingRight: (c.block_padding_r as number) != null ? `${c.block_padding_r}px` : undefined,
    paddingBottom: (c.block_padding_b as number) != null ? `${c.block_padding_b}px` : undefined,
    paddingLeft: (c.block_padding_l as number) != null ? `${c.block_padding_l}px` : undefined,
    ...((c.block_radius as number) != null ? { borderRadius: `${c.block_radius}px` } : {}),
    ...(typeof c.block_shadow === "string" && c.block_shadow !== "none" ? { boxShadow: shadowMap[c.block_shadow as string] } : {}),
  };

  if (block.type === "box") {
    const kids = (c.children as Block[] | undefined) ?? [];
    return (
      <div key={block.id} style={{ ...wrapperStyle, ...boxStyle(c) }}>
        {kids.map((child) => renderBlock(child, ctx))}
      </div>
    );
  }

  return (
    <div key={block.id} style={wrapperStyle}>
      <BlockRenderer
        block={block}
        color={ctx.color}
        textColor={ctx.textColor}
        branding={ctx.branding}
        language={ctx.language}
        answers={ctx.answers[ctx.answerKey(block)] ?? []}
        onToggleChoice={(value, selection) => ctx.toggleChoice(block.id, value, selection, ctx.answerKey(block))}
        onAdvance={ctx.advance}
        form={ctx.form}
        onFormChange={(patch) => ctx.setForm((f) => ({ ...f, ...patch }))}
        consent={ctx.consent}
        onConsentChange={ctx.setConsent}
        aiConsent={ctx.aiConsent}
        onAiConsentChange={ctx.setAiConsent}
        consentText={ctx.consentText}
        cvFile={ctx.cvFile}
        onCvChange={ctx.setCvFile}
        submitting={ctx.submitting}
        onSubmit={ctx.handleSubmit}
        submitted={ctx.submitted}
        submitError={ctx.submitError}
      />
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function FunnelPlayer({ funnel, pages: rawPages }: { funnel: Funnel; pages: FunnelPage[] }) {
  const branding: FunnelBranding = { ...defaultBranding, ...(funnel.branding ?? {}) };
  const color = branding.primary_color;
  const textColor = branding.button_text_color;

  const pages = rawPages.map((p) => ({ ...p, blocks: migratePageToBlocks(p) }));

  const [pageIdx, setPageIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [form, setForm] = useState<Record<string, string>>({ name: "", email: "", phone: "", city: "" });
  const [consent, setConsent] = useState(false);
  // Separate Einwilligung für KI-Anruf (Recruiting + Sales) — wird im
  // contact_form-Block per `ai_consent_text` aktiviert. Wenn das Feld leer
  // ist, wird die Checkbox nicht angezeigt und nicht validiert (aiConsent
  // bleibt false, blockiert aber nicht).
  const [aiConsent, setAiConsent] = useState(false);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Auto-Dial-Funnels: Die Dankesseite verspricht einen Anruf. Sie erscheint
  // erst, wenn er wirklich gestartet ist. null = Funnel ohne Anruf.
  const [call, setCall] = useState<CallInfo | null>(null);
  const [autoAdvance, setAutoAdvance] = useState<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ?test=1 in URL → bypass dedupe in /api/apply (frischer Lead-Row bei jedem
  // Submit, unabhängig von terminal-Status wie "not_interested"), mark
  // source=test. Auto-Dial läuft weiter durch — Sinn des Test-Modes ist ja
  // gerade die Call-Pipeline gegen den eigenen Anschluss zu testen.
  // Erkannt einmal beim Mount; bleibt für die Session aktiv.
  const testMode = false;

  const currentPage = pages[pageIdx];

  // Load FB SDK and fire ViewContent App Event once on mount
  useEffect(() => {
    const appId = process.env.NEXT_PUBLIC_META_APP_ID;
    if (appId) {
      loadFbSdk(appId);
      // Wait briefly for SDK to initialize before firing first event
      setTimeout(() => {
        fbAppEvent('fb_mobile_content_view', null, {
          fb_content_id: funnel.id,
          fb_content_type: 'job',
        });
      }, 2000);
    }

    // Funnel-Analytics: View-Event (1× pro Mount). UTM + Referrer aus Browser.
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      void fetch("/api/funnels/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          funnel_id: funnel.id,
          event_type: "view",
          utm: {
            source: params.get("utm_source"),
            medium: params.get("utm_medium"),
            campaign: params.get("utm_campaign"),
          },
          referrer: document.referrer || null,
        }),
      }).catch(() => { /* fire-and-forget — Tracking-Fehler dürfen Funnel nicht blocken */ });
    }
  }, []);

  // Page-View-Event bei jedem Wechsel der Page
  useEffect(() => {
    if (typeof window === "undefined") return;
    void fetch("/api/funnels/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        funnel_id: funnel.id,
        event_type: "page_view",
        page_order: pageIdx + 1,
      }),
    }).catch(() => {});
  }, [pageIdx, funnel.id]);

  // Auto-advance loading screen + fire Contact event when contact form is shown
  useEffect(() => {
    if (!currentPage) return;
    const hasLoading = currentPage.blocks.some((b) => b.type === "loading_screen");
    if (hasLoading) {
      const t = setTimeout(() => advance(), 2500);
      setAutoAdvance(t);
      return () => clearTimeout(t);
    }
    const hasContactForm = currentPage.blocks.some((b) => b.type === "contact_form");
    if (hasContactForm) fbAppEvent('Contact');
  }, [pageIdx]);

  // Anruf-Status verfolgen: n8n nimmt den Auftrag an, bevor Vapi wählt — ein
  // Fehler bei Vapi steht erst Sekunden später in der DB. Nach dem Start noch
  // bis 60s weiter prüfen, damit auch ein sofortiger Abbruch gemeldet wird.
  const callId = call?.id;
  useEffect(() => {
    if (!callId) return;
    const startedAt = Date.now();
    let last: CallState = "starting";
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const r = await fetch(`/api/apply/call-status?id=${callId}`, { cache: "no-store" });
        if (r.ok) last = (await r.json()).state ?? last;
      } catch { /* nächster Versuch */ }
      if (stopped) return;
      const elapsed = Date.now() - startedAt;
      if (last === "starting" && elapsed > 30_000) last = "failed";
      const state = last;
      setCall((c) => (c?.id === callId && c.state !== state ? { ...c, state } : c));
      if (state !== "failed" && elapsed < 60_000) timer = setTimeout(poll, 2000);
    };
    timer = setTimeout(poll, 1000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [callId]);

  function advance() {
    if (autoAdvance) clearTimeout(autoAdvance);
    if (pageIdx < pages.length - 1) {
      setPageIdx((i) => i + 1);
      containerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // Use question text as key (readable in applicant detail), fall back to block ID
  function answerKey(block: Block) {
    return (block.content.question as string) || block.id;
  }

  function toggleChoice(blockId: string, value: string, selection: "single" | "multiple", questionKey?: string) {
    const key = questionKey ?? blockId;
    setAnswers((prev) => {
      const current = prev[key] ?? [];
      if (selection === "single") {
        return { ...prev, [key]: [value] };
      }
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      return { ...prev, [key]: next };
    });
  }

  async function handleSubmit() { await submit(false); }

  // isRetry: erneuter Anrufversuch nach einer Störung. Gleiche Daten nochmal an
  // /api/apply (dedupliziert per Telefonnummer), aber kein zweites Pixel-Event.
  async function submit(isRetry: boolean) {
    const hasName = form.name || (form.first_name && form.last_name);
    // AI-Consent ist nur Pflicht, wenn IRGENDEIN contact_form-Block auf den
    // Pages ai_consent_text gesetzt hat. Wir checken das einmal hier statt
    // in jedem BlockRenderer einzeln.
    const requiresAiConsent = pages.some((p) =>
      p.blocks.some((b) =>
        b.type === "contact_form" &&
        typeof b.content.ai_consent_text === "string" &&
        (b.content.ai_consent_text as string).trim().length > 0,
      ),
    );
    console.log("[funnel] handleSubmit called", { hasName, email: form.email, consent, aiConsent, requiresAiConsent, submitted });
    if (!hasName || !form.email) { console.log("[funnel] missing name or email"); return; }
    if (!consent) { console.log("[funnel] consent not given"); return; }
    if (requiresAiConsent && !aiConsent) { console.log("[funnel] ai consent not given"); return; }
    if (submitted && !isRetry) { console.log("[funnel] already submitted"); return; }
    setSubmitting(true);
    setSubmitError(null);

    // Upload CV (best-effort; failures don't block submission)
    let cv_url: string | null = null;
    if (cvFile && !isRetry) {
      try {
        const fd = new FormData();
        fd.append("file", cvFile);
        fd.append("funnel_id", funnel.id);
        const res = await fetch("/api/upload-cv", { method: "POST", body: fd });
        if (res.ok) {
          const json = await res.json();
          cv_url = json.url ?? null;
        }
      } catch { /* best-effort */ }
    }

    const extraFieldLabels: Record<string, string> = {
      linkedin: "LinkedIn", current_job: "Aktueller Jobtitel", current_employer: "Aktueller Arbeitgeber",
      start_date: "Starttermin", salary: "Gehaltsvorstellung", experience_years: "Berufserfahrung (Jahre)",
      education: "Ausbildung", drivers_license: "Führerschein", travel: "Reisebereitschaft",
      relocate: "Umzugsbereitschaft", skills: "Skills", languages: "Sprachen",
      portfolio: "Portfolio", source: "Gefunden über", position_interest: "Positionsinteresse",
    };
    const extraAnswers: Record<string, string[]> = {};
    for (const [k, label] of Object.entries(extraFieldLabels)) {
      if (form[k]) extraAnswers[label] = [form[k]];
    }
    const fullName = form.name || [form.first_name, form.last_name].filter(Boolean).join(" ");

    // /api/apply must succeed before we advance to thank-you. Otherwise the
    // user thinks the lead landed but it never did.
    let applyJson: { success?: boolean; application_id?: string; sales_lead_id?: string; call?: CallInfo | null } | null = null;
    try {
      const r = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          funnel_id: funnel.id,
          job_id: funnel.job_id,
          sales_program_id: funnel.sales_program_id,
          name: fullName,
          email: form.email,
          phone: form.phone || null,
          city: form.city || null,
          cv_url,
          cv_file_name: cvFile?.name ?? null,
          answers: { ...answers, ...extraAnswers },
          consent_given: consent,
          ai_consent_given: aiConsent,
        }),
      });
      console.log("[funnel] apply response:", r.status);
      if (!r.ok) {
        const body = await r.text().catch(() => "");
        console.error("[funnel] apply failed:", r.status, body);
        let serverMsg = "";
        try { serverMsg = JSON.parse(body).error ?? ""; } catch { /* not json */ }
        setSubmitError(serverMsg || `${t(funnel.language, "submit_failed_prefix")} (Status ${r.status}). ${t(funnel.language, "submit_retry")}`);
        setSubmitting(false);
        return;
      }
      applyJson = await r.json();
    } catch (err) {
      console.error("[funnel] apply network error:", err);
      setSubmitError(t(funnel.language, "network_failed"));
      setSubmitting(false);
      return;
    }

    // Success → advance to thank-you, then fire pixel/CV-analyse asynchronously.
    setSubmitted(true);
    setSubmitting(false);
    setCall(applyJson?.call ?? null);
    if (isRetry) return;
    // Genau eine Page weiter: zur Thank-You-Page, oder — wenn keine existiert —
    // über das Ende hinaus zum Fallback-Danke unten.
    setPageIdx((i) => i + 1);
    containerRef.current?.scrollTo({ top: 0 });

    // Analytics: Submit-Event tracken
    void fetch("/api/funnels/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        funnel_id: funnel.id,
        event_type: "submit",
        page_order: pages.length,
      }),
    }).catch(() => {});

    if (typeof window !== "undefined" && (window as Window & { fbq?: (...args: unknown[]) => void }).fbq) {
      const fbq = (window as Window & { fbq?: (...args: unknown[]) => void }).fbq!;
      fbq("track", "Lead");
      fbq("track", "CompleteRegistration");
    }
    fbAppEvent('fb_mobile_complete_registration', null, { fb_registration_method: 'funnel' });

  }

  if (call && call.state !== "started") {
    const failed = call.state === "failed";
    return (
      <Screen color={color} textColor={textColor} branding={branding}>
        <div role="status" aria-live="polite" className="flex flex-col items-center text-center px-6 py-16">
          {call.state === "starting" ? (
            <div className="w-14 h-14 rounded-full border-4 border-gray-200 animate-spin mb-5" style={{ borderTopColor: color }} />
          ) : (
            <div className="w-14 h-14 rounded-full flex items-center justify-center mb-5 bg-red-50 text-red-600 text-2xl font-bold">!</div>
          )}
          <h2 className="text-lg font-black text-gray-900 mb-2">{t(funnel.language, `call_${call.state}_heading`)}</h2>
          <p className="text-sm text-gray-600 leading-relaxed max-w-sm">{t(funnel.language, `call_${call.state}_text`)}</p>
          {submitError && <p className="mt-4 text-sm text-red-700">{submitError}</p>}
          {failed && (
            <button
              onClick={() => void submit(true)}
              disabled={submitting}
              className="mt-6 px-6 py-3 font-black text-sm rounded-2xl transition-all active:scale-95 disabled:opacity-50"
              style={{ background: color, color: textColor }}
            >
              {submitting ? t(funnel.language, "sending") : t(funnel.language, "call_retry")}
            </button>
          )}
        </div>
      </Screen>
    );
  }

  if (!currentPage) {
    // Wenn funnel.thank_you_text gepflegt ist → den nehmen (Operator-Control).
    // Sonst neutraler Default-Text der für Recruiting + Sales + alles passt.
    const fallbackMessage =
      funnel.thank_you_text?.trim() ||
      t(funnel.language, "thank_you_fallback");
    return (
      <Screen color={color} textColor={textColor} branding={branding}>
        <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
          <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ background: color }}>
            <span className="text-2xl font-bold" style={{ color: textColor }}>✓</span>
          </div>
          <h2 className="text-lg font-black text-gray-900 mb-2">{t(funnel.language, "thank_you_heading")}</h2>
          <p className="text-sm text-gray-500 whitespace-pre-line">{fallbackMessage}</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen color={color} textColor={textColor} branding={branding}>
      {/* Test-mode banner: visible warning so submissions don't get mistaken for real leads. */}
      {testMode && (
        <div className="w-full bg-amber-100 border-b border-amber-300 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-900 flex-shrink-0">
          🧪 {t(funnel.language, "test_mode")}
        </div>
      )}

      {/* Progress bar */}
      {pages.length > 1 && (
        <div className="w-full h-1 bg-gray-100 flex-shrink-0">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${((pageIdx + 1) / pages.length) * 100}%`, background: color }}
          />
        </div>
      )}

      <div ref={containerRef} className="flex-1 overflow-y-auto">
        {currentPage.blocks.map((block) => renderBlock(block, {
          color, textColor, branding, language: (funnel.language ?? "de").toLowerCase(),
          answers, answerKey, toggleChoice,
          advance, form, setForm, consent, setConsent, aiConsent, setAiConsent,
          consentText: funnel.consent_text,
          cvFile, setCvFile, submitting, handleSubmit, submitted, submitError,
        }))}
      </div>
    </Screen>
  );
}

// ─── Screen wrapper ───────────────────────────────────────────────────────────

function Screen({ children, color, textColor, branding }: {
  children: React.ReactNode; color: string; textColor: string; branding: FunnelBranding;
}) {
  return (
    <div className="min-h-screen flex items-start justify-center py-0 sm:py-8 px-0 sm:px-4"
      style={{ background: branding.bg_gradient ?? branding.bg_color ?? "#f9fafb" }}>
      <div className="w-full sm:rounded-3xl sm:shadow-xl overflow-hidden flex flex-col min-h-screen sm:min-h-0"
        style={{ fontFamily: (fontFamilyMap[branding.font_pair ?? "default"] ?? fontFamilyMap.default).body, maxWidth: branding.content_width ?? "520px", background: branding.bg_gradient || branding.bg_color ? "transparent" : "white" }}>
        {branding.logo_url && (
          <div className="px-5 pt-4 pb-2 flex justify-center flex-shrink-0">
            <img src={branding.logo_url} alt="Logo" className="h-8 object-contain" />
          </div>
        )}
        {children}
        <div className="flex-shrink-0 py-3 text-center">
          {/* DSGVO: Datenschutz-/Impressum-Link. Platform-Default landet IMMER
              auf neuronic-automation.ai (Art. 13 Info-Pflicht erfüllt). Pro
              Funnel kann Operator via branding.privacy_policy_url einen anderen
              Link setzen (z.B. Kunden-eigene Datenschutzerklärung). Auch
              überschreibbar via env NEXT_PUBLIC_PRIVACY_POLICY_URL. */}
          {(() => {
            const defaultPrivacy = process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL
              || "https://www.neuronic-automation.ai/datenschutz";
            const defaultImprint = process.env.NEXT_PUBLIC_IMPRINT_URL || "";
            const privacyUrl = (branding.privacy_policy_url ?? "").trim() || defaultPrivacy;
            const imprintUrl = (branding.imprint_url ?? "").trim() || defaultImprint;
            if (!privacyUrl && !imprintUrl) return null;
            return (
              <div className="flex items-center justify-center gap-3 mb-1.5">
                {privacyUrl && (
                  <a href={privacyUrl} target="_blank" rel="noopener noreferrer"
                    className="text-[10px] text-gray-400 underline hover:text-gray-600">
                    Datenschutz
                  </a>
                )}
                {privacyUrl && imprintUrl && (
                  <span className="text-[10px] text-gray-300">·</span>
                )}
                {imprintUrl && (
                  <a href={imprintUrl} target="_blank" rel="noopener noreferrer"
                    className="text-[10px] text-gray-400 underline hover:text-gray-600">
                    Impressum
                  </a>
                )}
              </div>
            );
          })()}
          <span className="text-[9px] text-gray-300">Powered by Neuronic</span>
        </div>
      </div>
    </div>
  );
}

// ─── Reusable Contact-Form Field Row ────────────────────────────────────────
// MUSS auf Modul-Scope leben — wäre die Komponente innerhalb BlockRenderer
// definiert, hätte sie bei jedem Re-Render eine neue Function-Identity und
// React würde das <input> bei jedem Keystroke unmounten/remounten (Fokus-Verlust).
// Browser-Autofill braucht name + autoComplete. Ohne die merkt sich der
// Browser nicht was der User schon mal eingegeben hat (kein Tel/Email-
// Vorschlag bei nächstem Besuch). Mapping pro fieldKey nach WHATWG-Spec.
const AUTOCOMPLETE_MAP: Record<string, string> = {
  name: "name",
  first_name: "given-name",
  last_name: "family-name",
  email: "email",
  phone: "tel",
  city: "address-level2",
  linkedin: "url",
  portfolio: "url",
  current_employer: "organization",
  current_job: "organization-title",
};

function FieldRow({
  emoji, placeholder, fieldKey, type = "text", form, onFormChange,
}: {
  emoji: string; placeholder: string; fieldKey: string; type?: string;
  form: Record<string, string>; onFormChange: (patch: Record<string, string>) => void;
}) {
  return (
    <div className="flex items-center gap-3 border-2 border-gray-200 rounded-2xl px-4 py-3">
      <span className="text-lg flex-shrink-0">{emoji}</span>
      <input
        type={type}
        name={fieldKey}
        autoComplete={AUTOCOMPLETE_MAP[fieldKey] ?? "on"}
        value={form[fieldKey] ?? ""}
        onChange={(e) => onFormChange({ [fieldKey]: e.target.value })}
        placeholder={placeholder}
        className="flex-1 text-sm text-gray-900 placeholder:text-gray-400 outline-none bg-transparent"
      />
    </div>
  );
}

// ─── Block Renderer ───────────────────────────────────────────────────────────

function BlockRenderer({
  block, color, textColor, branding, language, answers, onToggleChoice, onAdvance,
  form, onFormChange, consent, onConsentChange, aiConsent, onAiConsentChange, consentText,
  cvFile, onCvChange, submitting, onSubmit, submitted, submitError,
}: {
  block: Block; color: string; textColor: string; branding: FunnelBranding;
  language: string;
  answers: string[]; onToggleChoice: (value: string, sel: "single" | "multiple") => void;
  onAdvance: () => void;
  form: Record<string, string>;
  onFormChange: (patch: Record<string, string>) => void;
  consent: boolean; onConsentChange: (v: boolean) => void;
  aiConsent: boolean; onAiConsentChange: (v: boolean) => void;
  consentText: string | null;
  cvFile: File | null; onCvChange: (f: File | null) => void;
  submitting: boolean; onSubmit: () => Promise<void>; submitted: boolean;
  submitError: string | null;
}) {
  const c = block.content;

  // ── PROFILE HEADER ──
  if (block.type === "profile_header") {
    return (
      <div className="flex flex-col items-center text-center px-6 pt-8 pb-6">
        {c.image_url ? (
          <img src={c.image_url} className="w-16 h-16 rounded-full object-cover mb-3 border-4 border-white shadow-md" alt="" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-gray-100 mb-3 flex items-center justify-center border-4 border-white shadow-md">
            <span className="text-2xl text-gray-300">👤</span>
          </div>
        )}
        {(c.name || c.title_text) && (
          <div className="mb-3">
            {c.name && <div className="font-bold" style={{ fontSize: sizeMap[(c.name_size as string) ?? "md"], color: (c.name_color as string) || "#111827" }}>{c.name}</div>}
            {c.title_text && <div style={{ fontSize: sizeMap[(c.title_size as string) ?? "sm"], color: (c.title_color as string) || color }}>{c.title_text}</div>}
          </div>
        )}
        <h1 className="font-black leading-tight mb-2" style={{ fontSize: (c.headline_font_size as number) ? `${c.headline_font_size}px` : headlineSizeMap[(c.headline_size as string) ?? "lg"], color: (c.headline_color as string) || "#111827", textAlign: ((c.headline_align as string) ?? "center") as "left" | "center" | "right", ...((c.headline_font as string) ? { fontFamily: fontVarMap[c.headline_font as string] } : {}) }}>{renderTextWithIcons((c.headline as string) ?? "")}</h1>
        {c.subtext && <p className="mb-5 leading-relaxed" style={{ fontSize: (c.subtext_font_size as number) ? `${c.subtext_font_size}px` : sizeMap[(c.subtext_size as string) ?? "md"], color: (c.subtext_color as string) || "#6B7280", textAlign: ((c.subtext_align as string) ?? "center") as "left" | "center" | "right", ...((c.subtext_font as string) ? { fontFamily: fontVarMap[c.subtext_font as string] } : {}) }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
        <button onClick={onAdvance} className="w-full py-4 font-black text-sm shadow-sm active:scale-95 transition-transform"
          style={{ background: (c.btn_bg as string) || color, color: (c.btn_color as string) || textColor, borderRadius: (c.btn_radius as number) != null ? `${c.btn_radius}px` : "16px" }}>
          {renderTextWithIcons((c.cta_text as string) || "Jetzt bewerben →")}
        </button>
      </div>
    );
  }

  // ── WELCOME ──
  if (block.type === "welcome") {
    return (
      <div className="flex flex-col items-center text-center px-6 py-10">
        <div className="text-5xl mb-4">{c.emoji || "👋"}</div>
        <h2 className="font-black mb-3" style={{ fontSize: headlineSizeMap[c.headline_size ?? "lg"], color: c.headline_color || "#111827", textAlign: (c.headline_align ?? "center") as "left" | "center" | "right" }}>{renderTextWithIcons((c.headline as string) ?? "")}</h2>
        {c.subtext && <p className="leading-relaxed mb-6" style={{ fontSize: sizeMap[c.subtext_size ?? "md"], color: c.subtext_color || "#6B7280", textAlign: (c.subtext_align ?? "center") as "left" | "center" | "right" }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
        <button onClick={onAdvance} className="w-full py-4 font-black text-sm"
          style={{ background: (c.btn_bg as string) || color, color: (c.btn_color as string) || textColor, borderRadius: (c.btn_radius as number) != null ? `${c.btn_radius}px` : "16px" }}>
          Weiter →
        </button>
      </div>
    );
  }

  // ── MULTIPLE CHOICE ──
  if (block.type === "multiple_choice") {
    const sel = c.selection ?? "single";
    const hasSelection = answers.length > 0;
    return (
      <div className="px-5 py-6">
        <h2 className="font-black mb-1" style={{ ...headlineStyle(c, "question", { lineHeight: 1.2 }) }}>{renderTextWithIcons((c.question as string) || "Frage")}</h2>
        {sel === "multiple" && <p className="text-xs text-gray-400 mb-3">Mehrere Antworten möglich</p>}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            return (
              <button
                key={item.id}
                onClick={() => onToggleChoice(item.value, sel)}
                className="flex items-center gap-2.5 rounded-2xl px-3 py-3.5 border-2 text-left transition-all active:scale-95"
                style={{ borderColor: selected ? color : "#E5E7EB", background: selected ? color + "15" : "white" }}
              >
                <span className="material-symbols-outlined text-base" style={{ color: selected ? color : "#9CA3AF" }}>{item.icon || "check"}</span>
                <span style={{ ...tileLabelStyle(null, c, { color: "#111827", align: "left", lineHeight: 1.2 }), fontWeight: 600 }}>{item.label}</span>
              </button>
            );
          })}
        </div>
        {(sel === "single" ? hasSelection : true) && (
          <button
            onClick={onAdvance}
            className="w-full py-4 font-black text-sm transition-all active:scale-95"
            style={{ background: hasSelection ? ((c.btn_bg as string) || color) : "#F3F4F6", color: hasSelection ? ((c.btn_color as string) || textColor) : "#9CA3AF", borderRadius: (c.btn_radius as number) != null ? `${c.btn_radius}px` : "16px" }}
          >
            {renderTextWithIcons((c.cta as string) || "Weiter →")}
          </button>
        )}
      </div>
    );
  }

  // ── IMAGE CHOICE ──
  if (block.type === "image_choice") {
    return (
      <div className="px-5 py-6">
        <h2 className="font-black mb-3" style={{ ...headlineStyle(c, "question", { lineHeight: 1.2 }) }}>{renderTextWithIcons((c.question as string) || "Frage")}</h2>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            const bar = resolveBar(item, c);
            const widthInset = (100 - bar.width) / 2;
            return (
              <button
                key={item.id}
                onClick={() => { onToggleChoice(item.value, "single"); setTimeout(onAdvance, 300); }}
                className="relative rounded-2xl overflow-hidden border-3 transition-all active:scale-95"
                style={{ aspectRatio: "1", border: `3px solid ${selected ? color : "transparent"}` }}
              >
                {item.image_url ? (
                  <img src={item.image_url} className="w-full h-full object-cover" alt={item.label} />
                ) : (
                  <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                    <span className="text-3xl text-gray-300">🖼</span>
                  </div>
                )}
                <div
                  className="absolute bottom-0 flex items-center justify-center"
                  style={{
                    left: `${widthInset}%`,
                    right: `${widthInset}%`,
                    background: hexToRgba(bar.bgColor ?? color, bar.opacity),
                    paddingTop: `${bar.padY}px`,
                    paddingBottom: `${bar.padY}px`,
                    paddingLeft: `${bar.padX}px`,
                    paddingRight: `${bar.padX}px`,
                    borderRadius: `${bar.radius}px`,
                    ...(bar.height != null ? { height: `${bar.height}px` } : {}),
                  }}
                >
                  <span style={{ ...tileLabelStyle(item, c, { color: textColor, align: "center", lineHeight: 1.15 }), fontWeight: "bold", display: "block", width: "100%" }}>{item.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── LIST CHOICE ──
  if (block.type === "list_choice") {
    return (
      <div className="px-5 py-6">
        <h2 className="font-black mb-3" style={{ ...headlineStyle(c, "question", { lineHeight: 1.2 }) }}>{renderTextWithIcons((c.question as string) || "Frage")}</h2>
        <div className="space-y-2">
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            return (
              <button
                key={item.id}
                onClick={() => { onToggleChoice(item.value, "single"); setTimeout(onAdvance, 300); }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 transition-all active:scale-95 text-left"
                style={{ background: selected ? color : "#F3F4F6", color: selected ? textColor : "#111827" }}
              >
                <span className="material-symbols-outlined text-base" style={{ color: selected ? textColor : "#9CA3AF" }}>{item.icon || "arrow_right"}</span>
                <span className="text-sm font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── CONTACT FORM ──
  if (block.type === "contact_form") {
    const nameValid = c.show_name_split ? (form.first_name && form.last_name) : form.name;
    // ai_consent_text aktiviert eine zweite Pflicht-Checkbox für die KI-Anruf-
    // Einwilligung (EU AI Act Art. 50 / DSGVO). Wenn das Feld leer ist, wird
    // weder die Checkbox angezeigt noch die Validierung erweitert.
    const aiConsentText = typeof c.ai_consent_text === "string" ? c.ai_consent_text.trim() : "";
    const aiConsentRequired = aiConsentText.length > 0;
    const isValid = nameValid && form.email && consent && (aiConsentRequired ? aiConsent : true);
    return (
      <div className="px-5 py-6">
        <h2 className="font-black mb-4" style={{ ...headlineStyle(c, "headline", { lineHeight: 1.2 }) }}>{renderTextWithIcons((c.headline as string) || "Deine Kontaktdaten")}</h2>
        <div className="space-y-3 mb-4">
          {c.show_name_split ? (
            <>
              <FieldRow emoji="👤" placeholder="Vorname" fieldKey="first_name" form={form} onFormChange={onFormChange} />
              <FieldRow emoji="👤" placeholder="Nachname" fieldKey="last_name" form={form} onFormChange={onFormChange} />
            </>
          ) : (
            <FieldRow emoji="👋" placeholder="Vollständiger Name" fieldKey="name" form={form} onFormChange={onFormChange} />
          )}
          <FieldRow emoji="📧" placeholder="E-Mail Adresse" fieldKey="email" type="email" form={form} onFormChange={onFormChange} />
          <FieldRow emoji="📱" placeholder="Telefonnummer" fieldKey="phone" type="tel" form={form} onFormChange={onFormChange} />
          {(c.show_city as boolean) && <FieldRow emoji="📍" placeholder="Deine Stadt" fieldKey="city" form={form} onFormChange={onFormChange} />}
          {(c.show_linkedin as boolean) && <FieldRow emoji="🔗" placeholder="LinkedIn Profil-URL" fieldKey="linkedin" type="url" form={form} onFormChange={onFormChange} />}
          {(c.show_current_job as boolean) && <FieldRow emoji="💼" placeholder="Aktueller Jobtitel" fieldKey="current_job" form={form} onFormChange={onFormChange} />}
          {(c.show_current_employer as boolean) && <FieldRow emoji="🏢" placeholder="Aktueller Arbeitgeber" fieldKey="current_employer" form={form} onFormChange={onFormChange} />}
          {(c.show_start_date as boolean) && <FieldRow emoji="📅" placeholder="Frühester Starttermin" fieldKey="start_date" type="date" form={form} onFormChange={onFormChange} />}
          {(c.show_salary as boolean) && <FieldRow emoji="💰" placeholder="Gehaltsvorstellung (z.B. 50.000 €)" fieldKey="salary" form={form} onFormChange={onFormChange} />}
          {(c.show_experience_years as boolean) && <FieldRow emoji="⏱️" placeholder="Berufserfahrung (Jahre)" fieldKey="experience_years" type="number" form={form} onFormChange={onFormChange} />}
          {(c.show_education as boolean) && <FieldRow emoji="🎓" placeholder="Ausbildung / Abschluss" fieldKey="education" form={form} onFormChange={onFormChange} />}
          {(c.show_drivers_license as boolean) && (
            <div className="flex items-center gap-3 border-2 border-gray-200 rounded-2xl px-4 py-3">
              <span className="text-lg">🚗</span>
              <select value={form.drivers_license ?? ""} onChange={(e) => onFormChange({ drivers_license: e.target.value })}
                className="flex-1 text-sm text-gray-900 outline-none bg-transparent">
                <option value="">Führerschein vorhanden?</option>
                <option value="yes">Ja</option>
                <option value="no">Nein</option>
              </select>
            </div>
          )}
          {(c.show_travel as boolean) && <FieldRow emoji="✈️" placeholder="Reisebereitschaft (z.B. 30%)" fieldKey="travel" form={form} onFormChange={onFormChange} />}
          {(c.show_relocate as boolean) && (
            <div className="flex items-center gap-3 border-2 border-gray-200 rounded-2xl px-4 py-3">
              <span className="text-lg">🏠</span>
              <select value={form.relocate ?? ""} onChange={(e) => onFormChange({ relocate: e.target.value })}
                className="flex-1 text-sm text-gray-900 outline-none bg-transparent">
                <option value="">Umzugsbereitschaft?</option>
                <option value="yes">Ja</option>
                <option value="no">Nein</option>
                <option value="maybe">Vielleicht</option>
              </select>
            </div>
          )}
          {(c.show_skills as boolean) && <FieldRow emoji="⚡" placeholder="Hauptkompetenzen / Skills" fieldKey="skills" form={form} onFormChange={onFormChange} />}
          {(c.show_languages as boolean) && <FieldRow emoji="🌍" placeholder="Sprachen (z.B. DE C2, EN B2)" fieldKey="languages" form={form} onFormChange={onFormChange} />}
          {(c.show_portfolio as boolean) && <FieldRow emoji="🔗" placeholder="Portfolio / Website / GitHub" fieldKey="portfolio" type="url" form={form} onFormChange={onFormChange} />}
          {(c.show_source as boolean) && <FieldRow emoji="👀" placeholder="Wie hast du uns gefunden?" fieldKey="source" form={form} onFormChange={onFormChange} />}
          {(c.show_position_interest as boolean) && <FieldRow emoji="🎯" placeholder="Interesse an Position" fieldKey="position_interest" form={form} onFormChange={onFormChange} />}
          {c.show_cv_upload && (
            <label className="flex items-center gap-3 border-2 border-dashed border-gray-200 rounded-2xl px-4 py-3 cursor-pointer hover:border-gray-300 transition-colors">
              <span className="text-lg">📎</span>
              <div className="flex-1">
                {cvFile ? (
                  <span className="text-sm text-gray-900 font-medium">{cvFile.name}</span>
                ) : (
                  <>
                    <div className="text-sm text-gray-500 font-medium">Lebenslauf hochladen (optional)</div>
                    <div className="text-xs text-gray-400">max. 5MB · PDF, DOCX, JPG, PNG</div>
                  </>
                )}
              </div>
              <input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png" className="hidden" onChange={(e) => onCvChange(e.target.files?.[0] ?? null)} />
            </label>
          )}
        </div>
        {/* Consent */}
        <button
          onClick={() => onConsentChange(!consent)}
          className="flex items-start gap-3 text-left w-full mb-5"
        >
          <div
            className="w-5 h-5 rounded-md border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-all"
            style={{ borderColor: consent ? color : "#D1D5DB", background: consent ? color : "white" }}
          >
            {consent && <span className="text-white text-xs font-black">✓</span>}
          </div>
          <span style={vtileTextStyle(c, "consent", { color: "#6B7280", align: "left", lineHeight: 1.5 })}>
            {renderTextWithLinks((c.consent_text as string) || consentText || "Ich stimme der Datenschutzerklärung zu und erkläre mich einverstanden, dass meine Daten zur Bearbeitung meiner Bewerbung verwendet werden.")}
          </span>
        </button>
        {/* AI-Consent — zweite Checkbox, sichtbar nur wenn block.content.ai_consent_text gepflegt.
            Style-Key "ai_consent" — der Operator kann Size/Color/Align separat
            vom Standard-Datenschutz-Consent über den Editor setzen. */}
        {aiConsentRequired && (
          <button
            onClick={() => onAiConsentChange(!aiConsent)}
            className="flex items-start gap-3 text-left w-full mb-5"
          >
            <div
              className="w-5 h-5 rounded-md border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-all"
              style={{ borderColor: aiConsent ? color : "#D1D5DB", background: aiConsent ? color : "white" }}
            >
              {aiConsent && <span className="text-white text-xs font-black">✓</span>}
            </div>
            <span style={vtileTextStyle(c, "ai_consent", { color: "#6B7280", align: "left", lineHeight: 1.5 })}>
              {renderTextWithLinks(aiConsentText)}
            </span>
          </button>
        )}
        {!isValid && (form.name || form.email) && (
          <p className="text-xs text-red-500 mb-3 text-center">
            {!form.name
              ? t(language, "name_missing")
              : !form.email
                ? t(language, "email_missing")
                : !consent
                  ? t(language, "consent_missing")
                  : t(language, "ai_consent_missing")}
          </p>
        )}
        {submitError && (
          <div className="mb-3 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700 leading-relaxed">
            {submitError}
          </div>
        )}
        <button
          onClick={onSubmit}
          disabled={!isValid || submitting}
          className="w-full py-4 font-black text-sm transition-all active:scale-95 disabled:opacity-50"
          style={{ background: (c.btn_bg as string) || color, color: (c.btn_color as string) || textColor, borderRadius: (c.btn_radius as number) != null ? `${c.btn_radius}px` : "16px" }}
        >
          {submitting ? t(language, "sending") : c.cta_text || t(language, "submit_default")}
        </button>
      </div>
    );
  }

  // ── TEXT ──
  if (block.type === "text") {
    return (
      <div className="px-5 py-3">
        <p className={`leading-relaxed ${c.bold ? "font-bold" : ""}`}
          style={{
            fontSize: (c.text_font_size as number) ? `${c.text_font_size}px` : sizeMap[(c.text_size as string) ?? (c.size as string) ?? "md"],
            color: (c.text_color as string) || (c.color as string) || "#374151",
            textAlign: ((c.text_align as string) || (c.align as string) || "left") as "left" | "center" | "right",
            ...((c.text_font as string) ? { fontFamily: fontVarMap[c.text_font as string] } : {}),
          }}>
          {renderTextWithIcons((c.content as string) ?? "")}
        </p>
      </div>
    );
  }

  // ── BUTTON ──
  if (block.type === "button") {
    const customWidth = c.btn_width as string | undefined;
    const customPadding = c.btn_padding as number | undefined;
    return (
      <div className="px-5 py-3">
        <button
          onClick={onAdvance}
          className={`font-black text-sm transition-all active:scale-95 ${customWidth ? "" : "w-full"} ${customPadding != null ? "" : "py-4"}`}
          style={{
            ...(c.style === "outline"
              ? { border: `2px solid ${color}`, color: (c.btn_color as string) || color, background: (c.btn_bg as string) || "transparent" }
              : { background: (c.btn_bg as string) || color, color: (c.btn_color as string) || textColor }),
            borderRadius: (c.btn_radius as number) != null ? `${c.btn_radius}px` : "16px",
            ...(customWidth ? { width: cssVal(customWidth, undefined) } : {}),
            ...(customPadding != null ? { padding: `${customPadding}px` } : {}),
          }}
        >
          {renderTextWithIcons((c.label as string) || "Weiter →")}
        </button>
      </div>
    );
  }

  // ── IMAGE ──
  if (block.type === "image" && c.url) {
    // full_bleed: kein Padding rundherum, keine abgerundeten Ecken → echte
    // randlose Full-Width-Optik (Hero-Image-Style). Default-Verhalten (false)
    // bleibt mit Padding + optional rounded.
    const fullBleed = c.full_bleed === true;
    return (
      <div className={fullBleed ? "" : "px-5 py-3"}>
        <img src={c.url as string} alt={(c.alt as string) ?? ""} className={`${c.rounded && !fullBleed ? "rounded-2xl" : ""}`}
          style={{
            width: (c.img_width as string) || "100%",
            height: (c.img_height as string) || "auto",
            maxWidth: (c.img_max_width as string) || "100%",
            objectFit: ((c.img_fit as string) || "cover") as "cover" | "contain" | "fill" | "none",
            margin: "0 auto", display: "block",
          }} />
      </div>
    );
  }

  // ── VIDEO ──
  if (block.type === "video" && c.video_url) {
    const { provider, embed_url } = parseVideoUrl(c.video_url as string);
    const aspect = (c.video_aspect as string) ?? "16/9";
    const aspectClass =
      aspect === "1/1" ? "aspect-square" :
      aspect === "9/16" ? "aspect-[9/16]" :
      aspect === "4/3" ? "aspect-[4/3]" :
      "aspect-video";
    return (
      <div className="px-5 py-3">
        <div
          className={`${aspectClass} w-full overflow-hidden rounded-2xl bg-black`}
          style={{ maxWidth: (c.video_max_width as string) || "100%", margin: "0 auto" }}
        >
          {provider === "direct" ? (
            <video src={embed_url} controls className="w-full h-full" />
          ) : (
            <iframe
              src={embed_url}
              className="w-full h-full"
              allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              loading="lazy"
            />
          )}
        </div>
      </div>
    );
  }

  // ── DIVIDER ──
  if (block.type === "divider") {
    return (
      <div className={`px-5 ${c.spacing === "lg" ? "py-6" : c.spacing === "sm" ? "py-2" : "py-4"}`}>
        <div className="w-full h-px bg-gray-100" />
      </div>
    );
  }

  // ── RATING ──
  if (block.type === "rating") {
    return (
      <div className="px-5 py-3 text-center">
        <div className="flex justify-center gap-1 mb-1">
          {Array.from({ length: c.stars ?? 5 }).map((_, i) => (
            <span key={i} className="text-lg" style={{ color }}>★</span>
          ))}
        </div>
        <div className="text-xs text-gray-500">
          {c.count && <span className="font-bold text-gray-900">{c.count} von </span>}
          {c.source_text}
        </div>
      </div>
    );
  }

  // ── LOADING SCREEN ──
  if (block.type === "loading_screen") {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center px-6">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: color + "20" }}>
          <span className="material-symbols-outlined text-2xl animate-spin" style={{ color }}>progress_activity</span>
        </div>
        <h2 className="font-black text-lg mb-2" style={{ color: c.headline_color || "#111827" }}>{c.headline || "Einen Moment…"}</h2>
        {c.subtext && <p className="text-sm" style={{ color: c.subtext_color || "#6B7280" }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
      </div>
    );
  }

  // ── THANK YOU ──
  if (block.type === "thank_you") {
    const kickerStyle = vtileTextStyle(c, "kicker", { color, align: "center", lineHeight: 1.2 });
    const headlineStyleObj: React.CSSProperties = {
      fontSize: (c.headline_font_size as number) ? `${c.headline_font_size}px` : headlineSizeMap[(c.headline_size as string) ?? "md"],
      color: (c.headline_color as string) || "#111827",
      textAlign: ((c.headline_align as string) || "center") as "left" | "center" | "right",
      ...((c.headline_font as string) ? { fontFamily: fontVarMap[c.headline_font as string] } : {}),
      ...((c.headline_line_height as number) != null ? { lineHeight: c.headline_line_height as number } : { lineHeight: 1.1 }),
    };
    const subtextStyle = vtileTextStyle(c, "subtext", { color: "#6B7280", align: "center", lineHeight: 1.5 });
    return (
      <div className="flex flex-col items-center text-center py-16 px-6">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: color }}>
          <span className="font-black text-2xl" style={{ color: textColor }}>✓</span>
        </div>
        <p className="mb-2" style={{ ...kickerStyle, fontWeight: 700 }}>{(c.kicker_text as string) || "Großartige Neuigkeiten!"}</p>
        <h2 className="font-black mb-3" style={headlineStyleObj}>{(c.headline as string) || "Vielen Dank!"}</h2>
        {c.subtext && <p style={subtextStyle}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
      </div>
    );
  }

  // ── FREE TEXT ──
  if (block.type === "free_text") {
    const curAnswer = answers[0] ?? "";
    const isRequired = (c.is_required as boolean) ?? true;
    return (
      <div className="px-5 py-6" style={(c.block_gap as number) != null ? { display: "flex", flexDirection: "column", gap: `${c.block_gap}px` } : undefined}>
        <h2 className="font-black" style={{ ...headlineStyle(c, "question", { lineHeight: 1.2 }) }}>{renderTextWithIcons((c.question as string) || "Frage")}</h2>
        <textarea
          value={curAnswer}
          onChange={(e) => onToggleChoice(e.target.value, "single")}
          rows={4}
          placeholder={(c.placeholder as string) || "Deine Antwort hier…"}
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-300 transition-colors resize-none"
          style={{
            minHeight: cssVal((c.textarea_field_height as string), undefined),
            width: cssVal((c.textarea_field_width as string), undefined),
            ...((c.textarea_field_padding as number) != null ? { padding: `${c.textarea_field_padding}px` } : {}),
            ...((c.textarea_field_radius as number) != null ? { borderRadius: `${c.textarea_field_radius}px` } : {}),
            ...((c.textarea_field_bg as string) ? { background: c.textarea_field_bg as string, borderColor: "transparent" } : {}),
          }}
        />
        <button
          onClick={onAdvance}
          disabled={isRequired && !curAnswer.trim()}
          className="w-full py-4 font-black text-sm transition-all active:scale-95 disabled:opacity-40"
          style={{
            background: (c.btn_bg as string) || color,
            color: (c.btn_color as string) || textColor,
            borderRadius: (c.btn_radius as number) != null ? `${c.btn_radius}px` : "16px",
            fontSize: (c.btn_font_size as number) ? `${c.btn_font_size}px` : undefined,
          }}
        >
          {renderTextWithIcons((c.cta as string) || "Weiter →")}
        </button>
      </div>
    );
  }

  // ── ICON CARDS ──
  if (block.type === "icon_cards") {
    const cols = (c.card_columns as string) === "1" ? "grid-cols-1" : "grid-cols-2";
    return (
      <div className="px-5 py-6">
        <h2 className="font-black mb-4" style={{ ...headlineStyle(c, "question", { align: "center", lineHeight: 1.2 }) }}>{renderTextWithIcons((c.question as string) || "Frage")}</h2>
        <div className={`grid gap-3 ${cols}`}>
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            return (
              <button key={item.id}
                onClick={() => { onToggleChoice(item.value, "single"); setTimeout(onAdvance, 300); }}
                className={`flex flex-col items-center justify-center rounded-2xl py-6 px-4 text-center transition-all active:scale-95 ${selected ? "ring-2 ring-offset-2 ring-gray-900" : ""}`}
                style={{ background: (c.card_bg as string) || color, minHeight: 100 }}>
                <span className="material-symbols-outlined text-4xl mb-2" style={{ color: (c.card_icon_color as string) || "#ffffff", fontVariationSettings: "'FILL' 1" }}>{item.icon || "check"}</span>
                <span className="text-sm font-black" style={{ color: (c.card_icon_color as string) || "#ffffff" }}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── VERTICAL TILES ──
  if (block.type === "vertical_tiles") {
    const showImg = (c.show_vtile_image as boolean) ?? true;
    const height = (c.vtile_height as number | undefined) ?? 88;
    const width = (c.vtile_width as string) || "100%";
    const padding = (c.vtile_padding as number | undefined) ?? 16;
    const radius = (c.vtile_radius as number | undefined) ?? 16;
    const bg = (c.vtile_bg as string) || "#ffffff";
    const borderColor = (c.vtile_border as string) || "#E5E7EB";
    const labelColor = (c.vtile_label_color as string) || "#111827";
    const imgSize = (c.vtile_image_size as number | undefined) ?? 48;
    const tileShadow = (c.vtile_shadow as string | undefined) ?? "none";
    const labelStyle = vtileTextStyle(c, "vtile_label", { color: "#111827", align: "left", lineHeight: 1.2 });
    const sublabelStyle = vtileTextStyle(c, "vtile_sublabel", { color: "#6B7280", align: "left", lineHeight: 1.2 });
    return (
      <div className="px-5 py-6">
        <h2 className="font-black mb-4" style={{ ...headlineStyle(c, "question", { lineHeight: 1.2 }) }}>{renderTextWithIcons((c.question as string) || "Frage")}</h2>
        <div className="flex flex-col gap-3">
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (selected) return;
                  onToggleChoice(item.value, "single");
                  setTimeout(onAdvance, 300);
                }}
                className="flex items-center gap-4 mx-auto w-full transition-all active:scale-[0.98] text-left"
                style={{
                  background: bg,
                  border: `1px solid ${borderColor}`,
                  borderRadius: `${radius}px`,
                  padding: `${padding}px`,
                  minHeight: `${height}px`,
                  width,
                  maxWidth: "100%",
                  ...(tileShadow !== "none" ? { boxShadow: shadowMap[tileShadow] } : {}),
                }}
              >
                {showImg ? (
                  <div className="flex-shrink-0 rounded-xl bg-gray-100 flex items-center justify-center overflow-hidden" style={{ width: `${imgSize}px`, height: `${imgSize}px` }}>
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-2xl text-gray-400">{item.icon || "image"}</span>
                    )}
                  </div>
                ) : (
                  item.icon && (
                    <span className="material-symbols-outlined flex-shrink-0 text-2xl" style={{ color: labelColor }}>{item.icon}</span>
                  )
                )}
                <div className="flex-1 min-w-0">
                  <div className="whitespace-pre-wrap break-words" style={{ ...labelStyle, fontWeight: 700 }}>{item.label}</div>
                  {item.sublabel && <div className="whitespace-pre-wrap break-words" style={{ ...sublabelStyle, marginTop: 2 }}>{item.sublabel}</div>}
                </div>
                <span className="material-symbols-outlined text-xl flex-shrink-0" style={{ color: selected ? color : "#9CA3AF" }}>
                  {selected ? "radio_button_checked" : "radio_button_unchecked"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}
