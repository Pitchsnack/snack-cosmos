import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/i18n/language";
import { useTr } from "@/components/common/edit-info-popup";
import { composeFounderBio, initialFounderStory, plainStoryPart, typeStoryPart, STORY_HINTS, STORY_LINES, type FounderStory, type StoryKey } from "@/lib/founder-story";

export function StoryPart({value, hint, auto, maxLength = 120, onChange}: {value: string; hint: string; auto?: boolean; maxLength?: number; onChange: (v: string) => void}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.textContent !== value) el.textContent = value;
  }, [value]);
  function insertText(text: string) {
    const el = ref.current;
    if (!el) return;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !el.contains(range.commonAncestorContainer)) return;
    const selected = range.toString().length;
    const remaining = Math.max(0, maxLength - (el.textContent?.length ?? 0) + selected);
    const plain = Array.from(text.replace(/[\r\n\u2028\u2029]+/g, " ")).slice(0, remaining).join("");
    range.deleteContents();
    const node = document.createTextNode(plain);
    range.insertNode(node); range.setStartAfter(node); range.collapse(true);
    selection?.removeAllRanges(); selection?.addRange(range);
    onChange(el.textContent ?? "");
  }
  return <span ref={ref} className="founder-story-part" data-auto={auto && value ? "" : undefined} contentEditable="plaintext-only" suppressContentEditableWarning
    role="textbox" tabIndex={0} aria-label={hint.charAt(0).toUpperCase() + hint.slice(1)} aria-placeholder={hint} data-placeholder={hint}
    onKeyDown={e => {if (e.key === "Enter") e.preventDefault();}}
    onPaste={e => {e.preventDefault(); insertText(e.clipboardData.getData("text/plain"));}}
    onBeforeInput={e => {
      const event = e.nativeEvent as InputEvent;
      if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") e.preventDefault();
      if (event.data && (ref.current?.textContent?.length ?? 0) - (window.getSelection()?.toString().length ?? 0) + event.data.length > maxLength) e.preventDefault();
    }}
    onInput={e => {const el = e.currentTarget; const plain = Array.from((el.textContent ?? "").replace(/[\r\n\u2028\u2029]+/g, " ")).slice(0, maxLength).join(""); if (el.textContent !== plain) el.textContent = plain; onChange(plain);}} />;
}

