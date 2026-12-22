# Checklist

Boxes, ticked where done.

```ts
const c = s.add(checklist({ items: [{ text: "Find the centre", done: true }, { text: "Rank the groups" }] , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `items`.
