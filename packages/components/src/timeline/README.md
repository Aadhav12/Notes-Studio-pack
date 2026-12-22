# Timeline

Dates along a line.

```ts
const c = s.add(timeline({ items: [{ when: "1848", text: "Pasteur sorts the crystals" }, { when: "1874", text: "The tetrahedral carbon" }] , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `line`, `items`.
