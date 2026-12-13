# Preserve source phase across video cuts

Cutphase contract 1 • phase • Apache-2.0

Use this rule for constant-rate PCM on a shared zero epoch. At exact video rate N/D and sample rate H per channel, boundary k maps to the nearest integer sample frame B(k) = floor((2*k*H*D + N)/(2*N)). Ties go to the later sample. Evaluate with integers. A clip starting at source frame s needs local boundaries B(s+i) - B(s). Restarting at zero with B(i) forgets fractional phase. Rounding each duration independently can accumulate drift.

For 48000 and 30000/1001, B(1)=1602 and B(2)=3203. The second video frame takes 1601 samples per channel. Five frames always take 8008 here; that total cannot identify their internal cuts. Ask for the source frame index even when the length matches.
