# Callout

A short aside with a coloured lead-in. The text takes the marks `[[colour]]`, `==highlight==`, `~sub~` and `^sup^`.

```ts
const c = s.add(callout({ title: "Remember", text: "A ==chiral centre== has four different groups.", at: [160, 300] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `title`, `text`.
