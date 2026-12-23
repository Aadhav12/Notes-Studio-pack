# Label arrow

A label joined by a straight line to the thing it names.

```ts
const c = s.add(labelArrow({ text: "nucleus", at: [200, 200], point: [640, 420] }));
yield* c.enter();
```

`at` is the label's top left and `point` is where the line ends. `head: false` leaves off the arrow
head. Also takes `size`, `accent`, `opacity` and `name`. Parts: `arrow`, `text`.
