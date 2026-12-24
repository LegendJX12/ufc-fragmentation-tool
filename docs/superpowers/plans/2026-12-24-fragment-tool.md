# Fragment Calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A single web page that does the UFC 3-340-02 Chapter 2 fragment calculations and shows its working.

**Architecture:** Plain scripts add to one global, `Frag`. `js/engine/` holds pure calculations in US units, `js/data/` holds generated chart and table data, `js/ui/` holds the page. Node loads the same engine files in tests.

**Tech Stack:** HTML, CSS, JavaScript (no dependencies), `node:test`, Python 3 (data script only).

**Spec:** `docs/superpowers/specs/2026-12-24-fragment-tool-design.md`

## Global Constraints
- Works from `file://`: no `import`/`export`, no `fetch`, no CDN.
- Engine functions take US units and return `{ok:true, values, steps, warnings}` or `{ok:false, errors:[{field,message}]}`.
- `steps`: `{ref, title, formula, sub, result}`. `warnings`: `{level:'limit'|'conflict'|'note', text}`.
- g = 32.2 ft/s2, so M = weight / (32.2 x 12e-6) lb-ms2/in.

## Review Focus
1. Confidence level typed as a percentage (95): error that asks for 0.95.
2. Non-cylindrical casing with "from confidence level": error that asks for a weight.
3. Object inside the charge (R < Re), or scaled distance outside Figure 2-7: error, not a number.
4. Switching units and back: the answer does not change.
5. Numbers typed as "1,000", or blank or text: 1000, or an error at that field.

### Task 1: Chart data and number helpers
Files: `scripts/build_data.py`, `js/data/charts.js`, `js/data/tables.js`, `js/engine/numeric.js`, `tests/numeric.test.js`
Produces: `Frag.charts.f2_7 {pso,is,ir}`, `f2_237 {cylinder,sphere,plate,sandwich}`, `f2_243 [{distance,points}]`, `f2_248 [{v,points}]`, `f2_250 {lineA,lineB}`, `f2_251 {cantilever,fixed}`, `f2_252 points`; `Frag.tables {explosives, drag, steels}`; `Frag.numeric {loglog(points,x) -> y|null, parseNumber(text) -> number|NaN, checker()}`
- [ ] Tests: `loglog` hits end points, returns null outside; figure 2-7 at Z=4.05 gives Pso 46 +/-1 and is 12.5 +/-0.6; `parseNumber("1,000")` = 1000, `parseNumber("1,5")`, `""`, `"abc"` are NaN
- [ ] Run (fail), implement, run (pass), commit

### Task 2: Casing fragments
Files: `js/engine/primary.js`, `tests/primary.test.js`
Produces: `Frag.primary.calc(input)`; input `{shape, gurney, motB, motA, weightMode, di, tc, L, rhoE, rhoC, dCore, dVoid, Wact, Wc, Wc1, Wc2, fluid, Wci, Wa, fragMode, CL, ownWf, Rf}`
- [ ] Tests: Example 2A-13 (MA .294, NT 6016 +/-1%, Wf .78, Nf 300); Example 2A-14 (W 7.57, Wc 8.69, vo 6050 +/-0.5%, vs 5440 +/-1%); every shape against Figure 2-237 curves +/-0.5%; sandwich conserves energy; CL > .9999 uses Eq. 2-43; fluid case takes larger MA; Review Focus 1 and 2
- [ ] Run (fail), implement, run (pass), commit

### Task 3: Range
Files: `js/engine/range.js`, `tests/range.test.js`
Produces: `Frag.range.calc({vo, weight, CD, A, rho, ao}) -> values {X, Y, R, Rcheck, angle, path}`
- [ ] Tests: Example 2A-15 step 7-8 (X .40, R 230 +/-2%); numerical solution within 10% of the chart for X .05 to 900; no-drag limit gives v^2/g; warning above the speed of sound; X outside chart gives R from the numerical solution with a warning
- [ ] Run (fail), implement, run (pass), commit

### Task 4: Loose objects
Files: `js/engine/secondary.js`, `tests/secondary.test.js`
Produces: `Frag.secondary.object(kind, dims) -> {A,H,X,CD,beta,Rt,volume}`, `closeImpulse(charge) -> {i, iChart, regime}`, `loose(input)`
- [ ] Tests: Example 2A-15 (chart-based i 1667 +/-1%, 95 ft/s +/-1%; equation-based 25.5% higher); Example 2A-16 (5.43 ft/s +/-4%); regimes switch at 5.07, 10 and 20 radii; Eq. 2-62 meets 2-63 at 5.25; Review Focus 3
- [ ] Run (fail), implement, run (pass), commit

### Task 5: Fixed objects
Files: `js/engine/secondary.js`, `tests/secondary.test.js`
Produces: `Frag.secondary.fixed(input)`
- [ ] Tests: Example 2A-17 (term .668, V 8.6 ft/s); below .602 speed 0 and `breaksFree:false`; both-ends-fixed threshold 1.491; Figure 2-251 end points
- [ ] Run (fail), implement, run (pass), commit

### Task 6: Units
Files: `js/engine/units.js`, `tests/units.test.js`
Produces: `Frag.units.toUS(dim, x, system)`, `fromUS(dim, x, system)`, `label(dim, system)`, `format(x)`
- [ ] Tests: known conversions; round trip for every unit (Review Focus 4)
- [ ] Run (fail), implement, run (pass), commit

### Task 7: The page
Files: `index.html`, `css/style.css`, `js/ui/*.js`, `fonts/`
- [ ] Forms, live results, working, charts with design point, drawing to scale, examples, units switch, print sheet
- [ ] Check in a browser from `file://`: the four examples show the tested values, unit switch keeps results, bad input shows a field error, phone width and print layout look right, no console errors
- [ ] Commit

### Task 8: README and upload
- [ ] README with numbered steps for a non-programmer; upload once the user has created the repository
