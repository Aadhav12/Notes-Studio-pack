# Quiz

A question with options. Call `reveal()` to mark the right one.

```ts
const c = s.add(quiz({ question: "Which is chiral?", options: ["Butan-1-ol", "Butan-2-ol"], answer: 1, why: "C2 has four different groups." , at: [160, 160] }));
yield* c.enter();
yield* c.reveal();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `question`, `options`, `mark`, `why`.
