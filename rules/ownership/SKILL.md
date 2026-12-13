# Locate a transient on a splice boundary

Cutphase contract 1 • ownership • Apache-2.0

Use half-open sample spans. For adjacent boundaries L and R the frame owns offsets x with L <= x < R. A transient at R belongs to the following nonempty frame. An offset equal to the clip length is outside this clip. Search for the first boundary strictly greater than x and subtract one from its index. Compare ownership at every internal cut, including a pulse exactly on each edge. A total-length check alone misses a one-sample handoff error.

Offsets count sample frames per channel. For interleaved PCM with C channels, sample frame x begins at scalar index C*x. Never multiply the rate by the number of channels before rounding.
