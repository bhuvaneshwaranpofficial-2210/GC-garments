# Market Mechanics – Strategy 2: SMC + 1H Volume Profile

Files (Pine Script v6):

| File | Type | Chart | Purpose |
|---|---|---|---|
| `MM_Strategy_2_Engine.pine` | `strategy()` | **5M** | All calculations, backtesting, orders, alerts |
| `MM_Strategy_2_Visuals.pine` | `indicator()` | 1H / 15M / 5M | Timeframe-specific BOS, CHoCH, POC, liquidity, entry markers |
| `MM_Strategy_2_Footprint_POC_Validator.pine` | `indicator()` | 1H (Premium+) | Measures estimated POC against the real footprint composite POC |

> **Compile status:** none of these scripts has been compiled yet. TradingView's Pine Editor needs you to be logged in before it will compile anything, so I couldn't do it from the automated browser. The code got a static review only. See §9.

---

## 1. Architecture

```mermaid
flowchart TD
    H1["1H via request.security(expr[1], lookahead_on)\nswing + internal structure, bias, dealing range, profile anchors"] --> VP["Swing-anchored composite profile\nfrom 5M bars: POC, internal POC, VAH/VAL, HVN/LVN (est.)"]
    M15["15M via request.security(expr[1], lookahead_on)\nOB / FVG zones, 15M external liquidity, 15M trend"] --> SM
    VP --> SM
    H1 --> SM
    M5["5M chart\nstructure, liquidity pool, sweeps"] --> SM["Setup state machine\n0 idle → 1 swept → 2 armed → entry"]
    SM --> ORD["strategy.entry / strategy.exit\nrisk sizing, SL, TP, TP1"]
    SM --> AL["alert(): setup, entry, invalidated"]
    ORD --> AL2["alert(): SL / TP hit, order-fill alert_message"]
    SM --> SIG["plot 'MM Signal' (+1 / -1)"] --> VIS["Visuals indicator: LONG/SHORT markers"]
```

Shared definitions (`f_structure`, `f_bias`, `f_anchor`, `Profile`) are copied word for word into every file, so the indicator draws exactly what the engine calculates.

---

## 2. Definitions

| Concept | Exact definition |
|---|---|
| Swing high/low | `ta.pivothigh/low(left, right)`. It is only known `right` bars after the pivot bar. |
| HH / LH, HL / LL | A new pivot compared with the previous pivot on the same side. |
| BOS / CHoCH | The first **close** beyond the latest unbroken pivot. If that break goes against the current trend it's a CHoCH; otherwise it's a BOS. Each pivot can be broken only once. |
| 1H bias (default "Confirmed") | Bullish when trend = up AND (the last break was a BOS, OR an HL pivot has printed since the CHoCH). Bearish is the mirror. Anything else is NEUTRAL, and nothing trades. "Strict" requires a BOS plus HH+HL (LH+LL). "Any break" uses the side of the last break. |
| Internal structure | 1H 2/2 fractals. Used only to anchor the internal POC. |
| 1H dealing range | Bull: last swing low → highest high since then. Bear: last swing high → lowest low since then. Neutral: the last swing high/low. |
| Discount / Premium | Below / above 50% of the dealing range. "Golden Zone" mode means a retracement of 61.8% or more with the range still intact. |
| Swing POC (est.) | Composite profile anchored at the dealing-range origin (bull: swing low time, bear: swing high time), running up to the current bar. |
| Internal POC (est.) | The same calculation, anchored at the latest 1H internal pivot. |
| 15M OB | The last opposing candle (within 10 bars) before a 15M structure break whose largest body over 3 bars is ≥ `m15Disp`×ATR. |
| 15M / 5M FVG | Three-candle gap: `low > high[2]` (bull) or `high < low[2]` (bear), with gap ≥ k×ATR. |
| Active zone | A zone is dropped once price **closes** beyond its far edge, or once it gets older than its age limit. |
| Liquidity | Unswept 5M swing pivots, plus (optionally) previous-day H/L and session H/L. |
| Sweep | Price trades beyond the level and **closes back inside**. If price closes beyond the level, the level is consumed and it doesn't count as a sweep. |

