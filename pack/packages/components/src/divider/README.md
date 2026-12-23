# Divider

A light rule across the page, with an optional label.

```ts
const c = s.add(divider({ label: "next" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `lines`, `label`.
