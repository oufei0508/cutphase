# Reject ambiguous timeline metadata

Cutphase contract 1 • preflight • Apache-2.0

Before scheduling, require explicit constant frame rate as positive integer numerator and denominator, positive PCM sample rate per channel, shared zero epoch, nonnegative source start frame and a positive frame count. In this profile every video frame must span at least one sample frame. Do not infer a rate from a display label such as 29.97, silently assume the source starts at zero, or substitute a timecode label for a frame index.

For variable frame rate, missing origin, retiming, clock offsets, encoder delay or resampling, stop. Request a timestamp map and the audio clock relationship. This contract assigns discrete samples; it cannot guarantee perceptual sync or click-free playback.
