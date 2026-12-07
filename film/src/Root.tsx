// Root - registers the master composition and one debug composition per scene.

import { loadFont } from "@remotion/fonts";
import { Composition, staticFile } from "remotion";
import { Master } from "./Master";
import { AlarmScene, GapScene, StairScene } from "./scenes/Open";
import { ActionScene, MechanismScene, VerdictScene } from "./scenes/Mechanism";
import { AuditScene, ContrastScene, LedgerScene } from "./scenes/Evidence";
import { EndCardScene, PayoffScene, ProposalScene } from "./scenes/Close";
import { canvas } from "./theme";
import { FPS, SCENES, TOTAL_FRAMES } from "./timing";
import { KorinMaster } from "./korin/Master";
import korinTiming from "./korin/timing.json";

// SLEW's own type, self-hosted: no network at render time, and the film
// cannot fall back to a different face on the judge's machine.
loadFont({
  family: "Space Grotesk",
  url: staticFile("fonts/space-grotesk-variable-normal-latin.woff2"),
  weight: "300 700",
});
loadFont({
  family: "IBM Plex Mono",
  url: staticFile("fonts/ibm-plex-mono-400-normal-latin.woff2"),
  weight: "400",
});
loadFont({
  family: "IBM Plex Mono",
  url: staticFile("fonts/ibm-plex-mono-500-normal-latin.woff2"),
  weight: "500",
});
loadFont({
  family: "IBM Plex Mono",
  url: staticFile("fonts/ibm-plex-mono-600-normal-latin.woff2"),
  weight: "600",
});
loadFont({
  family: "Inter",
  url: staticFile("fonts/inter-variable.woff2"),
  weight: "100 900",
});
loadFont({
  family: "Instrument Serif",
  url: staticFile("fonts/instrument-serif-italic.woff2"),
  weight: "400",
  style: "italic",
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Master"
        component={Master}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={canvas.width}
        height={canvas.height}
      />
      <Composition
        id="Korin"
        component={KorinMaster}
        durationInFrames={korinTiming.totalFrames}
        fps={korinTiming.fps}
        width={canvas.width}
        height={canvas.height}
      />
      <Composition
        id="Master-NoSfx"
        component={Master}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={canvas.width}
        height={canvas.height}
        defaultProps={{ sfx: false }}
      />

      <Composition id="Scene-Alarm" component={AlarmScene} durationInFrames={SCENES.alarm.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Stair" component={StairScene} durationInFrames={SCENES.stair.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Gap" component={GapScene} durationInFrames={SCENES.gap.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Mechanism" component={MechanismScene} durationInFrames={SCENES.mechanism.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Action" component={ActionScene} durationInFrames={SCENES.action.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Verdict" component={VerdictScene} durationInFrames={SCENES.verdict.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Contrast" component={ContrastScene} durationInFrames={SCENES.contrast.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Audit" component={AuditScene} durationInFrames={SCENES.audit.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Ledger" component={LedgerScene} durationInFrames={SCENES.ledger.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Proposal" component={ProposalScene} durationInFrames={SCENES.proposal.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-Payoff" component={PayoffScene} durationInFrames={SCENES.payoff.duration} fps={FPS} width={canvas.width} height={canvas.height} />
      <Composition id="Scene-EndCard" component={EndCardScene} durationInFrames={SCENES.endcard.duration} fps={FPS} width={canvas.width} height={canvas.height} />
    </>
  );
};
