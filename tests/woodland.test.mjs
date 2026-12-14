import {test} from "node:test";
import assert from "node:assert/strict";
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
