import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadApp} from "./harness.mjs";

const night = date => ({date,lightsOut:"20:00",onset:"20:30",wake:"06:30",outOfBed:"07:00",
  awakenings:[],naps:[{asleep:"13:00",woke:"14:00"}],notes:""});

test("the local clock sets the greeting and sky, even on the same open diary",()=>{
  const a=loadApp();
  a.fresh();
  for (const [time,greeting,sun] of [["03:59","Tonight",false],["04:00","Good morning",true],
      ["12:00","Good afternoon",true],["17:00","Good evening",false]]){
    a.setNow("2026-12-14T"+time+":00");
    a.fn("drawWoodland")();
    assert.equal(a.document.querySelector("#greeting").textContent,greeting);
    assert.equal(!!a.document.querySelector("#woodland").querySelector("circle"),sun);
  }
});

test("morning entry precedes live tracking until recorded, then bedtime tracking leads",()=>{
  const a=loadApp();
  a.setNow("2026-12-14T07:15:00");
  a.fresh([night("2026-12-12")],{initials:"AB"});
  const child=a.state.children.c1;
  child.assignment={start:"2026-12-13",nights:14};
  a.fn("renderDiary")();
  assert.ok(a.view().children[0].button("+ Add last night"));
  assert.ok(a.view().querySelector(".Toenter"));
  a.setNow("2026-12-14T20:00:00");
  a.fn("renderDiary")();
  assert.ok(a.view().children[0].button("+ Add last night"));
  child.entries["2026-12-13"]=night("2026-12-13");
  a.fn("renderDiary")();
  assert.ok(a.view().children[0].classList.contains("rightnow"));
  assert.equal(a.view().querySelectorAll(".rightnow").length,1);
  assert.equal(a.view().querySelector(".Recorded").textContent,"✓");
});

test("nap stripes reference a separate pattern for each chart",()=>{
  const a=loadApp();
  a.fresh();
  const ids=[false,true].map(preview=>{
    const chart=a.fn("buildChartSVG")([night("2026-12-13")],{preview});
    const id=chart.querySelector("pattern").getAttribute("id");
    assert.equal(chart.children.find(n=>n.getAttribute("class")==="c-nap").getAttribute("style"),"fill:url(#"+id+")");
    return id;
  });
  assert.notEqual(...ids);
});

test("from midnight to 4 am the night in progress is not asked for or marked forgotten",()=>{
  for (const [start,title] of [["2026-12-13","mid-assignment"],["2026-12-03","final night"]]){
    const a=loadApp();
    a.setNow("2026-12-16T23:59:00");
    a.fresh([night("2026-12-14"),night("2026-12-15")],{initials:"AB"});
    a.view().classList.add("active");
    a.state.children.c1.assignment={start,nights:14};
    a.fn("renderDiary")();
    assert.ok(a.view().children[0].button("Lights out now"),title);
    const before=a.view().textContent.match(/\d+ nights? to go/)[0];
    for (const time of ["00:01","02:10","03:59"]){
      a.setNow("2026-12-17T"+time+":00");
      a.fn("liveTick")(false);
      const v=a.view();
      assert.ok(v.children[0].classList.contains("rightnow"),title+" "+time);
      /* either button can be the main one; both are there */
      assert.ok(v.children[0].button("Lights out now") && v.children[0].button("Woke up in the night"));
      assert.ok(v.children[0].button(time<"01" ? "Lights out now" : "Woke up in the night").classList.contains("btn-primary"));
      assert.doesNotMatch(v.textContent,/How was last night|remember last night|Add last night|Finish last night|final night|Share with my/);
      assert.match(v.textContent,/Tonight isn’t over yet/);
      assert.equal(v.textContent.match(/\d+ nights? to go/)[0],before,"the count does not drop at midnight");
      assert.equal(v.querySelector(".Toenter").getAttribute("aria-label").split(" ").pop(),"Tonight");
    }
    /* the open screen turns to the morning by itself */
    a.setNow("2026-12-17T04:00:00");
    a.fn("liveTick")(false);
    assert.match(a.view().children[0].textContent,/Add last night|Add final night/);
  }
});

test("a met plan target never covers the lights-out and out-of-bed arrows",()=>{
  const a=loadApp();
  a.setNow("2026-12-14T08:00:00");
  a.fresh([night("2026-12-13")]);
  a.state.children.c1.plan={v:1,start:"2026-12-13",targets:{bedtime:"20:00",wake:"07:00"},checklist:[]};
  const order=a.fn("buildChartSVG")([night("2026-12-13")],{}).children.map(n=>n.getAttribute("class"));
  const last=c=>order.lastIndexOf(c), first=c=>order.indexOf(c);
  assert.equal(order.filter(c=>c==="c-arrow").length,2);
  assert.equal(order.filter(c=>c==="target-edge").length,2);
  assert.ok(last("c-night")<first("target-edge") && last("target-edge")<first("c-arrow") && last("c-arrow")<first("c-target"));
});

test("a strip keeps scrolled text out of the iPhone status bar",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(html,/body::before\{[^}]*position:fixed;top:0;[^}]*height:env\(safe-area-inset-top,0px\);\s*background:var\(--color-bg\)/);
});
