# SLEW — Phoenix stop-loss exitability audit

**Generated:** 2026-12-06T15:47:13.136Z
**Venue:** Phoenix Trade public REST API
**Data:** https://perp-api.phoenix.trade/v1/view/markets

## Method

Live L2 order book per market. Long stop modelled as a market sell at the mark price, walking the bid side only inside the slippage band. No book means no denominator.

## Headline

A **$50,000 long** position, exited by a stop-loss allowed to slip **1.0%**, across **40 of 56** active Phoenix perp markets that publish a live order book:

| Outcome | Markets | Share of audited |
| --- | --- | --- |
| Stop would **fully** fill | 30 | 75.0% |
| Stop would **partially** fill | 10 | 25.0% |
| Stop would **not fill at all** | 0 | 0.0% |

**25% of audited markets could not absorb a $50,000 long exit inside a 1.0% slippage band.**

Across all audited markets, **$246,565** of that standard position would have remained exposed when the stop fired.

## Worst offenders

| Market | Verdict | Fill ratio | Unfilled at stop | Bid depth within 1% |
| --- | --- | --- | --- | --- |
| ANSEM | PARTIAL | 0.7% | $49,665 | $333 |
| METADAO | PARTIAL | 1.9% | $49,030 | $963 |
| PEARL | PARTIAL | 11.2% | $44,412 | $5,556 |
| XRP | PARTIAL | 50.8% | $24,583 | $25,250 |
| ORCA | PARTIAL | 52.5% | $23,760 | $25,187 |
| DRV | PARTIAL | 58.1% | $20,940 | $26,710 |
| RAY | PARTIAL | 59.1% | $20,461 | $27,893 |
| JTO | PARTIAL | 88.2% | $5,900 | $71,691 |
| MEGA | PARTIAL | 90.0% | $4,986 | $44,639 |
| MET | PARTIAL | 94.3% | $2,828 | $25,045 |

## Denominator notes

- Markets listed by Phoenix: **115**
- Active non-commodity perps considered: **56**
- Markets publishing a live order book and therefore auditable: **40**
- Markets with no order book (excluded from the denominator, listed in the JSON): **16**

A market with no order book is not counted as a failure — it is excluded. The denominator is only ever markets we could actually measure.

## Reproduce

```bash
node scripts/run-audit.mjs --notional 50000 --slippage 0.01
```

The live market state changes continuously, so a re-run will produce different numbers. That is the point: the failure rate is a property of live liquidity, not a fixture.