export function FounderStoryEditor({bio, story: saved, year, sales, onChange, lang: forced, fromSector}: {
  fromSector?: boolean;
  bio?: string | null; story?: FounderStory | null; year: string; sales: string; lang?: "en" | "th";
  onChange: (patch: {bio: string; bio_story: FounderStory}) => void;
}) {
  const {language} = useTranslation();
  // Lines follow the story's language (Edit information's text switch); stories saved before keep theirs.
  const lang: "en" | "th" = saved?.lang ?? forced ?? (language === "th" ? "th" : "en");
  const tr = useTr();
  const story = initialFounderStory(bio, saved, lang, year, sales);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const focusOwn = useRef(false);
  useEffect(() => {if (focusOwn.current) {textarea.current?.focus(); focusOwn.current = false;}}, [story.mode]);
  const isAuto = (k: StoryKey) => !!story.parts[k] && (!!story.auto?.[k] || (k === "year" && story.parts.year === year) || (k === "sales" && story.parts.sales.replace(/\s*[–-]\s*/g, "–") === sales.replace(/\s*[–-]\s*/g, "–")));
  const anyAuto = story.mode === "lines" && STORY_LINES[lang].some(line => line.some(t => typeof t !== "string" && isAuto(t[0])));
  function update(next: FounderStory, ownBio = bio ?? "") {
    const current = {...next, lang};
    onChange({bio: current.mode === "lines" ? composeFounderBio(current) : ownBio, bio_story: current});
  }
  return <div className="min-w-0">
    {anyAuto && <span className="founder-story-badge">{tr("✦ Written from your answers", "✦ เขียนจากคำตอบของท่าน")}</span>}
    {story.mode === "own" ? <Textarea ref={textarea} aria-label={tr("About this founder", "เกี่ยวกับผู้ก่อตั้งคนนี้")}
      className="founder-own-bio" maxLength={5000} value={bio ?? ""} onChange={e => update(story, e.target.value)} /> :
      <div className="founder-story" role="group" aria-label={tr("About this founder", "เกี่ยวกับผู้ก่อตั้งคนนี้")}>
        {STORY_LINES[lang].map((line, i) => <div key={i}>{line.map((token, j) => typeof token === "string" ? token :
          <StoryPart key={j} value={story.parts[token[0]]} hint={STORY_HINTS[lang][token[0]]} auto={isAuto(token[0])}
            onChange={v => update(typeStoryPart(story, token[0], v))} />)}</div>)}
      </div>}
    <div className="founder-story-footer">
      <span>{story.mode === "own" ? tr("Your own words.", "ข้อความที่ท่านเขียนเอง") : tr("Click a highlighted part to change it.", "คลิกส่วนที่ไฮไลต์เพื่อแก้ไข")}</span>
      <Button variant="link" type="button" className="h-auto p-0 text-[13px] font-semibold text-link"
        onClick={() => {
          if (story.mode === "lines") {focusOwn.current = true; update({...story, mode:"own"}, composeFounderBio(story, lang));}
          else update({...story, mode:"lines"});
        }}>{story.mode === "own" ? tr("Use the sentences instead", "กลับไปใช้ประโยคสำเร็จรูป") : tr("Write it yourself", "เขียนเอง")}</Button>
    </div>
    {story.mode === "lines" && <>
      <div className="founder-story-legend">
        <span><i data-k="auto" />{tr("From your answers", "จากคำตอบของท่าน")}</span>
        <span><i data-k="hint" />{tr("Still to add", "ยังต้องเพิ่ม")}</span>
        <span><i data-k="own" />{tr("Your own words", "ข้อความของท่านเอง")}</span>
      </div>
      <details className="founder-story-sources">
        <summary>{tr("Where each part comes from", "แต่ละส่วนมาจากไหน")}</summary>
        <ul>{([
          [tr("Year", "ปี"), tr("Year founded", "ปีที่ก่อตั้ง")],
          [tr("What it grew into", "พัฒนาจนเป็นอะไร"), fromSector ? tr("Your answer at Sector", "คำตอบของท่านในขั้นตอนกลุ่มอุตสาหกรรม") : tr("Short description", "คำอธิบายสั้น")],
          [tr("What they lead today", "ปัจจุบันดูแลอะไร"), tr("The founder's Position", "ตำแหน่งของผู้ก่อตั้ง")],
          [tr("Yearly sales", "ยอดขายต่อปี"), tr("Revenue", "รายได้")],
          [tr("What drives most sales", "ยอดขายส่วนใหญ่มาจากอะไร"), fromSector ? tr("Product & Service tags, without the one from Sector", "แท็กสินค้าและบริการ ยกเว้นแท็กจากขั้นตอนกลุ่มอุตสาหกรรม") : tr("First Product & Service Tags", "แท็กสินค้าและบริการแรก ๆ")],
          ...(fromSector ? [[tr("Serves … across …", "ให้บริการ…ทั่ว…"), tr("Market Tags (customers, then places), without the one from Sector", "แท็กตลาด (ลูกค้า แล้วตามด้วยสถานที่) ยกเว้นแท็กจากขั้นตอนกลุ่มอุตสาหกรรม")] as const] : [[tr("Who the customers are", "ลูกค้าคือใคร"), tr("Market Tags about customers", "แท็กตลาดที่บอกกลุ่มลูกค้า")] as const, [tr("Where", "ที่ไหน"), tr("Market Tags that are places, or the province", "แท็กตลาดที่เป็นสถานที่ หรือจังหวัด")] as const]),
          [tr("How many · How long", "กี่ราย · นานเท่าไร"), tr("You add these", "ท่านเพิ่มเอง")],
        ] as const).map(([a, b]) => <li key={a}><b>{a}</b> — {b}</li>)}</ul>
      </details>
    </>}
  </div>;
}