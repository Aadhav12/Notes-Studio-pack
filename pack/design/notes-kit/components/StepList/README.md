# StepList

Numbered steps with large coloured numerals and an optional second line. Use when order matters. Put the action in text and the reason in detail. Three to five steps read best.

```js
NotesKit.StepList({"steps": [{"text": "Rank the four groups by atomic number.", "detail": "Br 35, Cl 17, F 9, H 1"}, {"text": "Turn the molecule so the lowest, H, points away from you."}, {"text": "Trace 1 to 2 to 3. Clockwise is [[R]], anticlockwise is [[S]]."}]})
```

Also takes `accent`, `size` and `still`, like every component.
