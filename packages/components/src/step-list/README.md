# Step list

Numbered steps with large coloured numerals and an optional second line.

```ts
const c = s.add(stepList({ steps: ["Find the carbon", { text: "Rank the groups", detail: "by atomic number" }], at: [160, 300] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `steps`.
