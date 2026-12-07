// KORIN's own tokens, taken from the product stylesheet (mergeset/src/style.css)
// so the film and the interface are the same object.
export const colors = {
  bg: "#06070a",
  panel: "#0d0f15",
  panelHi: "#13161d",
  line: "rgba(232, 234, 237, 0.12)",
  lineHi: "rgba(232, 234, 237, 0.26)",
  text: "#e8eaed",
  dim: "rgba(232, 234, 237, 0.60)",
  faint: "rgba(232, 234, 237, 0.34)",
  cyan: "#22d3ee",
  cyanDim: "rgba(34, 211, 238, 0.16)",
  green: "#4ade80",
  greenDim: "rgba(74, 222, 128, 0.14)",
  red: "#f87171",
  redDim: "rgba(248, 113, 113, 0.13)",
  amber: "#fbbf24",
} as const;

export const fonts = {
  display: "Inter, system-ui, sans-serif",
  mono: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, monospace",
  serif: "Instrument Serif, Georgia, serif",
} as const;

export const canvas = { width: 1920, height: 1080 } as const;

// The real values from the recorded run. Nothing here is invented: the hashes,
// commits, tx and addresses come from demo/recording-new/timeline.json and the
// demo server's state after the take.
export const evidence = {
  chain: "LOCAL HARDHAT CHAIN · chainId 31337",
  contract: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  employer: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  agent: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  evaluator: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  amount: "0.05 ETH",
  workflowId: ".github/workflows/acceptance.yml",
  pinnedHash: "b7b2acbbd3a1e57c61c27890820c3b63db04eea860cf763f6aa644133e5da8d5",
  tamperedHash: "8f7e2e02774367ca",
  baseCommit: "4a67d48a77097b279f24de9eb6dadf21e8701a63",
  cheatCommit: "dfb440537557a52a39aa3f7463a21c0ef9b6abbd",
  fixCommit: "e89d8d7590fe346c9d01ccddac71312e9edee251",
  releaseTx: "0x7a8cf517a3d0179afd79947ee2efa40554fb8a4a99c0d18ff9999f790decb9ae",
  testsCheat: "2 / 3",
  testsFix: "3 / 3",
} as const;

export const short = (hex: string, n = 12): string =>
  hex.length > n ? `${hex.slice(0, n)}…` : hex;
