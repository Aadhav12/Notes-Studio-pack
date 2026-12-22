# Split bar

One bar divided into shares.

```ts
const c = s.add(splitBar({ parts: [{ label: "R", value: 50 }, { label: "S", value: 50 }] , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `outline`, `segments`.