### Volume profile method (important)
- **What the engine uses:** an *estimated* composite. Each 5M bar's volume is spread evenly across the fixed-size price rows its high–low range touches. Those rows are added up from the swing anchor to the current bar, and the POC is the row with the most volume. Everything is labelled "(est.)".
- **Why:** `request.footprint()` only returns per-bar footprints, and only on Premium+ plans. Building the strategy on it would make the engine fail to compile for other users.
- **What the engine never does:** use a volume moving average, or the midpoint of the highest-volume candle.
- **True POC:** `MM_Strategy_2_Footprint_POC_Validator.pine` sums the real per-bar footprint rows (`volume_row.total_volume`) over the same anchor. It then reports the estimate's error in ticks and rows.
- **Row size:** in Auto mode it's dealing range ÷ `vpRows`, fixed whenever the anchor changes. In Fixed mode it's `vpTicks` ticks.
- **Updates:** the profile is rebuilt when the anchor changes. Otherwise it grows by one bar at a time. The POC is exact for the binned data. VAH/VAL and HVN/LVN are recalculated once per hour.

---

## 3. Mechanical rules – LONG (SHORT is an exact mirror)

The short side calls the same function with negated prices, so the two sides can't drift apart.

| Step | Rule | Default |
|---|---|---|
| 1. HTF alignment | 1H bias = bullish. At the sweep bar, `low ≤ 1H equilibrium` (discount). Optional 15M filter: Off / Not opposing / Aligned. | Confirmed, 50%, Off |
| 2. Liquidity sweep | A 5M bar trades below an unswept confirmed 5M swing low (or PDL/session low) and closes back above it. A bar that closes below the swept level before the MSS cancels the setup. | 5M pivots 3/3 |
| 3. MSS | Within `maxSwToMss` bars, a close above the latest unbroken 5M swing high. The candle must be bullish with body ≥ 0.6×ATR14 and body/range ≥ 0.5. It's labelled CHoCH or BOS according to the existing 5M trend. | 24 bars |
| 4. Fibonacci | Anchors: lowest low since the sweep → highest high of the displacement leg. The leg keeps extending until price first trades into the zone, then freezes. Zone = 0.50–0.786 retracement. Nothing is drawn. | 0.5–0.786 |
| 5. Retest | The bar's low reaches the zone and its close holds ≥ the 0.786 level. The same bar must also touch a 5M bullish OB (last bearish candle before the MSS) or an active bullish FVG from the leg, and that zone must overlap the Fib zone. Confirmation options: Touch / **Rejection candle** (bullish close above the zone bottom) / Close beyond zone. | Rejection |
| 5b. Confluence | **POC**: the swing POC, internal POC (or optionally VAH/VAL/HVN) lies within the OB/FVG zone ± tolerance. **15M POI**: the nearest active 15M bullish OB/FVG overlaps the area between the sweep low and the Fib top. The score is POC + POI; at least `minScore` is required, and either can be made mandatory. | tol 0.25×ATR, minScore 1 |
| 6. Risk checks | SL = sweep low − buffer. Stop distance must be between 0.3 and 3.0×ATR14. Target must pass the R:R test (see §4). | |
| Entry | Market order at the **next bar open** after the signal bar closes. | |
| Invalidation | The armed setup is cancelled if price trades through the sweep low, the 1H bias changes, or `maxMssToE` bars pass. Each setup can produce only one trade (one-shot); a new sweep is needed for another. | 36 bars |

---

## 4. Risk management

- **Sizing:** qty = equity × risk% ÷ (stop distance × point value), capped by `maxLev` and rounded down to `qtyStep`.
- **SL:** beyond the sweep extreme, plus an ATR or tick buffer.
- **TP modes:**
  - *Fixed R* (default 2R; you can pick 1.5 / 2 / 2.5 / 3). With `roomCheck`, the trade is skipped if the nearest opposing HTF liquidity (15M swing, 1H external high/leg high, PDH) is closer than Min R:R.
  - *Opposing liquidity*: TP = the nearest of those levels. Skipped if it's closer than Min R:R.
