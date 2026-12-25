# English walkthrough

[Watch on the public site](https://deliver-once-kyuminkim.vercel.app/pitch.mp4) · [Transcript](script.en.md) · [Subtitles](captions.en.srt) · [Technical review](qc.json)

The English narration is synthetic speech generated with OpenAI Sound. The final encode contains the audio. The isolated voice track is excluded. To reuse it for a compatible cut, extract it from a retained copy of this video using FFmpeg. A new take without an audio argument is silent. There is no soundtrack. The English captions are also burned into the video.

The footage is taken from a Chrome session against the deployed demonstration. A scripted clock drives the browser replay, with captures twice per second and at scheduled actions. Pictures are held between captures on a 30 fps timeline. The timeline cannot measure live protocol latency. The evidence panel and presentation label separate experiments. Review stills are in review/. The final public file digest, playback ranges and dropped frame count at 8× are recorded in [the release check](../deployments/release.json). Full local decoding is separate from the accelerated playback check.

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
