// Root.jsx — composition registry.
// worker/run.mjs selects "HistoryStory" (the video), "Thumbnail" and
// "ReelCover" by id.
// HistoryStory: 720x1280 (short, the default) / 1280x720 (long), 30fps.
// Thumbnail: 1280x720 still. ReelCover: 720x1280 vertical cover still.
import React from "react";
import { Composition } from "remotion";
import { ChibiStory } from "./ChibiStory.jsx";
import { Thumbnail } from "./Thumbnail.jsx";
import { ReelCover } from "./ReelCover.jsx";

const FPS = 30;

const totalSeconds = (shots) =>
  (shots || []).reduce((max, s) => Math.max(max, (s.start ?? 0) + (s.duration || s.durationEst || 3)), 0);

const defaultStoryProps = {
  shots: [
    {
      narration: "Nobody could explain how they built it, until someone found the workers' village.",
      environment: "pyramids",
      timeOfDay: "day",
      camera: "push",
      mood: "epic",
      characters: [{ role: "pharaoh", emotion: "determined", pose: "point", x: -0.6, z: 0, scale: 1, flip: false, prop: null }, { role: "peasant", emotion: "happy", pose: "cheer", x: 0.8, z: 0, scale: 1, flip: true, prop: null }],
      start: 0,
      duration: 4,
    },
    {
      narration: "Archaeologists found bakeries, bone records and tombs of the people who really did the work.",
      environment: "library",
      timeOfDay: "day",
      camera: "pan",
      mood: "curious",
      characters: [
        { role: "scholar", emotion: "happy", pose: "hold", x: -0.9, z: 0, scale: 1, flip: false, prop: "scroll" },
        { role: "explorer", emotion: "worried", pose: "look", x: 0.9, z: 0, scale: 1, flip: true, prop: null },
      ],
      start: 4,
      duration: 4,
    },
  ],
  format: "short",
  seed: 1,
  hookText: "Who really built the pyramids?",
};

const storyMetadata = ({ props }) => {
  const long = props.format === "long";
  return {
    durationInFrames: Math.max(30, Math.ceil(Math.max(totalSeconds(props.shots), props.durationSec || 0) * FPS)),
    width: long ? 1280 : 720,
    height: long ? 720 : 1280,
    fps: FPS,
  };
};

export const Root = () => (
  <>
    <Composition
      id="HistoryStory"
      component={ChibiStory}
      width={720}
      height={1280}
      fps={FPS}
      durationInFrames={240}
      defaultProps={defaultStoryProps}
      calculateMetadata={storyMetadata}
    />
    <Composition
      id="Thumbnail"
      component={Thumbnail}
      width={1280}
      height={720}
      fps={FPS}
      durationInFrames={30}
      defaultProps={{
        thumbnail: { text: "WHO BUILT IT", emotion: "shocked", accent: "red" },
        role: "pharaoh",
      }}
    />
    <Composition
      id="ReelCover"
      component={ReelCover}
      width={720}
      height={1280}
      fps={FPS}
      durationInFrames={30}
      defaultProps={{
        thumbnail: { text: "WHO BUILT IT", emotion: "shocked", accent: "red" },
        role: "pharaoh",
      }}
    />
  </>
);
