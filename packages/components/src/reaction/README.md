# Reaction

Species either side of an arrow, with conditions.

```ts
const c = s.add(reaction({ from: [{ formula: "C~4~H~8~", name: "but-2-ene" }, "H~2~O"], to: ["C~4~H~10~O"], above: "H^+^", below: "heat" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `from`, `arrow`, `to`.
