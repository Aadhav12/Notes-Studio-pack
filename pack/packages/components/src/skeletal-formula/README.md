# Skeletal formula

A structure from atom positions and bonds.

```ts
const c = s.add(skeletalFormula({ atoms: [[0, 0.5], [0.87, 0], [1.74, 0.5], [2.6, 0], [1.74, 1.5]], bonds: [[0, 1], [1, 2], [2, 3], [2, 4]], labels: { 4: "OH" }, tint: [2], name: "butan-2-ol" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `bonds`, `labels`, `name`.
