# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/2402881618/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/2402881618/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=makefun)

Entry for the make.fun bounty "Fastest Top-10 Word Frequency Sprint in Node".

`main.ts` (Node 22, standard library only) reads the only file in the input
directory (`MAKEFUN_INPUT_DIR`, fallback `/input`) and writes the ten most
frequent lowercase words to the output directory (`MAKEFUN_OUTPUT_DIR`,
fallback `/output`) as `<word> <count>` lines, highest count first, ties in
ascending byte order.

How it is fast: one byte scan over the input Buffer feeds a custom
open-addressing hash table stored in an interleaved `Int32Array`
(start, length, count, hash per slot), so no per-word strings are allocated
while counting. Words are hashed over their first 24 bytes (longer words
also mix in length, tail and middle bytes), and a slot only counts as the
same word after an exact byte comparison, so hash collisions and long
shared-prefix words are handled correctly. The top 10 are selected by
threshold count plus a bounded lexicographic selection among tied words,
without sorting every distinct word.

Run it with:

```sh
node main.ts
```
