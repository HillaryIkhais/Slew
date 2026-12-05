# SLEW — Phoenix stop-loss exitability audit

**Generated:** 2026-12-05T10:31:38.585Z
**Venue:** Phoenix Trade public REST API
**Data:** https://perp-api.phoenix.trade/v1/view/markets

## Method

Live L2 order book per market. Long stop modelled as a market sell at the mark price, walking the bid side only inside the slippage band. No book means no denominator.

## Headline

A **$50,000 long** position, exited by a stop-loss allowed to slip **1.0%**, across **53 of 56** active Phoenix perp markets that publish a live order book:

| Outcome | Markets | Share of audited |
| --- | --- | --- |
| Stop would **fully** fill | 32 | 60.4% |
| Stop would **partially** fill | 19 | 35.8% |
| Stop would **not fill at all** | 2 | 3.8% |

**39.6% of audited markets could not absorb a $50,000 long exit inside a 1.0% slippage band.**

Across all audited markets, **$729,648** of that standard position would have remained exposed when the stop fired.

## Worst offenders

| Market | Verdict | Fill ratio | Unfilled at stop | Bid depth within 1% |
| --- | --- | --- | --- | --- |
| METADAO | NONE | 0.0% | $50,000 | $0 |
| ANSEM | NONE | 0.0% | $50,000 | $292 |
| ORE | PARTIAL | 2.2% | $48,902 | $1,093 |
| STONK | PARTIAL | 2.2% | $48,883 | $1,110 |
| PONS | PARTIAL | 2.8% | $48,607 | $59,642 |
| PEARL | PARTIAL | 5.2% | $47,395 | $5,553 |
| BP | PARTIAL | 6.2% | $46,899 | $3,078 |
| SKR | PARTIAL | 9.5% | $45,236 | $5,437 |
| MET | PARTIAL | 20.9% | $39,556 | $10,365 |
| MEGA | PARTIAL | 21.9% | $39,068 | $42,242 |

## Denominator notes

- Markets listed by Phoenix: **115**
- Active non-commodity perps considered: **56**
- Markets publishing a live order book and therefore auditable: **53**
- Markets with no order book (excluded from the denominator, listed in the JSON): **3**

A market with no order book is not counted as a failure — it is excluded. The denominator is only ever markets we could actually measure.

## Reproduce

```bash
node scripts/run-audit.mjs --notional 50000 --slippage 0.01
```

The live market state changes continuously, so a re-run will produce different numbers. That is the point: the failure rate is a property of live liquidity, not a fixture.
