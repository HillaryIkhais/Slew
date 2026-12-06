# SLEW — Phoenix stop-loss exitability audit

**Generated:** 2026-12-06T19:29:57.334Z
**Venue:** Phoenix Trade public REST API
**Data:** https://perp-api.phoenix.trade/v1/view/markets

## Method

Live L2 order book per market. Long stop modelled as a market sell at the mark price, walking the bid side only inside the slippage band. No book means no denominator.

## Headline

A **$50,000 long** position, exited by a stop-loss allowed to slip **10.0%**, across **41 of 56** active Phoenix perp markets that publish a live order book:

| Outcome | Markets | Share of audited |
| --- | --- | --- |
| Stop would **fully** fill | 31 | 75.6% |
| Stop would **partially** fill | 0 | 0.0% |
| Stop would **not fill at all** | 10 | 24.4% |

**24.4% of audited markets could not absorb a $50,000 long exit inside a 10.0% slippage band.**

Across all audited markets, **$500,000** of that standard position would have remained exposed when the stop fired.

## Worst offenders

| Market | Verdict | Fill ratio | Unfilled at stop | Bid depth within 1% |
| --- | --- | --- | --- | --- |
| ANSEM | NONE | 0.0% | $50,000 | $332 |
| METADAO | NONE | 0.0% | $50,000 | $988 |
| ORCA | NONE | 0.0% | $50,000 | $24,903 |
| ZEC | NONE | 0.0% | $50,000 | $453,457 |
| SKR | NONE | 0.0% | $50,000 | $6,322 |
| PEARL | NONE | 0.0% | $50,000 | $5,549 |
| BP | NONE | 0.0% | $50,000 | $3,121 |
| MEGA | FULL | 100.0% | $0 | $44,247 |
| HYPE | FULL | 100.0% | $0 | $503,886 |
| DRV | FULL | 100.0% | $0 | $26,308 |

## Denominator notes

- Markets listed by Phoenix: **115**
- Active non-commodity perps considered: **56**
- Markets publishing a live order book and therefore auditable: **41**
- Markets with no order book (excluded from the denominator, listed in the JSON): **15**

A market with no order book is not counted as a failure — it is excluded. The denominator is only ever markets we could actually measure.

## Reproduce

```bash
node scripts/run-audit.mjs --notional 50000 --slippage 0.10
```

The live market state changes continuously, so a re-run will produce different numbers. That is the point: the failure rate is a property of live liquidity, not a fixture.
