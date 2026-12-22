# Callout

A short aside with a coloured lead-in.

```ts
const c = s.add(callout({ title: "Remember", text: "A ==chiral centre== has four different groups." , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `title`, `text`.
