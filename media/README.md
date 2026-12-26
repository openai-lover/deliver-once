# English walkthrough

[Watch on the public site](https://deliver-once-kyuminkim.vercel.app/pitch.mp4) · [Transcript](script.en.md) · [Subtitles](captions.en.srt) · [Technical review](qc.json)

The English narration is synthetic speech from OpenAI Sound. This cut shows the production build in Chrome. A separate real-clock interaction checks the verification button. Its visible result and elapsed time are in [capture.json](capture.json). The main walkthrough uses a presentation clock. Video dwell times do not measure the network. The English captions are burned into the video. The final MP4 contains the narration. No separate voice source or credential is bundled.

## Reproduction

Use Node 25, Chrome, FFmpeg with libass and libx264, and ffprobe. Optional native installers in editor target Apple silicon. Other environments can set FFMPEG and FFPROBE to absolute executable paths. From the repository root, install dependencies and run quality control.

```sh
cd media/editor
npm ci
node qc.mjs ../timeline.json
```

Work on a copy. The renderer replaces media outputs. From that same directory, run the following command for a silent take, or append a path to an authorized narration WAV.

```sh
node render.mjs ../timeline.json https://deliver-once-kyuminkim.vercel.app/
```

The public replay can change. Use the recorded revision when matching historic UI states. Inspect the new frames, narration and labels before publishing any new cut.
