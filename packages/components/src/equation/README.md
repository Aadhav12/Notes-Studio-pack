# Equation

A fraction, with a factor and a highlighted result.

```ts
const c = s.add(equation({ left: "ee", top: "R - S", bottom: "R + S", times: "100", result: "60%" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `left`, `top`, `bar`, `bottom`, `times`, `result`.
