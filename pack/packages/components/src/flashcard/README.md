# Flashcard

A question that turns over to its answer. Call `turn()` when the answer is due.

```ts
const c = s.add(flashcard({ front: "What makes a carbon chiral?", back: "Four different groups." , at: [160, 160] }));
yield* c.enter();
yield* c.turn();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `card`, `front`, `back`.
