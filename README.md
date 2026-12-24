# UFC 3-340-02 fragment calculator

A web page that works out fragment weight, speed and range by Chapter 2 of UFC 3-340-02, *Structures to Resist the Effects of Accidental Explosions* (Change 2, 1 September 2014), Sections 2-17 to 2-19. It shows every step, marks your case on the guide's charts, and prints as a calculation sheet.

![The casing fragment calculator showing Example 2A-14](docs/screenshot.png)

## What it calculates

| Calculator | What you get | Guide |
|---|---|---|
| Casing fragments | Design fragment weight, number of fragments, initial speed, speed on impact | 2-17 |
| Loose objects | Speed and range of tools or parts thrown by the blast | 2-18.2 |
| Fixed objects | Whether a bolted or welded member breaks off, and its speed | 2-18.3 |
| Maximum range | How far a fragment or object can travel | 2-19 |

It does not cover fragments going into or through walls (Chapters 4 and 5) or blast loads on structures.

## Open it on your computer

You do not need to install anything.

1. On this GitHub page, click the green **Code** button, then **Download ZIP**.
2. Open your Downloads folder and unzip the file. On Windows, right-click it and choose **Extract All**.
3. Open the unzipped folder and double-click **index.html**. The calculator opens in your browser and works without internet.

## Put it online with a free link

This works if the repository is public.

1. On this GitHub page, click **Settings**, then **Pages** in the left-hand list.
2. Under **Branch**, choose **main**, leave the folder as **/ (root)**, and click **Save**.
3. Wait about a minute and reload the page. Your link appears at the top.

## Use it

1. Choose a calculator from the tabs at the top.
2. Click a worked example to see how it is filled in, then change the values to yours. The results update as you type.
3. Read any red box first: it means your case is outside the guide's limits.
4. Fill in the project boxes and click **Print this sheet**. To save a PDF, choose **Save as PDF** as the printer.

The page does not save or send anything. Closing or reloading it clears your values, so print or save a PDF of what you want to keep.

## Checks against the guide

The tests recalculate the guide's worked examples.

| Example | Result | Guide | This tool |
|---|---|---|---|
| 2A-13 | Design fragment weight | 0.78 oz | 0.778 oz |
| 2A-14 | Initial speed | 6,050 ft/s | 6,052 ft/s |
| 2A-14 | Speed on impact | 5,440 ft/s | 5,416 ft/s |
| 2A-15 | Speed, close to the charge | 95 ft/s | 119.5 ft/s from the equations, 95.3 ft/s from the chart |
| 2A-15 | Range at 95 ft/s | 230 ft | 232.5 ft |
| 2A-16 | Speed, far from the charge | 5.43 ft/s | 5.55 ft/s |
| 2A-17 | Speed after breaking off | 8.6 ft/s | 8.57 ft/s |

Small differences come from the guide rounding its chart readings.

To learn the method, open [Fragment calculations by hand](docs/fragment-calculations-by-hand.docx). This Word document works through all five examples step by step and compares each result with this tool. On its GitHub page, click the download button to open it in Word.

## Where the guide disagrees with itself

| Place | Problem | What this tool does |
|---|---|---|
| Figure 2-250 and Eq. 2-60 to 2-63 | The equations are about 25% higher than the chart, and the chart's sphere and cylinder labels appear to be swapped | Uses the equations and also shows the chart's answer |
| Eq. 2-59 and 2-60 | The shape factor β is applied twice, which lowers the speed | Follows the guide and also shows the answer with β applied once |
| Figure 2-248 | Its note divides by the blast pressure, but Example 2A-16 divides by air pressure | Follows the example |
| Table 2-6, two unequal plates | The printed formula does not conserve energy | Uses g², which gives a higher speed, and also shows the printed formula's answer |
| Eq. 2-55 | Prints 0.2 where Figure 2-244 uses 0.25 | Uses the values in Figure 2-244 |
| Just beyond 20 charge radii | Figure 2-248 does not reach pressures this high | Uses the full reflected impulse, and says so |

## For developers

Plain HTML, CSS and JavaScript with no dependencies and no build step.

- `js/engine/` holds the calculations, in US units. `js/ui/` holds the page.
- `js/data/` is generated from the guide's chart files by `scripts/build_data.py`, using the `ufc-data` folder of [UFC-3-340-02-Tools](https://github.com/LegendJX12/UFC-3-340-02-Tools).
- Run the tests with [Node.js](https://nodejs.org) 20 or later:

```bash
npm test
```

## Before you rely on it

This is not an official US Government tool. A qualified engineer must check the results before anyone relies on them.

The code is under the MIT licence. The fonts (Barlow and STIX Two) are under the SIL Open Font License; see `fonts/`.
