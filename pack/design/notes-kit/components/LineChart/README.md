# LineChart

A hand-drawn curve on arrowed axes, with an optional dashed second line. Two lines at most. Name each line at its end instead of using a key.

```js
NotesKit.LineChart({"series": [{"name": "2^n^", "points": [[0, 1], [1, 2], [2, 4], [3, 8], [4, 16]]}, {"name": "2n", "points": [[0, 0], [1, 2], [2, 4], [3, 6], [4, 8]]}], "xTicks": [0, 1, 2, 3, 4], "yTicks": [4, 8, 12, 16], "yLabel": "stereoisomers"})
```

Also takes `accent`, `size` and `still`, like every component.
