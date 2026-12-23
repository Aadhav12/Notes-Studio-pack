# DataTable

A closed grid drawn in black pen, with headings in colour and answers in black. Leave the first column heading empty for a comparison grid: the corner stays blank. highlight is optional, counts from 0 and tints one row.

```js
NotesKit.DataTable({"columns": ["", "Oxidation", "Reduction"], "rows": [["Oxygen", "gain", "loss"], ["Hydrogen", "loss", "gain"], ["Electrons", "loss", "gain"], ["Oxid. No.", "increase", "decrease"]]})
```

Also takes `accent`, `size` and `still`, like every component.
