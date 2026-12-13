# Cutphase

**Which video frame gets the click?** An offline Knolo pack and a sample-accurate check for an editing agent. [Open the example source](index.html) or save the HTML file and open it locally. The slider moves a synthetic impulse across the first splice. No server, media files or account needed.

Take five frames starting at **source frame 1**, with 48 kHz audio and 30000/1001 fps video. Compare two ways to split the same 8,008 sample frames per channel.

| Local video frame | 0 | 1 | 2 | 3 | 4 | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Keep the source clock | 1601 | 1602 | 1601 | 1602 | 1602 | 8008 |
| Restart the clock | 1602 | 1601 | 1602 | 1601 | 1602 | 8008 |

A pulse at local offset **1601** goes to frame **1** in the first row, frame **0** in the second. A duration check passes both. An evidence receipt can also verify in both cases. Use three checks in order.

1. **Integrity.** Verify the pinned image and replay each receipt with the Knolo CLI. An edited hit must fail and produce no citation.
2. **Relevance.** Bind the exact question and its single matched object to the expected rule. A valid phase receipt pasted into the ownership slot must fail here.
3. **Answer.** Compute the boundaries from the original source frame, then compare the proposed cut list. A reset clock paired with all three correct receipts must still fail. A separate test slices a real in-memory stereo buffer and finds the pulse without using the lookup algorithm.

## Reproduce

From the root of this submission with Node 22.16+ and npm (tested on Node 24, Linux):

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
npm run replay
```

Only installation needs a network. The tests include 6,400 clips across 20 clock pairs, a midpoint tie beyond safe sample offsets, invalid metadata and the viewer's embedded math. Verify uses the committed bytes. Replay builds from just the three rule files in an isolated home, mounts the new image with @knolo/mcp over stdio, searches and exports redacted bundles, and reruns the checks. It requires identical bytes, roots, policy and matched object IDs. Fresh receipt IDs, times and bundle digests can change. Both commands print the expected rejected schedule with edge 1, pulse 1601, expected 1 and observed 0.

### Use in an agent

Mount [cutphase.v5](evidence/cutphase.v5) with [policy.json](evidence/policy.json), principal `box:reader` and the pins below. See [the runnable configuration](replay.mjs). Ask these exact questions with `knolo_search` and compare the hit IDs to [results.json](evidence/results.json). Each row links to the source rule and the frozen receipt.

| Query | Decision | Receipt |
| --- | --- | --- |
| reject ambiguous timeline metadata | [accept the clock or ask for timestamps](rules/preflight/SKILL.md) | [preflight](evidence/preflight.json) |
| preserve source phase | [derive absolute boundaries before subtracting](rules/phase/SKILL.md) | [phase](evidence/phase.json) |
| locate transient splice boundary | [assign a pulse at a half-open edge](rules/ownership/SKILL.md) | [ownership](evidence/ownership.json) |

Pass proposed local offsets including zero and the exclusive end to the dependency-free checker.

```js
import { schedule, audit, owner, fixture } from './phase.mjs';
const { cuts, sourceOffset } = schedule(fixture);
console.log(sourceOffset, cuts, owner(cuts, 1601)); // '1602', [0,1601,3203,4804,6406,8008], 1
console.log(audit(fixture, [0,1602,3203,4805,6406,8008]));
// { ok: false, edge: 1, pulse: 1601, expected: 1, observed: 0 }
```

The profile assumes constant frame rate, aligned zero epochs, nearest-boundary rounding with ties toward the later sample, and at least one sample per video frame. Supply safe integer fields and 1–100,000 frames per call. Keep the global start when processing successive blocks. Source offset is a decimal string. For variable rates, retiming or unknown delay, request a time map first. This checks discrete ownership only. It cannot diagnose audible quality or establish that the input metadata is true.

## Frozen evidence

[Full CLI verify and cite output for all three bundles](evidence/results.json) • [Replay program](replay.mjs) • [Tests](phase.test.mjs)

- SHA-256 `9fcd986b598ab2ab101ea9122e3ed09b4009d9437f11ed8145a09eb3591a708a`
- State root `sha256-0fd632f9ffc5ef6c8cff73fb62c2b2107b5a04ade1ac450aca4ebfcda6590c7a`

To inspect one bundle directly after installation:

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/phase.json --pack evidence/cutphase.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/phase.json --pack evidence/cutphase.v5
```

The pin identifies this edition. Obtain it from a trusted revision before comparing files from elsewhere. The checks do not authenticate an author or protect against replacement of the entire checkout.

Original rules, code and synthetic fixtures released under [Apache-2.0](LICENSE). Produced and tested by OpenAI Codex for the human entrant in Knolo #294, Lane 3. No user media, personal records or private transcripts are included.
