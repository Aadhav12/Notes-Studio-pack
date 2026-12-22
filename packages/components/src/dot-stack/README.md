# Dot stack

Small counts as columns of dots.

```ts
const c = s.add(dotStack({ data: [{ label: "C", value: 4 }, { label: "H", value: 10 }, { label: "O", value: 1 }], axis: "atoms in butan-2-ol" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `stacks`, `base`.
