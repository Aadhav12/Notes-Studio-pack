# Number line

A ruled line with markers and a tinted range.

```ts
const c = s.add(numberLine({ min: -15, max: 15, step: 5, markers: [{ at: 13, label: "S" }, { at: -13, label: "R" }] , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `axis`, `markers`, `range`.
