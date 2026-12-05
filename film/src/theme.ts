// theme.ts - SLEW's Bathymetric tokens.
//
// The film's palette IS the product's palette. A bathymetric instrument is
// dark water, a phosphor readout, one amber trigger line and one alarm
// colour. There is no accent-everywhere and no purple: the accent is the
// data, and the data is either executable or it is not.

export const colors = {
  abyss: "#050D14", // the ground: deep water
  shoal: "#0E2029", // a panel lifted off the ground
  shoalHi: "#16323E", // a panel lit from above
  phosphor: "#37E2D0", // executable liquidity
  amber: "#FFB000", // the trigger and the slippage limit
  alarm: "#FF4D5E", // exposure: liquidity that does not exist
  bone: "#E6E1D4", // type
  boneDim: "rgba(230, 225, 212, 0.58)",
  boneFaint: "rgba(230, 225, 212, 0.30)",
  rule: "rgba(230, 225, 212, 0.13)",
  ruleHi: "rgba(230, 225, 212, 0.28)",
} as const;

export const fonts = {
  display: "Space Grotesk, system-ui, sans-serif",
  mono: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

export const canvas = { width: 1920, height: 1080 } as const;

/** A hairline rule, the film's only divider. */
export const rule = (opacity = 1): string => colors.rule.replace("0.13", `${0.13 * opacity}`);
