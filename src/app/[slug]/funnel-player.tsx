"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import { parseVideoUrl } from "@/lib/video-url-parser";
import { MarketingNav } from "@/app/(marketing)/_components/marketing-nav";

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
  const sizeKey = c[`${fieldKey}_size`] as string | undefined;
  return {
    fontFamily: "var(--fh)", fontWeight: 600, letterSpacing: "-0.01em", textWrap: "balance",
    fontSize: pxSize ? `${pxSize}px` : sizeKey ? headlineSizeMap[sizeKey] : "clamp(1.5rem, 5.6vw, 1.75rem)",
    color: (c[`${fieldKey}_color`] as string) || defaults.color || "#101820",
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

type FunnelBranding = { primary_color: string; button_text_color: string; logo_url?: string; font_pair?: string; bg_color?: string; bg_gradient?: string; content_width?: string; privacy_policy_url?: string; imprint_url?: string; layout?: "ticket" | "field" | "deck"; [key: string]: unknown };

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
    step_of: "Schritt {n} von {m}",
    back: "Zurück",
    ticket_title: "Deine Anfrage",
    ticket_open: "offen",
    ticket_contact: "Kontakt",
    ticket_sent: "Anfrage übermittelt",
    ticket_saved: "Anfrage gespeichert",
    ticket_calling: "Anruf wird gestartet",
    multiple_hint: "Mehrere Antworten möglich",
    f_name: "Vollständiger Name",
    f_first_name: "Vorname",
    f_last_name: "Nachname",
    f_email: "E-Mail-Adresse",
    f_phone: "Telefonnummer",
    f_city: "Deine Stadt",
    privacy: "Datenschutz",
    imprint: "Impressum",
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
    step_of: "Step {n} of {m}",
    back: "Back",
    ticket_title: "Your request",
    ticket_open: "open",
    ticket_contact: "Contact",
    ticket_sent: "Request sent",
    ticket_saved: "Request saved",
    ticket_calling: "Starting your call",
    multiple_hint: "Choose all that apply",
    f_name: "Full name",
    f_first_name: "First name",
    f_last_name: "Last name",
    f_email: "Email address",
    f_phone: "Phone number",
    f_city: "Your city",
    privacy: "Privacy",
    imprint: "Imprint",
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

// ─── Look: Rückruf-Ticket ─────────────────────────────────────────────────────
// Neutrale Töne aus der Neuronic-Marke. Die Funnel-Farbe (primary_color) trägt
// Ticket, Auswahl und Buttons; alles andere bleibt ruhig, damit Kundenfarben
// jeder Art (Gelb, Navy, Schwarz) funktionieren.
const UI = {
  canvas: "#F5F9FA",
  surface: "#FFFFFF",
  line: "#DCE5E8",
  ink: "#101820",
  body: "#3F4B55",
  muted: "#5B6873",
  neutralBtn: "#E6EEF0",
  neutralBtnText: "#5B6873",
  danger: "#B42318",
  dangerBg: "#FEF3F2",
} as const;

// Fragen-Typen, deren Antwort ins Ticket wandert.
const QUESTION_TYPES = new Set<BlockType>(["multiple_choice", "image_choice", "list_choice", "icon_cards", "vertical_tiles", "free_text"]);

// item.icon ist im Editor frei: Material-Symbol-Name ("check") oder Emoji ("💶").
function ChoiceIcon({ icon, color, size = 22 }: { icon?: string; color: string; size?: number }) {
  if (!icon) return null;
  if (/^[a-z0-9_]+$/.test(icon)) {
    return <span aria-hidden className="material-symbols-outlined flex-shrink-0" style={{ fontSize: size, color }}>{icon}</span>;
  }
  return <span aria-hidden className="flex-shrink-0 leading-none" style={{ fontSize: size }}>{icon}</span>;
}

type TicketRow = { key: string; label: string; value: string | null };
type TicketStatus = "open" | "sent" | "saved" | "calling";

function collectQuestions(blocks: Block[], out: Block[] = []): Block[] {
  for (const b of blocks) {
    if (b.type === "box") collectQuestions((b.content.children as Block[] | undefined) ?? [], out);
    else if (QUESTION_TYPES.has(b.type)) out.push(b);
  }
  return out;
}

function Ticket({ rows, status, color, textColor, lang }: {
  rows: TicketRow[]; status: TicketStatus; color: string; textColor: string; lang: string;
}) {
  const title =
    status === "sent" ? t(lang, "ticket_sent")
    : status === "saved" ? t(lang, "ticket_saved")
    : status === "calling" ? t(lang, "ticket_calling")
    : t(lang, "ticket_title");
  return (
    <section aria-label={title} className="mx-4 sm:mx-0 my-4">
      <div className="rounded-t-[14px] rounded-b-[4px] px-[18px] pt-4 pb-3.5" style={{ background: color, color: textColor }}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] leading-tight" style={{ fontFamily: "var(--fh)", fontWeight: 600, color: textColor }}>{title}</h2>
          {status === "sent" && <span aria-hidden className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>}
          {status === "calling" && <span aria-hidden className="ticket-pulse w-2.5 h-2.5 rounded-full" style={{ background: textColor }} />}
        </div>
        <dl className="mt-3 pt-2.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-[13px] leading-snug"
          style={{ borderTop: `1px dashed color-mix(in srgb, ${textColor} 45%, transparent)` }}>
          {rows.map((r) => (
            <div key={r.key} className="contents">
              <dt className="truncate" style={{ opacity: 0.78 }}>{r.label}</dt>
              <dd className="text-right font-semibold max-w-[11rem] truncate">
                {r.value
                  ? <span key={r.value} className="ticket-in inline-block">{r.value}</span>
                  : <span style={{ opacity: 0.55, fontWeight: 400 }}>{t(lang, "ticket_open")}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div aria-hidden className="h-[2px] mx-[6px]" style={{ backgroundImage: `linear-gradient(90deg, ${color} 55%, transparent 0)`, backgroundSize: "12px 2px" }} />
    </section>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function FunnelPlayer({ funnel, pages: rawPages, heroImage = null }: { funnel: Funnel; pages: FunnelPage[]; heroImage?: string | null }) {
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

  const lang = (funnel.language ?? "de").toLowerCase();

  // ── Ticket: eine Zeile pro Frage im Funnel, plus Kontakt ──
  const questionBlocks = pages.flatMap((p) => collectQuestions(p.blocks));
  const hasContactForm = pages.some((p) => p.blocks.some((b) => b.type === "contact_form"));
  const ticketRows: TicketRow[] = questionBlocks.map((b) => {
    const picked = answers[answerKey(b)] ?? [];
    const labels = b.type === "free_text"
      ? picked.filter((v) => v.trim())
      : picked.map((v) => b.content.items?.find((it) => it.value === v)?.label ?? v);
    return { key: b.id, label: (b.content.question as string) || "–", value: labels.length ? labels.join(", ") : null };
  });
  if (hasContactForm) {
    const who = form.phone || form.name || [form.first_name, form.last_name].filter(Boolean).join(" ") || form.email;
    ticketRows.push({ key: "__contact", label: t(lang, "ticket_contact"), value: who || null });
  }
  const showTicket = questionBlocks.length > 0;

  // ── Schritte: Seiten mit Eingabe oder Inhalt, ohne Lade- und Dankesseiten ──
  const isStepPage = (p: (typeof pages)[number]) =>
    !p.blocks.some((b) => b.type === "thank_you" || b.type === "loading_screen");
  const stepPages = pages.map((p, i) => (isStepPage(p) ? i : -1)).filter((i) => i >= 0);
  const stepNo = stepPages.indexOf(pageIdx) + 1;
  const prevStep = [...stepPages].reverse().find((i) => i < pageIdx);
  const canGoBack = !submitted && stepNo > 1 && prevStep != null;
  function goBack() {
    if (prevStep == null) return;
    if (autoAdvance) clearTimeout(autoAdvance);
    setPageIdx(prevStep);
  }
  const stepLabel = stepNo > 0 && stepPages.length > 1
    ? t(lang, "step_of").replace("{n}", String(stepNo)).replace("{m}", String(stepPages.length))
    : null;

  const ticket = (status: TicketStatus) =>
    showTicket ? <Ticket rows={ticketRows} status={status} color={color} textColor={textColor} lang={lang} /> : null;

  // ── Layout: pro Funnel im Editor wählbar (branding.layout) ──
  const layout: FunnelLayout = branding.layout === "field" || branding.layout === "deck" ? branding.layout : "ticket";
  const firstStep = stepPages[0] ?? 0;
  const hasOwnImage = (bs: Block[]): boolean => bs.some((b) =>
    (b.type === "image" && !!b.content.url) || (b.type === "profile_header" && !!b.content.image_url) || b.type === "video" ||
    (b.type === "box" && hasOwnImage((b.content.children as Block[] | undefined) ?? [])));
  const firstIntro = (() => {
    const bs = pages[firstStep]?.blocks ?? [];
    const k = bs.findIndex(isInputBlock);
    return k > 0 ? bs.slice(0, k) : [];
  })();

  type FrameOpts = {
    intro: ReactNode[]; body: ReactNode; animKey: string; ticketStatus: TicketStatus | null;
    ticketAfter?: boolean; isFirst: boolean; heroAllowed: boolean; showSteps: boolean;
  };
  const frame = (o: FrameOpts) => {
    const hero = heroImage && o.heroAllowed ? heroImage : null;
    const top = (tone: "ink" | "onBrand", dashes?: boolean) => (
      <TopBar lang={lang} logo={branding.logo_url} tone={tone}
        stepLabel={o.showSteps && !dashes ? stepLabel : null}
        dashes={o.showSteps && dashes && stepPages.length > 1 ? { total: stepPages.length, current: stepNo } : null}
        color={color} onBack={canGoBack ? goBack : undefined}
        tempo={<TempoButton lang={lang} layout={layout} contentWidth={branding.content_width} inline />} />
    );
    const testBanner = testMode ? (
      <div className="w-full bg-amber-100 border-b border-amber-300 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-900">
        {t(lang, "test_mode")}
      </div>
    ) : null;

    if (layout === "field") {
      const persisted = o.intro.length === 0 && firstIntro.length > 0;
      return (
        <Screen color={color} branding={branding} lang={lang} layout={layout}>
          {testBanner}
          <div className="flex flex-col min-h-[calc(100dvh-var(--nav-h))] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)]">
            <section className="relative overflow-hidden lg:sticky lg:top-[var(--nav-h)] lg:h-[calc(100dvh-var(--nav-h))] flex flex-col" style={{ background: color, color: textColor }}>
              {hero && <img src={hero} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.42 }} />}
              <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${color} 62%, transparent) 0%, color-mix(in srgb, ${color} 88%, transparent) 55%, ${color} 100%)` }} />
              <div className="relative flex flex-col flex-1 w-full max-w-[600px] mx-auto lg:mr-0 lg:pr-10">
                {top("onBrand")}
                <div className={`on-brand ${o.intro.length ? "pt-2 pb-14" : "pb-10"} lg:flex-1 lg:flex lg:flex-col lg:justify-center lg:pb-24`}>
                  {o.intro}
                  {persisted && <div className="hidden lg:block">{firstIntro.map((b) => renderBlock(b, ctxRef))}</div>}
                </div>
              </div>
            </section>
            <section className="relative flex-1 -mt-6 lg:mt-0 rounded-t-[22px] lg:rounded-none flex flex-col"
              style={{ background: UI.surface, boxShadow: "0 -12px 32px -14px rgba(16,24,32,0.28)" }}>
              <div className="w-full max-w-[600px] mx-auto lg:mx-0 flex-1 flex flex-col pt-3 lg:pt-14 lg:px-6">
                <div aria-hidden className="w-10 h-1 rounded-full mx-auto mb-4 lg:hidden" style={{ background: UI.line }} />
                {o.showSteps && stepPages.length > 1 && (
                  <div className="px-5 mb-5">
                    <div className="h-1 rounded-full overflow-hidden" style={{ background: UI.neutralBtn }}>
                      <div className="h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${(stepNo / stepPages.length) * 100}%`, background: color }} />
                    </div>
                  </div>
                )}
                <div key={o.animKey} className="page-in flex-1">{o.body}</div>
                <FunnelFooter branding={branding} lang={lang} />
              </div>
            </section>
          </div>
        </Screen>
      );
    }

    if (layout === "deck") {
      const remaining = stepNo > 0 ? stepPages.length - stepNo : 0;
      const ghosts = Math.min(2, remaining);
      return (
        <Screen color={color} branding={branding} lang={lang} layout={layout}>
          {testBanner}
          <Column branding={branding}>
            {top("ink", true)}
            <div key={`i-${o.animKey}`} className="page-in">{o.intro}</div>
            <div className="relative isolate mx-4 sm:mx-0 mt-3" style={{ marginBottom: ghosts * 12 + 8 }}>
              {Array.from({ length: ghosts }).map((_, i) => (
                <div key={i} aria-hidden className="absolute inset-0 rounded-[18px] transition-transform duration-300"
                  style={{ background: UI.surface, border: `1px solid ${UI.line}`, transform: `translateY(${(i + 1) * 12}px) scale(${1 - (i + 1) * 0.045})`, opacity: 0.85 - i * 0.3, zIndex: -1 - i }} />
              ))}
              <div key={o.animKey} className="card-in relative rounded-[18px] overflow-hidden pb-2"
                style={{ background: UI.surface, border: `1px solid ${UI.line}`, boxShadow: "0 22px 44px -26px rgba(16,24,32,0.45)" }}>
                {hero && <img src={hero} alt="" className="w-full h-40 sm:h-48 object-cover" style={{ objectPosition: "50% 30%" }} />}
                <div className="pt-4">{o.body}</div>
              </div>
            </div>
            <FunnelFooter branding={branding} lang={lang} />
          </Column>
        </Screen>
      );
    }

    // ticket (Standard)
    return (
      <Screen color={color} branding={branding} lang={lang} layout={layout}>
        {testBanner}
        <Column branding={branding}>
          {top("ink")}
          <div key={o.animKey} className="page-in flex-1">
            {hero && (
              <div className="mx-4 sm:mx-0 mb-3 rounded-[14px] overflow-hidden" style={{ background: UI.neutralBtn }}>
                <img src={hero} alt="" className="w-full h-[136px] sm:h-[188px] object-cover" style={{ objectPosition: "50% 30%" }} />
              </div>
            )}
            {o.intro}
            {!o.ticketAfter && o.ticketStatus && ticket(o.ticketStatus)}
            {o.body}
            {o.ticketAfter && o.ticketStatus && ticket(o.ticketStatus)}
          </div>
          <FunnelFooter branding={branding} lang={lang} />
        </Column>
      </Screen>
    );
  };

  const ctxRef: RenderCtx = {
    color, textColor, branding, language: lang,
    answers, answerKey, toggleChoice,
    advance, form, setForm, consent, setConsent, aiConsent, setAiConsent,
    consentText: funnel.consent_text,
    cvFile, setCvFile, submitting, handleSubmit, submitted, submitError,
  };

  if (call && call.state !== "started") {
    const failed = call.state === "failed";
    return frame({
      intro: [], animKey: `call-${call.state}`, isFirst: false, heroAllowed: false, showSteps: false,
      ticketStatus: call.state === "starting" ? "calling" : "saved", ticketAfter: true,
      body: (
        <div role="status" aria-live="polite" className="px-5 pt-4 pb-2">
          {call.state === "starting" ? (
            <div aria-hidden className="w-11 h-11 rounded-full border-[3px] animate-spin mb-5" style={{ borderColor: UI.line, borderTopColor: color }} />
          ) : (
            <div aria-hidden className="w-11 h-11 rounded-full flex items-center justify-center mb-5" style={{ background: UI.dangerBg, color: UI.danger }}>
              <span className="material-symbols-outlined text-[24px]">{failed ? "call_end" : "block"}</span>
            </div>
          )}
          <h1 className="text-[26px] leading-[1.15] mb-2" style={{ fontFamily: "var(--fh)", fontWeight: 600, color: UI.ink }}>{t(lang, `call_${call.state}_heading`)}</h1>
          <p className="text-[15px] leading-relaxed" style={{ color: UI.body }}>{t(lang, `call_${call.state}_text`)}</p>
          {submitError && <p className="mt-4 text-sm" style={{ color: UI.danger }}>{submitError}</p>}
          {failed && (
            <PrimaryButton onClick={() => void submit(true)} disabled={submitting} color={color} textColor={textColor} className="mt-6">
              {submitting ? t(lang, "sending") : t(lang, "call_retry")}
            </PrimaryButton>
          )}
        </div>
      ),
    });
  }

  if (!currentPage) {
    // Wenn funnel.thank_you_text gepflegt ist → den nehmen (Operator-Control).
    // Sonst neutraler Default-Text der für Recruiting + Sales + alles passt.
    const fallbackMessage = funnel.thank_you_text?.trim() || t(lang, "thank_you_fallback");
    return frame({
      intro: [], animKey: "done", isFirst: false, heroAllowed: false, showSteps: false,
      ticketStatus: "sent", ticketAfter: true,
      body: (
        <div className="px-5 pt-4 pb-2">
          <h1 className="text-[28px] leading-[1.1] mb-3" style={{ fontFamily: "var(--fh)", fontWeight: 600, color: UI.ink }}>{t(lang, "thank_you_heading")}</h1>
          <p className="text-[15px] leading-relaxed whitespace-pre-line" style={{ color: UI.body }}>{fallbackMessage}</p>
        </div>
      ),
    });
  }

  const blocks = currentPage.blocks;
  const isThankYou = blocks.some((b) => b.type === "thank_you");
  const isLoading = blocks.some((b) => b.type === "loading_screen");
  // Seiten-Intro (Text, Bild, Video …) steht vor der ersten Eingabe: im
  // Ticket-Layout über dem Ticket, im Markenfeld im Farbfeld.
  const firstInput = blocks.findIndex(isInputBlock);
  const split = isThankYou || isLoading || firstInput < 0 ? 0 : firstInput;
  const isFirst = pageIdx === firstStep;
  const pageAsks = collectQuestions(blocks).length > 0 || JSON.stringify(blocks).includes("\"contact_form\"");

  return frame({
    intro: blocks.slice(0, split).map((block) => renderBlock(block, ctxRef)),
    body: <>{blocks.slice(split).map((block) => renderBlock(block, ctxRef))}</>,
    animKey: String(pageIdx),
    isFirst,
    heroAllowed: isFirst && (layout === "field" || !hasOwnImage(blocks)),
    showSteps: !isThankYou && !isLoading,
    ticketStatus: isThankYou || submitted ? "sent" : pageAsks ? "open" : null,
    ticketAfter: isThankYou,
  });
}

