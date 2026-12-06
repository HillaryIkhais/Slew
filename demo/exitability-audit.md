# SLEW — Phoenix stop-loss exitability audit

**Generated:** 2026-12-06T17:32:32.775Z
**Venue:** Phoenix Trade public REST API
**Data:** https://perp-api.phoenix.trade/v1/view/markets

## Method

Live L2 order book per market. Long stop modelled as a market sell at the mark price, walking the bid side only inside the slippage band. No book means no denominator.

## Headline

A **$50,000 long** position, exited by a stop-loss allowed to slip **1.0%**, across **36 of 56** active Phoenix perp markets that publish a live order book:

| Outcome | Markets | Share of audited |
| --- | --- | --- |
| Stop would **fully** fill | 26 | 72.2% |
| Stop would **partially** fill | 10 | 27.8% |
| Stop would **not fill at all** | 0 | 0.0% |

**27.8% of audited markets could not absorb a $50,000 long exit inside a 1.0% slippage band.**

Across all audited markets, **$336,083** of that standard position would have remained exposed when the stop fired.

## Worst offenders

| Market | Verdict | Fill ratio | Unfilled at stop | Bid depth within 1% |
| --- | --- | --- | --- | --- |
| BP | PARTIAL | 2.2% | $48,895 | $7,059 |
| SKR | PARTIAL | 12.1% | $43,941 | $6,342 |
| DRV | PARTIAL | 50.3% | $24,863 | $26,403 |
| RAY | PARTIAL | 57.2% | $21,380 | $27,893 |
| CHIP | PARTIAL | 83.0% | $8,477 | $67,120 |
| JUP | FULL | 100.0% | $0 | $166,718 |
| kPEPE | FULL | 100.0% | $0 | $119,777 |
| CRV | FULL | 100.0% | $0 | $127,200 |
| AAVE | FULL | 100.0% | $0 | $146,960 |
| kBONK | FULL | 100.0% | $0 | $66,694 |

## Denominator notes

- Markets listed by Phoenix: **115**
- Active non-commodity perps considered: **56**
- Markets publishing a live order book and therefore auditable: **36**
- Markets with no order book (excluded from the denominator, listed in the JSON): **20**

A market with no order book is not counted as a failure — it is excluded. The denominator is only ever markets we could actually measure.

## Reproduce

```bash
node scripts/run-audit.mjs --notional 50000 --slippage 0.01
```

The live market state changes continuously, so a re-run will produce different numbers. That is the point: the failure rate is a property of live liquidity, not a fixture.
