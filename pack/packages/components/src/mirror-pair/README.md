# Mirror pair

A tetrahedral centre beside its mirror image.

```ts
const c = s.add(mirrorPair({ top: "OH", left: "CH~3~", back: "H", front: "C~2~H~5~" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `left`, `mirror`, `right`.