// ─── Rahmen-Bausteine ─────────────────────────────────────────────────────────

type FunnelLayout = "ticket" | "field" | "deck";

// Eingabe-Block: alles, was der Besucher beantwortet oder abschickt.
function isInputBlock(b: Block): boolean {
  if (b.type === "box") return collectQuestions([b]).length > 0 || JSON.stringify(b.content).includes("\"contact_form\"");
  return QUESTION_TYPES.has(b.type) || b.type === "contact_form" || b.type === "profile_header" || b.type === "welcome";
}

function isPlainWhite(c?: string) {
  return !c || /^#?(fff|ffffff)$/i.test(c.trim()) || c.trim().toLowerCase() === "white";
}

// Über jedem Funnel steht die Neuronic-Menüleiste (Logo, Lösungen, Erklärseite).
// Ohne Sprachumschalter: Funnels haben kein /en-Pendant unter gleicher Adresse.
// --nav-h = gemessene Höhe der Leiste (mobil 65 px, ab lg 62,5 px).

function Screen({ children, color, branding, lang, layout }: { children: React.ReactNode; color: string; branding: FunnelBranding; lang: string; layout: "ticket" | "field" | "deck" }) {
  const fonts = fontFamilyMap[branding.font_pair ?? "default"] ?? fontFamilyMap.default;
  // Weiß war früher der Editor-Default; der neue Grund ist das ruhige
  // Neuronic-Canvas. Eigene Farben oder Verläufe aus dem Editor gelten weiter.
  const ground = branding.bg_gradient || (isPlainWhite(branding.bg_color) ? UI.canvas : branding.bg_color);
  return (
    <div className="funnel-root min-h-[100dvh] [--nav-h:65px] lg:[--nav-h:62.5px]"
      style={{ background: ground, ["--fh" as string]: fonts.headline, ["--fb" as string]: fonts.body, ["--brand" as string]: color, fontFamily: fonts.body, color: UI.body }}>
      {/* contents: kein eigener Kasten, damit sticky am Seitenrand greift; Schrift der Website statt des Funnel-Paars. */}
      <div className="contents font-body">
        <MarketingNav lang={lang === "en" ? "en" : "de"} langSwitch={false} />
      </div>
      {children}
      <TempoButton lang={lang} layout={layout} contentWidth={branding.content_width} />
    </div>
  );
}