- **Optional TP1:** close `tp1Pct`% at `tp1R`; the rest runs to the main TP.
- **Limits:** max open positions (1–3), max trades per day, session filter, date window, and opposite signals are ignored while a position is open.

---

## 5. Chart visibility (Visuals indicator)

| Chart | Drawn | Never drawn |
|---|---|---|
| 1H | 1H BOS/CHoCH, 1H swing POC line ("POC"), unswept 1H swing liquidity. Internal POC is optional. | 5M/15M marks |
| 15M | 15M BOS/CHoCH (on by default), 15M liquidity (off by default) | POI boxes, POC |
| 5M | 5M BOS/CHoCH, 5M liquidity + PDH/PDL, small "x" sweep marks, LONG/SHORT entries | 1H labels, 1H POC, Fib, OB/FVG boxes |
| Other | nothing | |

Liquidity lines are deleted once a level is swept, broken or expired. The number of BOS/CHoCH marks is capped (20). Drawings are only made on confirmed bars.

**Linking entries:** add both scripts to the 5M chart. Then open Visuals → Settings → *Engine signal* and pick **"MM-S2 Engine: MM Signal"**.

---

## 6. Alerts

The engine uses `alert()` (one per bar close) for these events:
`LONG/SHORT SETUP DETECTED`, `LONG/SHORT ENTRY`, `LONG/SHORT SETUP INVALIDATED`, `STOP LOSS HIT`, `TAKE PROFIT HIT`.
The entry message includes the symbol, timeframe, direction, entry, SL, TP, R:R, 1H POC (est.), BOS/CHoCH, the retest type (OB/FVG), POC and 15M POI confluence, and the score.

