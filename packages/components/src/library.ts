// What the library panel and the tests show: one worked example of every component.
export interface LibraryEntry {
  name: string;
  title: string;
  category: string;
  about: string;
  /** The props of the example, as script source. */
  example: string;
  /** A method that must be called for the whole thing to be seen. */
  then?: string;
}

export const library: LibraryEntry[] = [
  { name: "sectionTitle", title: "Section title", category: "Text", about: "A tall capital heading with a hand-drawn underline.", example: "{ text: \"Mirror molecules\", note: \"Chirality\" }" },
  { name: "keyNumber", title: "Key number", category: "Text", about: "One large figure and what it means.", example: "{ value: \"96%\", label: \"of amino acids are left-handed\", note: \"in living things\" }" },
  { name: "callout", title: "Callout", category: "Text", about: "A short aside with a coloured lead-in.", example: "{ title: \"Remember\", text: \"A ==chiral centre== has four different groups.\" }" },
  { name: "highlightText", title: "Highlighted text", category: "Text", about: "A sentence with parts under the highlighter.", example: "{ text: \"The two forms are ==non-superimposable== mirror images.\" }" },
  { name: "divider", title: "Divider", category: "Text", about: "A light rule across the page, with an optional label.", example: "{ label: \"next\" }" },
  { name: "labelArrow", title: "Label arrow", category: "Text", about: "A label joined by a straight line to a point. at places the label, point is what it names.", example: "{ text: \"chiral centre\" }" },
  { name: "stepList", title: "Step list", category: "Lists", about: "Numbered steps with large numerals and an optional second line.", example: "{ steps: [\"Find the carbon\", { text: \"Rank the groups\", detail: \"by atomic number\" }] }" },
  { name: "definitionList", title: "Definition list", category: "Lists", about: "Terms in capitals, each with its meaning.", example: "{ items: [{ term: \"Chiral\", meaning: \"not the same as its mirror image\" }, { term: \"Racemate\", meaning: \"an equal mix of both forms\" }] }" },
  { name: "bulletList", title: "Bullet list", category: "Lists", about: "Points marked with small drawn circles, in one or more columns.", example: "{ items: [\"Same formula\", \"Same bonds\", \"Different shape in space\"] }" },
  { name: "checklist", title: "Checklist", category: "Lists", about: "Boxes, ticked where done.", example: "{ items: [{ text: \"Find the centre\", done: true }, { text: \"Rank the groups\" }] }" },
  { name: "compare", title: "Comparison", category: "Lists", about: "Two sides with points and a verdict each.", example: "{ left: { title: \"Butan-1-ol\", points: [\"Two H on C1\"], verdict: \"not chiral\" }, right: { title: \"Butan-2-ol\", points: [\"Four groups on C2\"], verdict: \"chiral\", yes: true } }" },
  { name: "dataTable", title: "Table", category: "Lists", about: "A hand-ruled grid with one row picked out.", example: "{ columns: [\"Isomer\", \"Boiling point\", \"Rotation\"], rows: [[\"R\", \"99 °C\", \"-13°\"], [\"S\", \"99 °C\", \"+13°\"]], highlight: 1, caption: \"butan-2-ol\" }" },
  { name: "progressBar", title: "Progress bar", category: "Progress", about: "A shaded bar with its percentage.", example: "{ label: \"Syllabus\", value: 65 }" },
  { name: "progressRing", title: "Progress ring", category: "Progress", about: "A ring filled as far as the value.", example: "{ value: 72, label: \"yield\" }" },
  { name: "stepTracker", title: "Step tracker", category: "Progress", about: "Where you are in a row of steps.", example: "{ steps: [\"Draw\", \"Rank\", \"Read\"], current: 1 }" },
  { name: "rating", title: "Rating", category: "Progress", about: "A score in filled circles.", example: "{ label: \"Difficulty\", value: 3 }" },
  { name: "statusTag", title: "Status tag", category: "Progress", about: "Done, in progress or to do.", example: "{ kind: \"done\" }" },
  { name: "barChart", title: "Bar chart", category: "Charts", about: "Bars, upright or lying down, with every value written on.", example: "{ data: [{ label: \"A\", value: 3 }, { label: \"B\", value: 7 }], highlight: 1 }" },
  { name: "dotStack", title: "Dot stack", category: "Charts", about: "Small counts as columns of dots.", example: "{ data: [{ label: \"C\", value: 4 }, { label: \"H\", value: 10 }, { label: \"O\", value: 1 }], axis: \"atoms in butan-2-ol\" }" },
  { name: "lineChart", title: "Line chart", category: "Charts", about: "Series over two drawn axes; the first is solid, the rest dashed.", example: "{ series: [{ name: \"R\", points: [[0, 1], [1, 3], [2, 6]] }, { name: \"S\", points: [[0, 6], [1, 4], [2, 1]] }], xTicks: [0, 1, 2], xLabel: \"time\", yLabel: \"amount\" }" },
  { name: "pieChart", title: "Pie chart", category: "Charts", about: "Slices told apart by ink, tint, shading and blank paper.", example: "{ data: [{ label: \"R\", value: 3 }, { label: \"S\", value: 5 }, { label: \"other\", value: 2 }] }" },
  { name: "splitBar", title: "Split bar", category: "Charts", about: "One bar divided into shares.", example: "{ parts: [{ label: \"R\", value: 50 }, { label: \"S\", value: 50 }] }" },
  { name: "numberLine", title: "Number line", category: "Charts", about: "A ruled line with markers and a tinted range.", example: "{ min: -15, max: 15, step: 5, markers: [{ at: 13, label: \"S\" }, { at: -13, label: \"R\" }] }" },
  { name: "timeline", title: "Timeline", category: "Diagrams", about: "Dates along a line.", example: "{ items: [{ when: \"1848\", text: \"Pasteur sorts the crystals\" }, { when: \"1874\", text: \"The tetrahedral carbon\" }] }" },
  { name: "flowSteps", title: "Flow", category: "Diagrams", about: "Tinted boxes joined by arrows.", example: "{ items: [\"Find the centre\", \"Rank\", \"Turn\", \"Name\"] }" },
  { name: "cycle", title: "Cycle", category: "Diagrams", about: "Stages round a loop.", example: "{ items: [\"Bind\", \"React\", \"Release\"], centre: \"enzyme\" }" },
  { name: "equation", title: "Equation", category: "Science", about: "A fraction, with a factor and a highlighted result.", example: "{ left: \"ee\", top: \"R - S\", bottom: \"R + S\", times: \"100\", result: \"60%\" }" },
  { name: "reaction", title: "Reaction", category: "Science", about: "Species either side of an arrow, with conditions.", example: "{ from: [{ formula: \"C~4~H~8~\", name: \"but-2-ene\" }, \"H~2~O\"], to: [\"C~4~H~10~O\"], above: \"H^+^\", below: \"heat\" }" },
  { name: "tetraCentre", title: "Tetrahedral centre", category: "Science", about: "A carbon with two flat bonds, one wedge and one dashed bond.", example: "{ top: \"OH\", left: \"CH~3~\", back: \"H\", front: \"C~2~H~5~\" }" },
  { name: "mirrorPair", title: "Mirror pair", category: "Science", about: "A tetrahedral centre beside its mirror image.", example: "{ top: \"OH\", left: \"CH~3~\", back: \"H\", front: \"C~2~H~5~\" }" },
  { name: "skeletalFormula", title: "Skeletal formula", category: "Science", about: "A structure from atom positions and bonds.", example: "{ atoms: [[0, 0.5], [0.87, 0], [1.74, 0.5], [2.6, 0], [1.74, 1.5]], bonds: [[0, 1], [1, 2], [2, 3], [2, 4]], labels: { 4: \"OH\" }, tint: [2], name: \"butan-2-ol\" }" },
  { name: "flashcard", title: "Flashcard", category: "Study", about: "A question that turns over to its answer. Call turn() when the answer is due.", example: "{ front: \"What makes a carbon chiral?\", back: \"Four different groups.\" }", then: "turn" },
  { name: "quiz", title: "Quiz", category: "Study", about: "A question with options. Call reveal() to mark the right one.", example: "{ question: \"Which is chiral?\", options: [\"Butan-1-ol\", \"Butan-2-ol\"], answer: 1, why: \"C2 has four different groups.\" }", then: "reveal" },
];
