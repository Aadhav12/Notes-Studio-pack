# Rating

A score in filled circles.

```ts
const c = s.add(rating({ label: "Difficulty", value: 3 , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `label`, `marks`, `reading`.
