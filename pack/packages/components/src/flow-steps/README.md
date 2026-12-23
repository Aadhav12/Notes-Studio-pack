# Flow

Tinted boxes joined by arrows.

```ts
const c = s.add(flowSteps({ items: ["Find the centre", "Rank", "Turn", "Name"] , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `boxes`, `arrows`.
