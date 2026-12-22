import { Composition } from "remotion";

import { AuraFamiliaTrailer, DURACION_FAMILIA } from "./AuraFamiliaTrailer";
import { DURACION_PITCH, FlowAuraPitch } from "./FlowAuraPitch";
import { DURACION_FLOW, FlowAuraTrailer } from "./FlowAuraTrailer";
import { FPS } from "./guion";

export function Root() {
  return (
    <>
      <Composition id="FlowAuraTrailer" component={FlowAuraTrailer} durationInFrames={DURACION_FLOW} fps={FPS} width={1920} height={1080} />
      <Composition id="AuraFamiliaTrailer" component={AuraFamiliaTrailer} durationInFrames={DURACION_FAMILIA} fps={FPS} width={1920} height={1080} />
      <Composition id="FlowAuraPitch" component={FlowAuraPitch} durationInFrames={DURACION_PITCH} fps={FPS} width={1920} height={1080} />
    </>
  );
}
