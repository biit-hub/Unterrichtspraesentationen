import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseSlide, splitSlides, collectReferences, outputPath, buildHtml, validate, build, ROOT } from "../scripts/lib.mjs";

test("Folientrennung ignoriert Trennlinien in Code", () => {
  const slides = splitSlides("# A\n\n---\n\n# B");
  assert.equal(slides.length, 2);
});
test("Metadaten und Standardwerte", () => {
  const s = parseSlide("<!-- slide\ntype: assignment\n-->\n## Auftrag", 1);
  assert.equal(s.meta.category, "assignment"); assert.equal(s.meta.layout, "top");
  assert.equal(s.meta.fit, "auto");
  assert.equal(parseSlide("# Titel", 0).meta.type, "title");
});
test("Fit-Metadaten und semantische Slide-Shell werden gerendert", () => {
  const slide=parseSlide("<!-- slide\ntype: content\nfit: off\ntitleSize: 40\ncontentSize: 27\n-->\n## Titel\nText",0);
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:false,generateSlides:false,showImageAttribution:false,showSlideReferences:false}},slides:[slide],refs:{order:[],numbers:{}},sources:{}};
  const html=buildHtml(data);
  assert.match(html,/class="slide-shell"/);
  assert.match(html,/class="slide-content"/);
  assert.match(html,/data-fit="off"/);
  assert.match(html,/data-title-size="40"/);
  assert.match(html,/data-content-size="27"/);
});
test("Quellen erhalten stabile Nummern", () => {
  const refs = collectReferences([{index:1,raw:"A [@zwei] [@eins; @zwei]",meta:{}},{index:2,raw:"[@eins]",meta:{}}]);
  assert.deepEqual(refs.order, ["zwei", "eins"]); assert.equal(refs.numbers.zwei, 1);
});
test("Ausgabepfad folgt Präsentationspfad", () => {
  assert.equal(outputPath(path.join(ROOT,"presentations","lf","thema")), path.join(ROOT,"dist","lf","thema"));
});
test("Build entfernt Codex-Kommentare, behält Notes nur als Notes", () => {
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:false,generateSlides:false,showImageAttribution:true,showSlideReferences:true}},slides:[parseSlide("<!-- slide\ntype: title\n-->\n# T\n<!-- codex\ngeheim\n-->\n<!-- notes\nHinweis\n-->",0)],refs:{order:[],numbers:{}},sources:{}};
  const html=buildHtml(data,new Date("2026-07-20T12:00:00Z"));
  assert.ok(!html.includes("geheim")); assert.match(html,/class="notes">Hinweis/);
});
test("Validierung meldet fehlende Quelle und ungültigen Status", async () => {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"praes-"));
  await fs.writeFile(path.join(dir,"presentation.yml"),"title: T\nlearningField: LF\ntopic: X\nstatus: falsch\n");
  await fs.writeFile(path.join(dir,"slides.md"),"<!-- slide\ntype: title\n-->\n# T [@fehlt]\n\n---\n\n<!-- slide\ntype: content\ncontentSize: 20\n-->\n## Klein\nText\n");
  const original=path.join(ROOT,"presentations","test-temp-validation");
  await fs.mkdir(path.dirname(original),{recursive:true}); await fs.rename(dir,original);
  try {
    const r=await validate(original);
    assert.ok(r.errors.some(e=>e.includes("Unbekannter Status")));
    assert.ok(r.errors.some(e=>e.includes('Quelle "fehlt"')));
    assert.ok(r.warnings.some(e=>e.includes("Manuelle Inhaltsschrift 20 px")));
  }
  finally { await fs.rm(original,{recursive:true,force:true}); }
});
test("Langes Quellenverzeichnis wird aufgeteilt", () => {
  const sources=Object.fromEntries(Array.from({length:13},(_,i)=>[`q${i}`,{type:"own",title:`Q${i}`,author:"A"}]));
  const order=Object.keys(sources), numbers=Object.fromEntries(order.map((k,i)=>[k,i+1]));
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:true,generateSlides:true,showImageAttribution:true,showSlideReferences:true}},slides:[parseSlide("# T",0)],refs:{order,numbers},sources};
  const html=buildHtml(data);
  assert.equal((html.match(/sources-slide/g)||[]).length,3);
  assert.match(html,/data-content-size="21"/);
  assert.match(html,/data-min-content-size="16"/);
});
test("Einzel-Build lässt fremden Output unverändert", async () => {
  const dir=path.join(ROOT,"presentations","test-temp","datum"), other=path.join(ROOT,"dist","test-temp","fremd");
  await fs.mkdir(path.join(dir,"assets"),{recursive:true}); await fs.mkdir(other,{recursive:true});
  await fs.writeFile(path.join(dir,"presentation.yml"),"title: Datum\nlearningField: Test\ntopic: Datum\nstatus: draft\n");
  await fs.writeFile(path.join(dir,"slides.md"),"<!-- slide\ntype: title\n-->\n# Datum\n");
  await fs.writeFile(path.join(other,"marker.txt"),"unverändert");
  try {
    const result=await build(dir,{visualCheck:false});
    assert.equal(await fs.readFile(path.join(other,"marker.txt"),"utf8"),"unverändert");
    const info=JSON.parse(await fs.readFile(path.join(result.out,"build-info.json"),"utf8"));
    assert.equal(info.presentation,"presentations/test-temp/datum");
  } finally {
    await fs.rm(path.join(ROOT,"presentations","test-temp"),{recursive:true,force:true,maxRetries:8,retryDelay:150});
    await fs.rm(path.join(ROOT,"dist","test-temp"),{recursive:true,force:true,maxRetries:8,retryDelay:150});
  }
});
test("Moodle-Paket legt den Präsentationsinhalt an die ZIP-Wurzel", async () => {
  const script=await fs.readFile(path.join(ROOT,"scripts","package-moodle.mjs"),"utf8");
  assert.match(script,/archive\.directory\(out,\s*false\)/);
  assert.doesNotMatch(script,/sources\.yml|slides\.md|presentation\.yml/);
});
