import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FounderStoryEditor } from "./founder-story-editor";
import { LangTag, useTextLang } from "@/components/common/text-lang";
import { type FounderStory, initialFounderStory, composeFounderBio, applyStoryFills, nowFromPosition } from "@/lib/founder-story";
import { answerPhrase, normAnswer, withoutSectorTag } from "@/lib/sector-answer";
import { useQuery } from "@tanstack/react-query";
import { writeFounderStoryParts, type StoryAnswers } from "@/lib/founder-story.functions";
import { useTranslation } from "@/i18n/language";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, Plus, Trash2, Upload, User, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useServerFn } from "@tanstack/react-start";
import { createStartupMediaUploadUrl, getStartupSignedUrl } from "@/lib/startups.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface FounderDraft {
  full_name: string;
  position?: string | null;
  email?: string;
  phone?: string;
  linkedin_url?: string | null;
  bio?: string | null;
  bio_story?: FounderStory | null;
  bio_th?: string | null;
  bio_story_th?: FounderStory | null;
  photo_url?: string | null;
}

interface Props {
  value: FounderDraft[];
  onChange: (next: FounderDraft[]) => void;
  tenantId?: string;
  startupId?: string;
  year?: string;
  sales?: string;
  /** Sales label in a given language (each story language starts with its own). */
  salesFor?: (lang: "en" | "th") => string;
  addOnOpen?: boolean;
  requiredName?: boolean;
  keepOne?: boolean;
  /** Setup only: reopen the saved story from either language without changing Edit information tabs. */
  fallbackOtherLanguage?: boolean;
  /** Private setup contact details, rendered with the shared two-row layout. */
  contactFields?: (founder: FounderDraft, index: number) => React.ReactNode;
  /** Earlier answers the story's parts are written from (never the company name or website in the text). */
  answers?: Omit<StoryAnswers, "lang">;
  /** The seller's Sector answer: writes "developed it into" and keeps its tags out of the other parts. */
  sectorPick?: unknown;
}

function useWrittenParts(answers: Omit<StoryAnswers, "lang"> | undefined, lang: "en" | "th") {
  const write = useServerFn(writeFounderStoryParts);
  const clip = answers && { ...answers, short: answers.short.slice(0, 1000), products: answers.products.slice(0, 2), markets: answers.markets.slice(0, 10), province: answers.province.slice(0, 80) };
  return useQuery({
    queryKey: ["founder-story-parts", lang, clip],
    queryFn: () => write({ data: { ...clip!, lang } }),
    enabled: !!clip,
    staleTime: Infinity,
    retry: false,
  }).data;
}

const POSITION_OPTIONS = [
  "Owner",
  "Family business owner",
  "Founder",
  "Co-founder",
  "CEO",
  "CTO",
  "CFO",
  "C-suite",
  "Other",
] as const;