// Pulsierender Link zur Erklärseite /lead-response-time (neuer Tab, damit der
// Funnel-Fortschritt bleibt). Desktop: schwebt rechts neben der Spalte, beim
// Markenfeld unten auf der Farbfläche (rechts liegt dort das Sheet). Schmaler:
// in der Kopfzeile neben "Schritt n von m" — schwebend würde er Antworten verdecken.
function TempoButton({ lang, layout, contentWidth, inline = false }: {
  lang: string; layout: "ticket" | "field" | "deck"; contentWidth?: string; inline?: boolean;
}) {
  const cw = parseInt(contentWidth ?? "520", 10) || 520;
  // Neben der Spalte braucht es ~cw + 2×260 px; breite Spalten erst ab xl.
  const wide = layout !== "field" && cw > 560;
  const pos = inline
    ? "inline-flex " + (wide ? "xl:hidden" : "lg:hidden") + " py-1.5 pl-2.5 pr-3 text-[12px]"
    : (wide ? "hidden xl:inline-flex" : "hidden lg:inline-flex") + " fixed z-40 py-2.5 pl-3 pr-4 text-[13px] " +
      (layout === "field" ? "bottom-8 left-8" : "top-[calc(var(--nav-h)+5.5rem)] left-[calc(50%+var(--tempo-half)+2rem)]");
  return (
    <a href="/lead-response-time" target="_blank" rel="noopener"
      className={`tempo-pulse funnel-focus flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#0095B3] font-semibold text-white transition-colors hover:bg-[#007A93] ${pos}`}
      style={{ ["--tempo-half" as string]: `${cw / 2}px`, fontFamily: "var(--fb)" }}>
      <span aria-hidden className="tempo-dot h-2 w-2 rounded-full bg-white" />
      {lang === "en" ? "Why speed matters" : "Warum Tempo zählt"}
    </a>
  );
}

