# Cycle

Stages round a loop.

```ts
const c = s.add(cycle({ items: ["Bind", "React", "Release"], centre: "enzyme" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `items`, `arrows`, `centre`.
