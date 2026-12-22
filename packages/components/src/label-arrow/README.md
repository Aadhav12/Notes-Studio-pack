# Label arrow

A note with a curved arrow to point at something.

```ts
const c = s.add(labelArrow({ text: "chiral centre" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `arrow`, `text`.
