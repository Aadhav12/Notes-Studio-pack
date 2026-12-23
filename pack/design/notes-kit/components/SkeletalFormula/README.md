# SkeletalFormula

A skeletal structure from a list of points and bonds. Bonds are 1, 2, 'wedge' or 'hash'. Check the stereochemistry yourself; the component draws what it’s given.

```js
NotesKit.SkeletalFormula({"name": "carvone", "atoms": [[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5], [0, -2], [1.73, -1], [0, 2], [-0.87, 2.5], [0.87, 2.5]], "bonds": [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 0, 2], [0, 6, 1], [1, 7, 2], [3, 8, "hash"], [8, 9, 1], [8, 10, 2]], "labels": {"7": "O"}, "tint": [3], "scale": 40})
```

Also takes `accent`, `size` and `still`, like every component.