Setup (pick **one** option so you don't get duplicate alerts):
1. **Event alerts:** Create Alert → Condition: *MM-S2 Engine* → **"alert() function calls only"**.
2. **Order-fill alerts (webhooks/brokers):** Condition: *MM-S2 Engine* → **"Order fills only"**, Message: `{{strategy.order.alert_message}}`. Entries carry the full entry text, and exits carry `EXIT SL/TP/TP1`.

Alerts only fire in real time, on bar close (`calc_on_every_tick=false`).

---

## 7. Backtesting procedure

1. Use a standard candlestick 5M chart (not Heikin Ashi or Renko) and add `MM_Strategy_2_Engine`.
2. Properties: set capital, commission and slippage to match your market. Defaults are 10,000, 0.04%/side and 2 ticks. Turn on **Bar Magnifier** if your plan allows it; it gives a more realistic intrabar SL/TP order.
3. **In-sample / out-of-sample:** set *Out-of-sample starts at*. Tune only on in-sample data, then read the OOS column of the evaluation table (*Show compact evaluation table*). You can also use the *date window* to run IS and OOS as separate backtests.
4. Test 1.5R / 2R / 2.5R / 3R one at a time using *Fixed R target*.
5. Where the metrics come from:
   - Strategy Tester: net profit, PF, max DD, equity curve, win rate, average win/loss.
   - Evaluation table: average R, expectancy, consecutive wins/losses, long vs short, and session buckets (Asia 00–07, London 07–13, NY 13–21, Off 21–24 UTC), each split into All / IS / OOS.
6. Data depth: the 5M history available limits the sample. Collect **≥ 100 trades** before drawing any conclusion.

**Fill assumptions:** signals are evaluated on bar close and fill at the next open. SL/TP are resting stop/limit orders. Without Bar Magnifier, TradingView assumes an OHLC path inside each bar. The R:R check uses the signal close; the actual fill (next open) can differ slightly.

---

## 8. Settings reference (key defaults)

| Group | Setting | Default |
|---|---|---|
| 1H | Pivots swing 5/3, internal 2/2. Bias Confirmed. Location 50% | |
| VP | Auto rows 50 / Fixed 10 ticks. VA 70%. 3,000 5M bars stored. HVN ≥0.6×POC, LVN ≤0.25×POC | |
| 15M | Pivots 5/3. OB displacement 1.0 ATR. FVG ≥0.25 ATR. 6 zones/side. Age 400. Filter Off | |
| 5M | Pivots 3/3. Displacement 0.6 ATR & 0.5 body ratio. Fib 0.5–0.786. FVG ≥0.1 ATR. OB Wick. Retest Rejection candle | |
| Confluence | Proximity 0.25×ATR. Internal POC on. VA/HVN off. Min score 1 | |
| Risk | 1% risk. 5× leverage cap. 1 position. 3/day. Fixed 2R. Min R:R 1.5. Room check on. Buffer 0.1 ATR. Stop 0.3–3 ATR | |

---

## 9. Validation report

| Phase | Status | Evidence |
|---|---|---|
| 1 – 1H structure | Implemented. **Not compiled** | Static review |
| 2 – Volume profile / POC | Implemented (estimated). True POC validator written. **Not compiled** | Static review |
| 3 – 15M POI & liquidity | Implemented. **Not compiled** | Static review |
| 4 – 5M sweep + MSS | Implemented. **Not compiled** | Static review |
| 5 – Fib / OB / FVG / POC confluence | Implemented. **Not compiled** | Static review |
| 6 – Entry / SL / TP | Implemented. **Not compiled** | Static review |
| 7 – Visual indicator | Implemented. **Not compiled** | Static review |
| 8 – Alerts + strategy | Implemented. **Not compiled** | Static review |
| 9 – Historical / real-time validation | **Not done** | Needs TradingView |

**No backtest results exist, so no claim about profitability is made.**

### Non-repainting audit
- HTF values come from `request.security(..., expr[1], lookahead_on)`, which only uses closed 1H/15M bars. A 1H pivot becomes usable `h1R` hours after the pivot bar, plus the time until the next 1H close.
- Pivot confirmation delays: 1H swing = 3 h, 1H internal = 2 h, 15M = 45 min, 5M = 15 min (all defaults).
- The profile only reads stored bars with time ≥ anchor and ≤ the current bar.
- Strategy state only changes on bar close. Visual drawings are made on `barstate.isconfirmed` only.

### Phase 9 checklist (please run in TradingView)
1. Compile each file and send me any error messages with their line numbers.
2. 1H chart: check that BOS/CHoCH labels match the visible swings, and that POC moves only when the anchor changes or volume accumulates.
3. Compare engine data-window values (`1H bias`, `1H swing POC (est.)`) on 5M with the Visuals indicator on 1H at an hour boundary. They should match.
4. Run the Footprint Validator (Premium+) and record the median estimate error in rows.
5. Replay mode: confirm that signals only print on bar close and don't disappear.
6. Run in-sample, freeze the settings, then run out-of-sample.

---

## 10. Known limitations

1. **Not compiled or backtested yet.** The TradingView login gate blocked automated compilation.
2. The POC is **estimated** from 5M OHLCV (volume spread evenly across each bar's range). The real footprint POC is only available through the separate validator (Premium+).
3. Profile depth is limited to `vpMaxBars` 5M bars (default 3,000 ≈ 10 days of 24h data). An anchor older than that produces a profile that is cut off at the start.
4. The Fib 0% anchor is the sweep extreme, which is confirmed by the MSS rather than by a pivot confirmation delay.
5. Only one 15M zone per side (the nearest active one) is passed to the 5M logic. "1H POI" means the dealing-range location plus the 1H POC; there are no 1H OB/FVG zones.
6. LVN is calculated and shown in the Data Window but isn't used in decisions. No measurable use has been shown for it yet.
7. Previous-day levels follow the symbol's exchange day. The session filter and liquidity session use the timezone you enter.
8. A single 5M bar can't both invalidate one setup and start/confirm a new one in exactly the same way the next bar could. This is an edge case.
9. The R:R is based on the signal close, but the fill happens at the next open. Gaps can make the realised R different.
10. The 3-minute precision entry is not implemented (it's a future enhancement).
