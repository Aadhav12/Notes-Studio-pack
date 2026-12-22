# Line chart

Series over two drawn axes; the first is solid, the rest dashed.

```ts
const c = s.add(lineChart({ series: [{ name: "R", points: [[0, 1], [1, 3], [2, 6]] }, { name: "S", points: [[0, 6], [1, 4], [2, 1]] }], xTicks: [0, 1, 2], xLabel: "time", yLabel: "amount" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `axes`, `series`.
