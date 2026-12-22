# Progress bar

A shaded bar with its percentage.

```ts
const c = s.add(progressBar({ label: "Syllabus", value: 65 , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `label`, `reading`, `outline`, `fill`.
