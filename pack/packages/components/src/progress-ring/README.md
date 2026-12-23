# Progress ring

A ring filled as far as the value.

```ts
const c = s.add(progressRing({ value: 72, label: "yield" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `rings`, `band`, `reading`, `label`.
