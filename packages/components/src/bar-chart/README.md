# Bar chart

Bars, upright or lying down, with every value written on.

```ts
const c = s.add(barChart({ data: [{ label: "A", value: 3 }, { label: "B", value: 7 }], highlight: 1 , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `title`, `axis`, `bars`.
