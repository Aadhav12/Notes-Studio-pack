# Reaction

An equation with names under the formulas and conditions on the arrow. Put reagents above the arrow and conditions below it.

```js
NotesKit.Reaction({"from": [{"formula": "C~2~H~4~", "name": "ethene"}, {"formula": "H~2~O", "name": "steam"}], "to": [{"formula": "C~2~H~5~OH", "name": "ethanol"}], "above": "H~3~PO~4~", "below": "300 °C, 60 atm"})
```

Also takes `accent`, `size` and `still`, like every component.