function Column({ children, branding }: { children: React.ReactNode; branding: FunnelBranding }) {
  return (
    <div className="mx-auto w-full flex flex-col min-h-[calc(100dvh-var(--nav-h))] sm:pt-8" style={{ maxWidth: branding.content_width ?? "520px" }}>
      {children}
    </div>
  );
}

function TopBar({ lang, logo, tone, stepLabel, dashes, color, onBack, tempo }: {
  lang: string; logo?: string; tone: "ink" | "onBrand"; stepLabel: string | null;
  dashes: { total: number; current: number } | null; color: string; onBack?: () => void; tempo?: ReactNode;
}) {
  const fg = tone === "onBrand" ? "currentColor" : UI.ink;
  return (
    <header className="flex items-center gap-3 px-5 sm:px-1 h-14 flex-shrink-0">
      {onBack && (
        <button type="button" onClick={onBack} aria-label={t(lang, "back")}
          className="funnel-focus -ml-2 w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-black/5"
          style={{ color: fg }}>
          <span aria-hidden className="material-symbols-outlined text-[22px]">arrow_back</span>
        </button>
      )}
      {logo ? (
        <span className={tone === "onBrand" ? "rounded-lg px-2 py-1" : ""} style={tone === "onBrand" ? { background: "rgba(255,255,255,0.94)" } : undefined}>
          <img src={logo} alt="Logo" className="h-6 max-w-[132px] object-contain object-left" />
        </span>
      ) : null}
      {tempo}
      {stepLabel && (
        <span className="ml-auto text-[13px] tabular-nums" aria-live="polite" style={{ color: tone === "onBrand" ? "currentColor" : UI.muted, opacity: tone === "onBrand" ? 0.85 : 1 }}>{stepLabel}</span>
      )}
      {dashes && (
        <div className="ml-auto flex min-w-0 gap-1.5" role="img" aria-label={t(lang, "step_of").replace("{n}", String(dashes.current)).replace("{m}", String(dashes.total))}>
          {Array.from({ length: dashes.total }).map((_, i) => (
            <span key={i} className="h-1 w-5 min-w-[6px] flex-shrink rounded-full transition-colors duration-300" style={{ background: i < dashes.current ? color : UI.line }} />
          ))}
        </div>
      )}
    </header>
  );
}

function FunnelFooter({ branding, lang }: { branding: FunnelBranding; lang: string }) {
  // DSGVO: Datenschutz-/Impressum-Link. Platform-Default landet IMMER auf
  // neuronic-automation.ai (Art. 13 Info-Pflicht erfüllt). Pro Funnel kann der
  // Operator via branding.privacy_policy_url einen anderen Link setzen. Auch
  // überschreibbar via env NEXT_PUBLIC_PRIVACY_POLICY_URL.
  const defaultPrivacy = process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL || "https://www.neuronic-automation.ai/datenschutz";
  const defaultImprint = process.env.NEXT_PUBLIC_IMPRINT_URL || "";
  const privacyUrl = (branding.privacy_policy_url ?? "").trim() || defaultPrivacy;
  const imprintUrl = (branding.imprint_url ?? "").trim() || defaultImprint;
  return (
    <footer className="mt-auto flex-shrink-0 px-5 pt-8 pb-7 flex items-center justify-center gap-4 text-[12px]" style={{ color: UI.muted }}>
      {privacyUrl && (
        <a href={privacyUrl} target="_blank" rel="noopener noreferrer" className="funnel-focus underline underline-offset-2 hover:opacity-80">{t(lang, "privacy")}</a>
      )}
      {imprintUrl && (
        <a href={imprintUrl} target="_blank" rel="noopener noreferrer" className="funnel-focus underline underline-offset-2 hover:opacity-80">{t(lang, "imprint")}</a>
      )}
      <span>Powered by Neuronic</span>
    </footer>
  );
}

// Haupt-Button des Funnels. Editor-Overrides (btn_bg, btn_color, btn_radius)
// gehen per style durch; inaktiv ist er neutral statt halbdurchsichtig.
function PrimaryButton({ children, onClick, disabled, color, textColor, className = "", style }: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; color: string; textColor: string;
  className?: string; style?: React.CSSProperties;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`funnel-focus w-full min-h-[56px] px-5 rounded-xl text-[16px] font-semibold transition-[transform,filter,background-color] duration-150 active:scale-[0.985] enabled:hover:brightness-[1.06] disabled:cursor-not-allowed ${className}`}
      style={{ background: disabled ? UI.neutralBtn : color, color: disabled ? UI.neutralBtnText : textColor, ...style, ...(disabled ? { background: UI.neutralBtn, color: UI.neutralBtnText } : {}) }}>
      {children}
    </button>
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

// Eingabefeld: Material-Icon statt Emoji, sichtbarer Fokus in der Funnel-Farbe.
const fieldShell = "funnel-field flex items-center gap-3 rounded-xl px-4 min-h-[54px] transition-[border-color,box-shadow] duration-150";
const fieldShellStyle: React.CSSProperties = { background: UI.surface, border: `1px solid ${UI.line}` };

function FieldRow({
  icon, placeholder, fieldKey, type = "text", form, onFormChange,
}: {
  icon: string; placeholder: string; fieldKey: string; type?: string;
  form: Record<string, string>; onFormChange: (patch: Record<string, string>) => void;
}) {
  return (
    <label className={fieldShell} style={fieldShellStyle}>
      <span aria-hidden className="material-symbols-outlined text-[20px] flex-shrink-0" style={{ color: UI.muted }}>{icon}</span>
      <input
        type={type}
        name={fieldKey}
        aria-label={placeholder}
        autoComplete={AUTOCOMPLETE_MAP[fieldKey] ?? "on"}
        inputMode={type === "tel" ? "tel" : type === "email" ? "email" : undefined}
        value={form[fieldKey] ?? ""}
        onChange={(e) => onFormChange({ [fieldKey]: e.target.value })}
        placeholder={placeholder}
        className="flex-1 min-w-0 py-3 text-[16px] outline-none bg-transparent placeholder:text-[#71808C]"
        style={{ color: UI.ink }}
      />
    </label>
  );
}

