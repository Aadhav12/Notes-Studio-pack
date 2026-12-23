# Comparison

Two sides with points and a verdict each.

```ts
const c = s.add(compare({ left: { title: "Butan-1-ol", points: ["Two H on C1"], verdict: "not chiral" }, right: { title: "Butan-2-ol", points: ["Four groups on C2"], verdict: "chiral", yes: true } , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `left`, `right`, `divider`.
