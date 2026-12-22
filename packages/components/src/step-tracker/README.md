# Step tracker

Where you are in a row of steps.

```ts
const c = s.add(stepTracker({ steps: ["Draw", "Rank", "Read"], current: 1 , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `steps`, `links`.
