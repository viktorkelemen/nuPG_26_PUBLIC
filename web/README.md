# nuPG 26 Web

A standalone Web Audio adaptation of the upstream Classic synthesis path at commit a97ae4e. Start from the repository root with `uv run --script web/serve.py` and open http://127.0.0.1:8794. The local Python server serves the web app and decodes tables from the original release. Synthesis runs in an AudioWorklet.

Choose a pulsaret and an envelope from the library, or drag across either graph to draw a table. Start the train. The fundamental sets the trigger frequency. Each of three chains plays the shared pulsaret once per grain, with duration equal to the reciprocal of its formant frequency. Amplitude and pan set the mix. The Classic file applies DelayN successively to the trigger passed through each chain, so the delay controls accumulate. Offsets are in milliseconds.

Masks operate in source order. Probability gates clock ticks. Burst/rest advances on admitted ticks. The 16-step sieve advances on burst-admitted ticks. Channel distribution advances on the remaining triggers. The browser interface adds independent chain mutes and a master output level. The initial settings are browser audition settings.

This first port covers a single stereo Classic train, the upstream audio table library, hand drawing, three formant chains, and trigger masks. It uses browser implementations of table interpolation, envelope lookup, stereo panning, saturation and DC blocking. There is no sample-for-sample equivalence claim. The SuperCollider release in the parent directory includes functionality beyond this port, including modulation routing, train automation, preset interpolation, MIDI mapping and the OscOS synthesis path.

Upstream copyright and license are in ../LICENSE.
