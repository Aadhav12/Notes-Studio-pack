# Status tag

Done, in progress or to do.

```ts
const c = s.add(statusTag({ kind: "done" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `mark`, `text`.