function parsePositions(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Convert an image File to a WebP Blob via an offscreen canvas. Max edge 1024px. */
async function fileToWebp(file: File, quality = 0.9, maxEdge = 1024): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image"));
      el.src = url;
    });
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("WebP encode failed"))),
        "image/webp",
        quality,
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function FounderPhoto({
  path,
  onChange,
  tenantId,
  startupId,
}: {
  path: string | null | undefined;
  onChange: (path: string | null) => void;
  tenantId?: string;
  startupId?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const getUploadUrl = useServerFn(createStartupMediaUploadUrl);
  const getReadUrl = useServerFn(getStartupSignedUrl);

  useEffect(() => {
    let cancel = false;
    if (!path) { setPreview(null); return; }
    getReadUrl({ data: { path } }).then((r) => { if (!cancel) setPreview(r.url); }).catch(() => {});
    return () => { cancel = true; };
  }, [path, getReadUrl]);

  async function onFile(file: File) {
    if (!tenantId) { toast.error("Select a tenant first"); return; }
    setUploading(true);
    try {
      const webp = await fileToWebp(file);
      const { path: newPath, token } = await getUploadUrl({
        data: { tenantId, startupId, kind: "founder", ext: "webp" },
      });
      const { error } = await supabase.storage
        .from("startup-media")
        .uploadToSignedUrl(newPath, token, webp, { contentType: "image/webp", upsert: true });
      if (error) throw error;
      onChange(newPath);
      setPreview(URL.createObjectURL(webp));
    } catch (e: unknown) {
      toast.error("Upload failed: " + (e instanceof Error ? e.message : "unknown"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative h-20 w-20 overflow-hidden rounded-full border border-dashed border-border bg-muted/30">
        {preview ? (
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <User className="h-7 w-7 opacity-50" />
          </div>
        )}
        {path && !uploading && (
          <button
            type="button"
            onClick={() => { onChange(null); setPreview(null); }}
            className="absolute right-0 top-0 rounded-full bg-background/85 p-0.5 text-foreground hover:bg-background"
            aria-label="Remove photo"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }}
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-xs"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="mr-1 h-3 w-3" />
        {uploading ? "…" : path ? "Replace" : "Photo"}
      </Button>
    </div>
  );
}

export function PositionMultiSelect({
  value,
  onChange,
  language,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  language: "en" | "th";
}) {
  const [open, setOpen] = useState(false);
  const tr = (en: string, th: string) => language === "th" ? th : en;
  const positionLabel = (value: string) => value === "Owner" ? tr("Owner", "เจ้าของกิจการ") : value === "Family business owner" ? tr("Family business owner", "เจ้าของธุรกิจครอบครัว") : tr(value, value);
  const toggle = (opt: string) => {
    if (value.includes(opt)) onChange(value.filter((v) => v !== opt));
    else onChange([...value, opt]);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm",
            "ring-offset-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
          )}
        >
          <div className="flex flex-1 flex-wrap items-center gap-1 overflow-hidden">
            {value.length === 0 ? (
              <span className="text-muted-foreground">{tr("Current Position", "ตำแหน่งปัจจุบัน")}</span>
            ) : (
              value.map((v) => (
                <Badge key={v} variant="secondary" className="h-5 gap-1 px-1.5 text-xs font-normal">
                  {positionLabel(v)}
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(v);
                    }}
                    className="rounded-sm hover:bg-muted-foreground/20"
                  >
                    <X className="h-3 w-3" />
                  </span>
                </Badge>
              ))
            )}
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1">
        {POSITION_OPTIONS.map((opt) => {
          const checked = value.includes(opt);
          return (
            <label
              key={opt}
              className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
            >
              <Checkbox checked={checked} onCheckedChange={() => toggle(opt)} />
              <span>{positionLabel(opt)}</span>
            </label>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

export function FounderEditor({ value, onChange, tenantId, startupId, year = "", sales = "", salesFor, addOnOpen, requiredName, keepOne, fallbackOtherLanguage = false, contactFields, answers: rawAnswers, sectorPick }: Props) {
  const pickAnswer = normAnswer(sectorPick);
  const answers = rawAnswers && pickAnswer ? { ...rawAnswers, products: withoutSectorTag(rawAnswers.products, pickAnswer, "product"), markets: withoutSectorTag(rawAnswers.markets, pickAnswer, "market") } : rawAnswers;
  const phraseEn = answerPhrase(pickAnswer, "en"), phraseTh = answerPhrase(pickAnswer, "th");
  const {language} = useTranslation();
  const tr = (en: string, th: string) => (language === "th" ? th : en);
  const { lang: textLang, switchable } = useTextLang();
  const root = useRef<HTMLDivElement>(null);
  const added = useRef(false);
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    if(!requiredName) return;
    const next=value.map(f=>{
      const hydrate=(bio:string|null|undefined,story:FounderStory|null|undefined,lang:"en"|"th")=>{
        const initial=initialFounderStory(bio,story,lang,year,salesFor?.(lang) ?? sales);
        const parts={...initial.parts,year:initial.parts.year || year,sales:initial.parts.sales || (salesFor?.(lang) ?? sales)};
        return {...initial,parts};
      };
      const en=hydrate(f.bio,f.bio_story,"en"),thai=hydrate(f.bio_th,f.bio_story_th,"th");
      return {...f,bio_story:en,bio_story_th:thai,bio:en.mode === "lines" ? composeFounderBio(en):f.bio,bio_th:thai.mode === "lines" ? composeFounderBio(thai):f.bio_th};
    });
    if(JSON.stringify(next)!==JSON.stringify(value)) onChange(next);
  },[requiredName,year,sales,value]);
  const writtenEn = useWrittenParts(answers, "en"), writtenTh = useWrittenParts(answers, "th");
  useEffect(() => {
    if (!answers) return;
    const fill = (bio: string | null | undefined, story: FounderStory | null | undefined, lang: "en" | "th", position: string | null | undefined) => {
      if (!story && bio) return story;
      const base = initialFounderStory(bio, story, lang, year, salesFor?.(lang) ?? sales);
      if (base.mode !== "lines") return story;
      const written = lang === "th" ? writtenTh : writtenEn;
      const phrase = lang === "th" ? phraseTh : phraseEn;
      const next = applyStoryFills(base, { ...written, ...(phrase ? { grew: phrase } : {}), year, sales: salesFor?.(lang) ?? sales, now: nowFromPosition(position, lang) });
      return next === base && story ? story : next;
    };
    let changed = false;
    const next = value.map(f => {
      const en = fill(f.bio, f.bio_story, "en", f.position), th = fill(f.bio_th, f.bio_story_th, "th", f.position);
      if (en === f.bio_story && th === f.bio_story_th) return f;
      changed = true;
      return { ...f, bio_story: en, bio_story_th: th, bio: en && en !== f.bio_story ? composeFounderBio(en) : f.bio, bio_th: th && th !== f.bio_story_th ? composeFounderBio(th) : f.bio_th };
    });
    if (changed) onChange(next);
  }, [answers ? JSON.stringify(answers) : "", writtenEn, writtenTh, value, phraseEn, phraseTh]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = () => {
    focusIndex.current = value.length;
    onChange([...value, {full_name:"", bio_story:null}]);
  };
  useEffect(() => {if (addOnOpen && !added.current) {added.current = true; add();}}, [addOnOpen]);
  useEffect(() => {
    const i = focusIndex.current;
    if (i === null) return;
    root.current?.querySelectorAll<HTMLInputElement>('input[data-founder-name]')[i]?.focus({preventScroll:true});
    focusIndex.current = null;
  }, [value.length]);
  const update = (i: number, patch: Partial<FounderDraft>) =>
    onChange(value.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  return (
    <div ref={root} className="min-w-0 space-y-3">
      {value.map((f, i) => (
        <div key={i} className="rounded-md border border-border bg-background p-3">
          <div className={contactFields ? "flex min-w-0 flex-col gap-3" : "flex min-w-0 gap-3 max-sm:flex-col"}>
            <FounderPhoto
              path={f.photo_url}
              onChange={(p) => update(i, { photo_url: p })}
              tenantId={tenantId}
              startupId={startupId}
            />
            <div className="min-w-0 flex-1 space-y-2">
              {contactFields?.(f, i)}
              <div className={contactFields ? "" : "grid grid-cols-1 gap-2 md:grid-cols-3"}>
                {!contactFields && <><Input
                  data-founder-name
                  data-edit-focus={addOnOpen && i === value.length - 1 ? "" : undefined}
                  aria-label={language === "th" ? "ชื่อผู้ก่อตั้ง" : "Founder name"}
                  placeholder={tr("Full name *","ชื่อ-นามสกุล *")}
                  aria-required={requiredName}
                  aria-invalid={requiredName && i === 0 && !value.some(f => f.full_name.trim())}
                  className={requiredName && i === 0 && !value.some(f => f.full_name.trim()) ? "border-destructive" : undefined}
                  value={f.full_name}
                  onChange={(e) => update(i, { full_name: e.target.value })}
                />
                <PositionMultiSelect
                  language={language}
                  value={parsePositions(f.position)}
                  onChange={(next) => update(i, { position: next.join(", ") || null })}
                /></>}
                <Input
                  placeholder={tr("LinkedIn URL (optional)","LinkedIn URL (ไม่บังคับ)")}
                  value={f.linkedin_url ?? ""}
                  onChange={(e) => update(i, { linkedin_url: e.target.value })}
                />
              </div>
              {textLang === "th"
                ? <FounderStoryEditor lang="th" bio={fallbackOtherLanguage ? f.bio_th || f.bio : f.bio_th} story={fallbackOtherLanguage ? f.bio_story_th || f.bio_story : f.bio_story_th} year={year} fromSector={!!phraseEn} sales={salesFor?.("th") ?? sales} onChange={patch => update(i, {bio_th: patch.bio, bio_story_th: patch.bio_story})} />
                : <FounderStoryEditor lang="en" bio={fallbackOtherLanguage ? f.bio || f.bio_th : f.bio} story={fallbackOtherLanguage ? f.bio_story || f.bio_story_th : f.bio_story} year={year} fromSector={!!phraseEn} sales={salesFor?.("en") ?? sales} onChange={patch => update(i, patch)} />}
              {switchable && <div className="-mt-1"><LangTag className="!ml-0" /></div>}
              {(!keepOne || value.length > 1) && <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4 mr-1" /> {tr("Remove","ลบ")}
                </Button>
              </div>}
            </div>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={add}
      >
        <Plus className="h-4 w-4 mr-1" /> {tr("Add founder", "เพิ่มผู้ก่อตั้ง")}
      </Button>
    </div>
  );
}