function SelectRow({ icon, value, onChange, options, label }: {
  icon: string; value: string; onChange: (v: string) => void; options: [string, string][]; label: string;
}) {
  return (
    <label className={fieldShell} style={fieldShellStyle}>
      <span aria-hidden className="material-symbols-outlined text-[20px] flex-shrink-0" style={{ color: UI.muted }}>{icon}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
        className="flex-1 min-w-0 py-3 text-[16px] outline-none bg-transparent" style={{ color: value ? UI.ink : "#71808C" }}>
        <option value="">{label}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

// Kästchen für Einwilligungen: ganze Zeile tippbar, Links im Text klickbar.
function ConsentRow({ checked, onChange, color, textColor, children, style }: {
  checked: boolean; onChange: (v: boolean) => void; color: string; textColor: string;
  children: ReactNode; style: React.CSSProperties;
}) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}
      className="funnel-focus flex items-start gap-3 text-left w-full py-2 rounded-lg">
      <span aria-hidden className="w-[22px] h-[22px] rounded-md flex-shrink-0 mt-px flex items-center justify-center transition-colors duration-150"
        style={{ border: `1.5px solid ${checked ? color : "#B8C7CD"}`, background: checked ? color : UI.surface }}>
        {checked && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={textColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        )}
      </span>
      <span style={style}>{children}</span>
    </button>
  );
}

// Antwortzeile für Auswahlfragen: volle Breite, mind. 58px, Auswahlzeichen rechts.
function ChoiceRow({ selected, multiple, onClick, color, icon, label, labelStyle }: {
  selected: boolean; multiple: boolean; onClick: () => void; color: string;
  icon?: string; label: string; labelStyle?: React.CSSProperties;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className="funnel-focus w-full flex items-center gap-3.5 rounded-xl px-4 min-h-[58px] py-3 text-left transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] hover:border-[#B8C7CD]"
      style={{
        background: UI.surface,
        border: `1px solid ${selected ? color : UI.line}`,
        boxShadow: selected ? `0 0 0 1px ${color}, 0 8px 20px -12px color-mix(in srgb, ${color} 70%, transparent)` : "0 1px 2px rgba(16,24,32,0.04)",
      }}>
      <ChoiceIcon icon={icon} color={selected ? color : UI.muted} />
      <span className="flex-1 min-w-0 text-[16px] font-semibold leading-snug" style={{ color: UI.ink, ...labelStyle }}>{label}</span>
      <span aria-hidden className={`w-[22px] h-[22px] flex-shrink-0 flex items-center justify-center transition-all duration-150 ${multiple ? "rounded-md" : "rounded-full"}`}
        style={{ border: selected ? `${multiple ? 1.5 : 7}px solid ${color}` : "1.5px solid #B8C7CD", background: multiple && selected ? color : "transparent" }}>
        {multiple && selected && (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        )}
      </span>
    </button>
  );
}

function btnOverrides(c: BlockContent): React.CSSProperties {
  return {
    ...((c.btn_bg as string) ? { background: c.btn_bg as string } : {}),
    ...((c.btn_color as string) ? { color: c.btn_color as string } : {}),
    ...((c.btn_radius as number) != null ? { borderRadius: `${c.btn_radius}px` } : {}),
    ...((c.btn_font_size as number) ? { fontSize: `${c.btn_font_size}px` } : {}),
  };
}

// ─── Block Renderer ───────────────────────────────────────────────────────────

