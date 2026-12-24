# Fragment calculator: design

Status: approved 2026-12-24 ("Build web page").

## Intent
Structural engineers designing a protective structure need the design fragment: its weight and the speed at which it hits. UFC 3-340-02 Chapter 2 gives the method, but by hand it means many equations, tables and log charts. This tool does those calculations and shows its working, so the result can be checked and filed.

## Goals
- Four calculators from UFC 3-340-02 (Change 2, 1 Sept 2014), Sections 2-17 to 2-19:
  1. **Casing fragments:** initial speed, design weight, number of fragments, speed on impact.
  2. **Loose objects** (unconstrained secondary fragments), close to and far from the charge.
  3. **Fixed objects** (constrained secondary fragments) that break free.
  4. **Maximum range.**
- Every result shows its steps with equation, table and figure numbers, the design point on the guide's chart, and a warning when an input leaves the guide's limits.
- US or metric inputs and results. Prints as a calculation sheet.
- Reproduces worked examples 2A-13 to 2A-17 in automated tests.

## Non-goals
- Penetration into walls (Chapters 4 and 5), blast loads on structures, ground shock.
- Mass distribution for non-cylindrical casings: the guide has no method (2-17.3.3).
- Splitting a non-uniform casing into equivalent cylinders. The user runs each one and takes the worst.
- Accounts, saved projects, a server.

## Failure would be
A wrong number with no warning, or a chart value read silently outside the printed curve.

## Where the guide disagrees with itself
| Item | Conflict | Rule in this tool |
|---|---|---|
| Eq. 2-60 to 2-63 vs Figure 2-250 | Equations are 1.255 times the chart. The chart's sphere and cylinder labels are swapped: Example 2A-15 reads the line labelled "cylindrical" for a sphere | Use the equations (higher speed). Show the chart-based value |
| Figure 2-248 note | Note divides by P_so; Example 2A-16 divides by p_o. With P_so the impulse would exceed the full reflected impulse | Divide by p_o |
| Eq. 2-59 with 2-60 | Shape factor beta is applied twice | Follow the guide. Warn, and show the speed with beta applied once |
| Table 2-6, unequal sandwich plates | Printed W_c2*g breaks energy balance, which needs W_c2*g^2 | Use g^2 (higher speed for the lighter plate). Show the printed-formula value |
| Eq. 2-55 | Prints (n - 0.2); Figure 2-244 uses (n - 0.25), which gives its printed 0.845 and 1.00 | Use the Figure 2-244 values |
| Just beyond 20 charge radii | Figure 2-248 stops at P_so/p_o = 5, so blast pressures above that have no curve | Use the full reflected impulse (Eq. 2-58). Flagged as this tool's own rule |
| Figure 2-248, wide objects | The chart can give more speed than the full reflected impulse could | Keep the guide's value and warn |
| Example 2A-14 TNT density | Example 0.0558, Table 2-5 0.0588 lb/in3 | Default to Table 2-5. The loaded example uses its own value |

## Approaches considered
1. **Static web page (chosen).** Nothing to install, opens by double-click, handles the log charts well.
2. Excel workbook. Easy to edit, but clumsy at interpolating families of log curves.
3. Python app. Needs an install.

## Constraints
- Opens from disk (`file://`) by double-click and works offline: plain scripts, no ES modules, no build step, no CDN, no run-time dependencies.
- The calculations are separate from the page, so Node can test them.
- Calculations run in the guide's US units, because its constants depend on them. Metric is converted at the edges.
- Chart curves come from the guide's own plot files through a script kept in the repository.