function BlockRenderer({
  block, color, textColor, language, answers, onToggleChoice, onAdvance,
  form, onFormChange, consent, onConsentChange, aiConsent, onAiConsentChange, consentText,
  cvFile, onCvChange, submitting, onSubmit, submitError,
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
  const [tried, setTried] = useState(false);
  // Einfachauswahl geht nach dem Tippen von selbst weiter; die kurze Pause
  // zeigt die Auswahl (und im Ticket-Layout, wie sie ins Ticket wandert).
  const pickAndGo = (value: string) => { onToggleChoice(value, "single"); setTimeout(onAdvance, 320); };

  // ── PROFILE HEADER ──
  if (block.type === "profile_header") {
    return (
      <div className="flex flex-col items-center text-center px-5 pt-4 pb-6">
        {c.image_url ? (
          <img src={c.image_url} className="w-[72px] h-[72px] rounded-full object-cover mb-3" style={{ boxShadow: `0 0 0 3px ${UI.surface}, 0 0 0 5px ${color}` }} alt="" />
        ) : null}
        {(c.name || c.title_text) && (
          <div className="mb-4">
            {c.name && <div className="font-semibold" style={{ fontSize: sizeMap[(c.name_size as string) ?? "md"], color: (c.name_color as string) || UI.ink }}>{c.name}</div>}
            {c.title_text && <div style={{ fontSize: sizeMap[(c.title_size as string) ?? "sm"], color: (c.title_color as string) || UI.muted }}>{c.title_text}</div>}
          </div>
        )}
        <h1 className="leading-[1.1] mb-3" style={{ fontFamily: "var(--fh)", fontWeight: 600, letterSpacing: "-0.01em", textWrap: "balance", fontSize: (c.headline_font_size as number) ? `${c.headline_font_size}px` : (c.headline_size as string) ? headlineSizeMap[c.headline_size as string] : "clamp(1.75rem, 7vw, 2.25rem)", color: (c.headline_color as string) || UI.ink, textAlign: ((c.headline_align as string) ?? "center") as "left" | "center" | "right", ...((c.headline_font as string) ? { fontFamily: fontVarMap[c.headline_font as string] } : {}) }}>{renderTextWithIcons((c.headline as string) ?? "")}</h1>
        {c.subtext && <p className="mb-6 leading-relaxed" style={{ fontSize: (c.subtext_font_size as number) ? `${c.subtext_font_size}px` : (c.subtext_size as string) ? sizeMap[c.subtext_size as string] : "1rem", color: (c.subtext_color as string) || UI.body, textAlign: ((c.subtext_align as string) ?? "center") as "left" | "center" | "right", ...((c.subtext_font as string) ? { fontFamily: fontVarMap[c.subtext_font as string] } : {}) }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
        <PrimaryButton onClick={onAdvance} color={color} textColor={textColor} style={btnOverrides(c)}>
          {renderTextWithIcons((c.cta_text as string) || t(language, "weiter"))}
        </PrimaryButton>
      </div>
    );
  }

  // ── WELCOME ──
  if (block.type === "welcome") {
    return (
      <div className="flex flex-col px-5 pt-4 pb-6">
        {c.emoji && <div className="text-4xl mb-4" aria-hidden>{c.emoji}</div>}
        <h2 className="mb-3" style={headlineStyle(c, "headline", { lineHeight: 1.12 })}>{renderTextWithIcons((c.headline as string) ?? "")}</h2>
        {c.subtext && <p className="leading-relaxed mb-6" style={{ fontSize: c.subtext_size ? sizeMap[c.subtext_size] : "1rem", color: c.subtext_color || UI.body, textAlign: (c.subtext_align ?? "left") as "left" | "center" | "right" }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
        <PrimaryButton onClick={onAdvance} color={color} textColor={textColor} style={btnOverrides(c)}>{t(language, "weiter")}</PrimaryButton>
      </div>
    );
  }

  // ── MULTIPLE CHOICE ──
  if (block.type === "multiple_choice") {
    const sel = c.selection ?? "single";
    const multiple = sel === "multiple";
    const hasSelection = answers.length > 0;
    return (
      <div role="group" aria-label={(c.question as string) || undefined} className="px-5 pt-2 pb-4">
        {(c.question as string) && <h2 className="mb-1.5" style={headlineStyle(c, "question", { lineHeight: 1.15 })}>{renderTextWithIcons(c.question as string)}</h2>}
        {multiple && <p className="text-[13px] mb-1" style={{ color: UI.muted }}>{t(language, "multiple_hint")}</p>}
        <div className="flex flex-col gap-2.5 mt-4">
          {(c.items ?? []).map((item) => (
            <ChoiceRow key={item.id} selected={answers.includes(item.value)} multiple={multiple} color={color}
              icon={item.icon} label={item.label}
              labelStyle={(c.tile_label_font_size || c.tile_label_size || c.tile_label_color || c.tile_label_font) ? tileLabelStyle(null, c, { color: UI.ink, align: "left", lineHeight: 1.25 }) : undefined}
              onClick={() => (multiple ? onToggleChoice(item.value, "multiple") : pickAndGo(item.value))} />
          ))}
        </div>
        {multiple && (
          <PrimaryButton onClick={onAdvance} disabled={!hasSelection} color={color} textColor={textColor} className="mt-5" style={btnOverrides(c)}>
            {renderTextWithIcons((c.cta as string) || t(language, "weiter"))}
          </PrimaryButton>
        )}
      </div>
    );
  }

  // ── IMAGE CHOICE ──
  if (block.type === "image_choice") {
    return (
      <div className="px-5 pt-2 pb-4">
        {(c.question as string) && <h2 className="mb-4" style={headlineStyle(c, "question", { lineHeight: 1.15 })}>{renderTextWithIcons(c.question as string)}</h2>}
        <div className="grid grid-cols-2 gap-3">
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            const bar = resolveBar(item, c);
            const widthInset = (100 - bar.width) / 2;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => pickAndGo(item.value)}
                className="funnel-focus relative rounded-xl overflow-hidden transition-[box-shadow,transform] duration-150 active:scale-[0.98]"
                style={{ aspectRatio: "1", boxShadow: selected ? `0 0 0 3px ${color}` : `0 0 0 1px ${UI.line}` }}
              >
                {item.image_url ? (
                  <img src={item.image_url} className="w-full h-full object-cover" alt="" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center" style={{ background: UI.neutralBtn }}>
                    <span aria-hidden className="material-symbols-outlined text-3xl" style={{ color: UI.muted }}>image</span>
                  </div>
                )}
                <div
                  className="absolute bottom-0 flex items-center justify-center"
                  style={{
                    left: `${widthInset}%`, right: `${widthInset}%`,
                    background: hexToRgba(bar.bgColor ?? color, bar.opacity),
                    padding: `${bar.padY}px ${bar.padX}px`,
                    borderRadius: `${bar.radius}px`,
                    ...(bar.height != null ? { height: `${bar.height}px` } : {}),
                  }}
                >
                  <span style={{ ...tileLabelStyle(item, c, { color: textColor, align: "center", lineHeight: 1.15 }), fontWeight: 600, display: "block", width: "100%" }}>{item.label}</span>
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
      <div className="px-5 pt-2 pb-4">
        {(c.question as string) && <h2 className="mb-4" style={headlineStyle(c, "question", { lineHeight: 1.15 })}>{renderTextWithIcons(c.question as string)}</h2>}
        <div className="flex flex-col gap-2.5">
          {(c.items ?? []).map((item) => (
            <ChoiceRow key={item.id} selected={answers.includes(item.value)} multiple={false} color={color}
              icon={item.icon} label={item.label} onClick={() => pickAndGo(item.value)} />
          ))}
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
    const F = (icon: string, placeholder: string, fieldKey: string, type = "text") =>
      <FieldRow icon={icon} placeholder={placeholder} fieldKey={fieldKey} type={type} form={form} onFormChange={onFormChange} />;
    return (
      <div className="px-5 pt-2 pb-4">
        <h2 className="mb-5" style={headlineStyle(c, "headline", { lineHeight: 1.15 })}>{renderTextWithIcons((c.headline as string) || t(language, "contact_form_headline"))}</h2>
        <div className="flex flex-col gap-2.5 mb-5">
          {c.show_name_split ? (
            <>
              {F("person", t(language, "f_first_name"), "first_name")}
              {F("person", t(language, "f_last_name"), "last_name")}
            </>
          ) : F("person", t(language, "f_name"), "name")}
          {F("mail", t(language, "f_email"), "email", "email")}
          {F("call", t(language, "f_phone"), "phone", "tel")}
          {(c.show_city as boolean) && F("location_on", t(language, "f_city"), "city")}
          {(c.show_linkedin as boolean) && F("link", "LinkedIn Profil-URL", "linkedin", "url")}
          {(c.show_current_job as boolean) && F("work", "Aktueller Jobtitel", "current_job")}
          {(c.show_current_employer as boolean) && F("apartment", "Aktueller Arbeitgeber", "current_employer")}
          {(c.show_start_date as boolean) && F("event", "Frühester Starttermin", "start_date", "date")}
          {(c.show_salary as boolean) && F("payments", "Gehaltsvorstellung (z.B. 50.000 €)", "salary")}
          {(c.show_experience_years as boolean) && F("schedule", "Berufserfahrung (Jahre)", "experience_years", "number")}
          {(c.show_education as boolean) && F("school", "Ausbildung / Abschluss", "education")}
          {(c.show_drivers_license as boolean) && (
            <SelectRow icon="directions_car" label="Führerschein vorhanden?" value={form.drivers_license ?? ""}
              onChange={(v) => onFormChange({ drivers_license: v })} options={[["yes", "Ja"], ["no", "Nein"]]} />
          )}
          {(c.show_travel as boolean) && F("flight", "Reisebereitschaft (z.B. 30%)", "travel")}
          {(c.show_relocate as boolean) && (
            <SelectRow icon="home" label="Umzugsbereitschaft?" value={form.relocate ?? ""}
              onChange={(v) => onFormChange({ relocate: v })} options={[["yes", "Ja"], ["no", "Nein"], ["maybe", "Vielleicht"]]} />
          )}
          {(c.show_skills as boolean) && F("bolt", "Hauptkompetenzen / Skills", "skills")}
          {(c.show_languages as boolean) && F("translate", "Sprachen (z.B. DE C2, EN B2)", "languages")}
          {(c.show_portfolio as boolean) && F("link", "Portfolio / Website / GitHub", "portfolio", "url")}
          {(c.show_source as boolean) && F("visibility", "Wie hast du uns gefunden?", "source")}
          {(c.show_position_interest as boolean) && F("target", "Interesse an Position", "position_interest")}
          {c.show_cv_upload && (
            <label className="funnel-field flex items-center gap-3 rounded-xl px-4 min-h-[60px] py-3 cursor-pointer transition-colors hover:border-[#B8C7CD]"
              style={{ background: UI.surface, border: `1px dashed #B8C7CD` }}>
              <span aria-hidden className="material-symbols-outlined text-[20px]" style={{ color: cvFile ? color : UI.muted }}>{cvFile ? "description" : "upload_file"}</span>
              <div className="flex-1 min-w-0">
                {cvFile ? (
                  <span className="text-[15px] font-medium truncate block" style={{ color: UI.ink }}>{cvFile.name}</span>
                ) : (
                  <>
                    <div className="text-[15px] font-medium" style={{ color: UI.ink }}>Lebenslauf hochladen (optional)</div>
                    <div className="text-[12px]" style={{ color: UI.muted }}>max. 5MB · PDF, DOCX, JPG, PNG</div>
                  </>
                )}
              </div>
              <input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => onCvChange(e.target.files?.[0] ?? null)} />
            </label>
          )}
        </div>
        <div className="flex flex-col gap-1 mb-4">
          <ConsentRow checked={consent} onChange={onConsentChange} color={color} textColor={textColor}
            style={vtileTextStyle(c, "consent", { color: UI.body, align: "left", lineHeight: 1.5 })}>
            {renderTextWithLinks((c.consent_text as string) || consentText || "Ich stimme der Datenschutzerklärung zu und erkläre mich einverstanden, dass meine Daten zur Bearbeitung meiner Bewerbung verwendet werden.")}
          </ConsentRow>
          {/* AI-Consent — zweite Checkbox, sichtbar nur wenn block.content.ai_consent_text gepflegt. */}
          {aiConsentRequired && (
            <ConsentRow checked={aiConsent} onChange={onAiConsentChange} color={color} textColor={textColor}
              style={vtileTextStyle(c, "ai_consent", { color: UI.body, align: "left", lineHeight: 1.5 })}>
              {renderTextWithLinks(aiConsentText)}
            </ConsentRow>
          )}
        </div>
        {!isValid && tried && (
          <p role="alert" className="text-[13px] mb-3" style={{ color: UI.danger }}>
            {!nameValid
              ? t(language, "name_missing")
              : !form.email
                ? t(language, "email_missing")
                : !consent
                  ? t(language, "consent_missing")
                  : t(language, "ai_consent_missing")}
          </p>
        )}
        {submitError && (
          <div role="alert" className="mb-3 px-3.5 py-2.5 rounded-xl text-[13px] leading-relaxed" style={{ background: UI.dangerBg, color: UI.danger }}>
            {submitError}
          </div>
        )}
        <PrimaryButton onClick={() => (isValid ? void onSubmit() : setTried(true))} disabled={submitting} color={color} textColor={textColor} style={btnOverrides(c)}>
          {submitting ? t(language, "sending") : c.cta_text || t(language, "submit_default")}
        </PrimaryButton>
      </div>
    );
  }

  // ── TEXT ──
  if (block.type === "text") {
    return (
      <div className="px-5 py-2">
        <p className={`leading-relaxed ${c.bold ? "font-semibold" : ""}`}
          style={{
            fontSize: (c.text_font_size as number) ? `${c.text_font_size}px` : sizeMap[(c.text_size as string) ?? (c.size as string) ?? "md"],
            color: (c.text_color as string) || (c.color as string) || UI.body,
            textAlign: ((c.text_align as string) || (c.align as string) || "left") as "left" | "center" | "right",
            textWrap: "pretty",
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
    const outline = c.style === "outline";
    return (
      <div className="px-5 py-3">
        <PrimaryButton onClick={onAdvance} color={outline ? "transparent" : color} textColor={outline ? color : textColor}
          style={{
            ...(outline ? { boxShadow: `inset 0 0 0 1.5px ${color}` } : {}),
            ...btnOverrides(c),
            ...(customWidth ? { width: cssVal(customWidth, undefined), marginInline: "auto", display: "block" } : {}),
            ...(customPadding != null ? { padding: `${customPadding}px` } : {}),
          }}>
          {renderTextWithIcons((c.label as string) || t(language, "weiter"))}
        </PrimaryButton>
      </div>
    );
  }

  // ── IMAGE ──
  if (block.type === "image" && c.url) {
    // full_bleed: randlos, ohne Rundung (Hero-Bild).
    const fullBleed = c.full_bleed === true;
    return (
      <div className={fullBleed ? "" : "px-5 py-3"}>
        <img src={c.url as string} alt={(c.alt as string) ?? ""} className={`${c.rounded !== false && !fullBleed ? "rounded-xl" : ""}`}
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
        <div className={`${aspectClass} w-full overflow-hidden rounded-xl bg-black`}
          style={{ maxWidth: (c.video_max_width as string) || "100%", margin: "0 auto" }}>
          {provider === "direct" ? (
            <video src={embed_url} controls className="w-full h-full" />
          ) : (
            <iframe src={embed_url} className="w-full h-full" allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" loading="lazy" />
          )}
        </div>
      </div>
    );
  }

  // ── DIVIDER ──
  if (block.type === "divider") {
    return (
      <div className={`px-5 ${c.spacing === "lg" ? "py-6" : c.spacing === "sm" ? "py-2" : "py-4"}`}>
        <div className="w-full h-px" style={{ background: UI.line }} />
      </div>
    );
  }

  // ── RATING ──
  if (block.type === "rating") {
    return (
      <div className="px-5 py-3 flex items-center gap-2.5">
        <div className="flex gap-0.5" aria-label={`${c.stars ?? 5} / 5`}>
          {Array.from({ length: c.stars ?? 5 }).map((_, i) => (
            <svg key={i} aria-hidden width="18" height="18" viewBox="0 0 24 24" fill={color}><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" /></svg>
          ))}
        </div>
        <div className="text-[13px]" style={{ color: UI.muted }}>
          {c.count && <span className="font-semibold" style={{ color: UI.ink }}>{c.count} von </span>}
          {c.source_text}
        </div>
      </div>
    );
  }

  // ── LOADING SCREEN ──
  if (block.type === "loading_screen") {
    return (
      <div role="status" aria-live="polite" className="flex flex-col items-start px-5 pt-10 pb-12">
        <div aria-hidden className="w-11 h-11 rounded-full border-[3px] animate-spin mb-6" style={{ borderColor: UI.line, borderTopColor: color }} />
        <h2 className="mb-2" style={{ fontFamily: "var(--fh)", fontWeight: 600, fontSize: "1.5rem", lineHeight: 1.15, color: c.headline_color || UI.ink }}>{c.headline || "Einen Moment…"}</h2>
        {c.subtext && <p className="text-[15px] leading-relaxed" style={{ color: c.subtext_color || UI.body }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
      </div>
    );
  }

  // ── THANK YOU ──
  if (block.type === "thank_you") {
    const kickerStyle = vtileTextStyle(c, "kicker", { color, align: "left", lineHeight: 1.2 });
    const headlineStyleObj: React.CSSProperties = {
      fontFamily: "var(--fh)", fontWeight: 600, letterSpacing: "-0.01em", textWrap: "balance",
      fontSize: (c.headline_font_size as number) ? `${c.headline_font_size}px` : (c.headline_size as string) ? headlineSizeMap[c.headline_size as string] : "clamp(1.75rem, 7vw, 2.125rem)",
      color: (c.headline_color as string) || UI.ink,
      textAlign: ((c.headline_align as string) || "left") as "left" | "center" | "right",
      ...((c.headline_font as string) ? { fontFamily: fontVarMap[c.headline_font as string] } : {}),
      lineHeight: (c.headline_line_height as number) ?? 1.1,
    };
    const subtextStyle = vtileTextStyle(c, "subtext", { color: UI.body, align: "left", lineHeight: 1.55 });
    return (
      <div className="flex flex-col px-5 pt-4 pb-2">
        {(c.kicker_text as string) && <p className="mb-2 font-semibold" style={kickerStyle}>{c.kicker_text as string}</p>}
        <h1 className="mb-3" style={headlineStyleObj}>{(c.headline as string) || t(language, "thank_you_heading")}</h1>
        {c.subtext && <p className="whitespace-pre-line" style={{ fontSize: "1rem", ...subtextStyle }}>{renderTextWithIcons((c.subtext as string) ?? "")}</p>}
      </div>
    );
  }

  // ── FREE TEXT ──
  if (block.type === "free_text") {
    const curAnswer = answers[0] ?? "";
    const isRequired = (c.is_required as boolean) ?? true;
    return (
      <div className="px-5 pt-2 pb-4 flex flex-col" style={{ gap: (c.block_gap as number) != null ? `${c.block_gap}px` : "16px" }}>
        {(c.question as string) && <h2 style={headlineStyle(c, "question", { lineHeight: 1.15 })}>{renderTextWithIcons(c.question as string)}</h2>}
        <textarea
          value={curAnswer}
          onChange={(e) => onToggleChoice(e.target.value, "single")}
          rows={4}
          aria-label={(c.question as string) || "Antwort"}
          placeholder={(c.placeholder as string) || "Deine Antwort hier…"}
          className="funnel-field w-full rounded-xl px-4 py-3 text-[16px] placeholder:text-[#71808C] outline-none transition-[border-color,box-shadow] resize-none"
          style={{
            background: UI.surface, border: `1px solid ${UI.line}`, color: UI.ink,
            minHeight: cssVal((c.textarea_field_height as string), undefined),
            width: cssVal((c.textarea_field_width as string), undefined),
            ...((c.textarea_field_padding as number) != null ? { padding: `${c.textarea_field_padding}px` } : {}),
            ...((c.textarea_field_radius as number) != null ? { borderRadius: `${c.textarea_field_radius}px` } : {}),
            ...((c.textarea_field_bg as string) ? { background: c.textarea_field_bg as string, borderColor: "transparent" } : {}),
          }}
        />
        <PrimaryButton onClick={onAdvance} disabled={isRequired && !curAnswer.trim()} color={color} textColor={textColor} style={btnOverrides(c)}>
          {renderTextWithIcons((c.cta as string) || t(language, "weiter"))}
        </PrimaryButton>
      </div>
    );
  }

  // ── ICON CARDS ──
  if (block.type === "icon_cards") {
    const cols = (c.card_columns as string) === "1" ? "grid-cols-1" : "grid-cols-2";
    const fg = (c.card_icon_color as string) || textColor;
    return (
      <div className="px-5 pt-2 pb-4">
        {(c.question as string) && <h2 className="mb-4" style={headlineStyle(c, "question", { lineHeight: 1.15 })}>{renderTextWithIcons(c.question as string)}</h2>}
        <div className={`grid gap-3 ${cols}`}>
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            return (
              <button key={item.id} type="button" aria-pressed={selected}
                onClick={() => pickAndGo(item.value)}
                className="funnel-focus flex flex-col items-center justify-center rounded-xl py-5 px-4 text-center transition-[transform,box-shadow] duration-150 active:scale-[0.98] min-h-[112px]"
                style={{ background: (c.card_bg as string) || color, boxShadow: selected ? `0 0 0 3px ${UI.surface}, 0 0 0 5px ${(c.card_bg as string) || color}` : "0 6px 16px -10px rgba(16,24,32,.45)" }}>
                <span className="mb-2"><ChoiceIcon icon={item.icon || "check"} color={fg} size={34} /></span>
                <span className="text-[15px] font-semibold leading-snug" style={{ color: fg }}>{item.label}</span>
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
    const height = (c.vtile_height as number | undefined) ?? 72;
    const width = (c.vtile_width as string) || "100%";
    const padding = (c.vtile_padding as number | undefined) ?? 14;
    const radius = (c.vtile_radius as number | undefined) ?? 12;
    const bg = (c.vtile_bg as string) || UI.surface;
    const borderColor = (c.vtile_border as string) || UI.line;
    const labelColor = (c.vtile_label_color as string) || UI.ink;
    const imgSize = (c.vtile_image_size as number | undefined) ?? 48;
    const tileShadow = (c.vtile_shadow as string | undefined) ?? "none";
    const labelStyle = vtileTextStyle(c, "vtile_label", { color: UI.ink, align: "left", lineHeight: 1.25 });
    const sublabelStyle = vtileTextStyle(c, "vtile_sublabel", { color: UI.muted, align: "left", lineHeight: 1.3 });
    return (
      <div className="px-5 pt-2 pb-4">
        {(c.question as string) && <h2 className="mb-4" style={headlineStyle(c, "question", { lineHeight: 1.15 })}>{renderTextWithIcons(c.question as string)}</h2>}
        <div className="flex flex-col gap-2.5">
          {(c.items ?? []).map((item) => {
            const selected = answers.includes(item.value);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => { if (!selected) pickAndGo(item.value); }}
                className="funnel-focus flex items-center gap-4 mx-auto w-full transition-[transform,box-shadow] duration-150 active:scale-[0.99] text-left"
                style={{
                  background: bg,
                  border: `1px solid ${selected ? color : borderColor}`,
                  borderRadius: `${radius}px`,
                  padding: `${padding}px`,
                  minHeight: `${height}px`,
                  width,
                  maxWidth: "100%",
                  boxShadow: selected ? `0 0 0 1px ${color}` : tileShadow !== "none" ? shadowMap[tileShadow] : "0 1px 2px rgba(16,24,32,0.04)",
                }}
              >
                {showImg ? (
                  <div className="flex-shrink-0 rounded-lg flex items-center justify-center overflow-hidden" style={{ width: `${imgSize}px`, height: `${imgSize}px`, background: UI.canvas }}>
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ChoiceIcon icon={item.icon || "image"} color={UI.muted} size={26} />
                    )}
                  </div>
                ) : (
                  <ChoiceIcon icon={item.icon} color={labelColor} size={24} />
                )}
                <div className="flex-1 min-w-0">
                  <div className="whitespace-pre-wrap break-words" style={{ ...labelStyle, fontWeight: 600 }}>{item.label}</div>
                  {item.sublabel && <div className="whitespace-pre-wrap break-words" style={{ ...sublabelStyle, marginTop: 2 }}>{item.sublabel}</div>}
                </div>
                <span aria-hidden className="w-[22px] h-[22px] rounded-full flex-shrink-0 transition-all duration-150"
                  style={{ border: selected ? `7px solid ${color}` : "1.5px solid #B8C7CD" }} />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}
