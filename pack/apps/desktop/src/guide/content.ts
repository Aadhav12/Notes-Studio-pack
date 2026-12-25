// The Guide tab. Update it in every phase: a test checks that every script function is mentioned.
export interface Section { title: string; text?: string[]; list?: [string, string][]; code?: string;
  /** An example of several files: each one's name and contents, the main script first. */
  files?: [string, string][] }

export const guide: Section[] = [
  {
    title: "What this is",
    text: [
      "Notes Studio makes handwritten-style explainer videos from code. You write a script, the preview shows the picture at the line you are on, and Export turns it into an MP4.",
      "The tabs along the top are the Editor, the Library of ready-made components, this Guide, a Pen test page and a page of the app's controls.",
    ],
  },
  {
    title: "Your first video",
    text: ["Type this in the Editor. Every change redraws the preview at once. Put the cursor on a line to see the picture at that moment."],
    code: `import { scene, title, text, highlight, wait } from "@notes/studio";

export default scene("My first video", function* (s) {
  const heading = s.add(title("Mirror molecules", { at: [160, 120] }));
  yield* heading.write();

  const line = s.add(text("Some molecules come in two hands.", { at: [160, 300] }));
  yield* line.write();
  yield* s.add(highlight(line, { words: "two hands" })).write();
  yield* wait(2);
});`,
  },
  {
    title: "How a script works",
    list: [
      ["scene(name, body)", "The whole video. Its body runs from top to bottom."],
      ["s.add(thing)", "Puts something on the page. The page is 1920 wide and 1080 high, measured from the top left."],
      ["yield* thing.write()", "Plays an animation and waits for it to finish."],
      ["at: [x, y]", "Where the top left of a thing goes."],
      ["s.time", "The time in the video so far, in seconds."],
    ],
  },
  {
    title: "Things you can draw",
    list: [
      ["text, title", "Handwriting, and tall capitals."],
      ["line, rect, circle, arrow", "Pen shapes."],
      ["path, polygon, strokes", "A curve through points, straight edges, and several lines as one object."],
      ["hatch", "Pencil shading over a box."],
      ["highlight, around", "A highlighter swipe, or a ring, box or underline round something."],
      ["group", "Several things moved and drawn as one."],
    ],
  },
  {
    title: "Marks inside text",
    list: [
      ["[[word]]", "In the pen colour."],
      ["==word==", "Under the highlighter."],
      ["H~2~O", "Subscript."],
      ["x^2^", "Superscript."],
      ["\\\\~", "A backslash shows the mark itself. In a script string, type two."],
    ],
  },
  {
    title: "Animation",
    list: [
      ["write, erase", "Draw with the pen, or take it back."],
      ["fadeIn, fadeOut, fadeTo", "Change how solid something is."],
      ["moveTo, scaleTo, rotateTo", "Move, resize and turn. The pen stays the same width."],
      ["all(a, b)", "Play together."],
      ["sequence(a, b)", "Play one after another."],
      ["stagger(gap, a, b)", "Start each a little after the last."],
      ["loop(n, i => ...)", "Repeat."],
      ["wait(seconds)", "Pause."],
      [".speed(n)", "After any animation: 2 plays it twice as fast, 0.5 half as fast. write().speed(2), all(a, b).speed(2)."],
      ["speed(n, a, b)", "The same for several in a row, or for your own steps."],
      ["{ speed: n }", "Given to scene() or video(), everything in it, waits included. Times given to beat() stay as they are."],
      ["beat(word)", "Wait until a word of the narration is spoken."],
    ],
  },
  {
    title: "Placing things",
    list: [
      ["align, distribute", "Line things up, or space them evenly."],
      ["stack, grid, nextTo", "Pile, tabulate, or put one beside another."],
      ["row, column, spacer", "Lay things out side by side or one under another, with the gaps you choose."],
      ["random(key)", "Numbers that are the same every run. Math.random is not allowed."],
    ],
    text: ["The boxes above the preview show a grid, margins, the centre, object names, and ghosts of where moving things end up. Point at the picture to read coordinates; click an object to jump to its line."],
  },
  {
    title: "Rows and columns",
    text: [
      "row() puts objects side by side and column() one under another. Each takes a list, and gives back one object: add it once, and write() draws its parts in order. at is its top left, gap is the space between neighbours (20 unless you say), and align is top, center or bottom for a row, left, center or right for a column.",
      "spacer(80) makes the space at that point exactly 80, instead of the gap. A spacer() with no number takes up what is left of a row's width or a column's height, so one can push things apart or two can centre them. Rows and columns can go inside each other.",
      "Sizes are measured from each object's box, and a line of text has a little room above and below its letters.",
    ],
    code: `import { scene, title, text, row, column, spacer } from "@notes/studio";

export default scene("Layout", function* (s) {
  const page = column([
    title("Two sides"),
    spacer(80),
    row([text("Left"), spacer(), text("Middle"), spacer(), text("Right")], { width: 1600 }),
    row([text("Close"), text("together")], { gap: 12 }),
  ], { at: [160, 140], gap: 40 });
  yield* s.add(page).write();
});`,
  },
  {
    title: "Maths in a line",
    text: [
      "Put LaTeX between dollar signs inside text(), title() or any component's text, and it is set in the line with the words. Use String.raw, or double each backslash, so that commands such as \\frac reach the app as written.",
      "The line wraps around the maths without breaking it, and grows taller for a fraction. A dollar sign for money is left alone when there is a space or a digit where maths would end; write \\$ to be sure.",
    ],
    code: `import { scene, text } from "@notes/studio";

export default scene("Inline maths", function* (s) {
  yield* s.add(text(String.raw\`Einstein wrote $E = mc^2$, and the roots are $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$.\`, { at: [160, 200], size: 56, width: 1500 })).write();
});`,
  },
  {
    title: "Equations",
    text: [
      "eq takes LaTeX and typesets it in the usual LaTeX fonts, revealing it symbol by symbol in reading order. Hand-drawn maths letters will replace these later. Use String.raw so that backslashes stay as they are.",
      "morph changes it into another equation: symbols that stay slide across, the rest fade out or appear. Most school maths works; stretchy marks such as underbraces and long arrows do not yet.",
    ],
    code: `import { scene, eq, wait } from "@notes/studio";

export default scene("Quadratic", function* (s) {
  const e = s.add(eq(String.raw\`x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\`, { at: [500, 400], size: 80 }));
  yield* e.enter();
  yield* wait(2);
});`,
  },
  {
    title: "Graphs",
    text: [
      "graph makes axes from the x and y ranges you give it. Then add to it: plot for a curve, point, intersect for where two curves cross, intercept for where one meets an axis, and area for shading.",
      "curve.to(newFunction, seconds) moves a curve. Its label and any crossing points on it move with it. Shading stays where it was drawn.",
    ],
    code: `import { scene, graph, wait } from "@notes/studio";

export default scene("Supply shift", function* (s) {
  const g = s.add(graph({ x: [0, 10], y: [0, 10], xLabel: "Quantity", yLabel: "Price", at: [480, 220] }));
  yield* g.enter();
  const demand = g.plot((q) => 9 - 0.8 * q, { label: "D", color: "text" });
  const supply = g.plot((q) => 1 + 0.8 * q, { label: "S" });
  yield* demand.write();
  yield* supply.write();
  const e = g.intersect(demand, supply, { label: "E", guides: true });
  yield* e.write();
  yield* wait(1);
  yield* supply.to((q) => 3 + 0.8 * q, 2);
  yield* wait(2);
});`,
  },
  {
    title: "Chemistry",
    text: [
      "molecule draws a skeletal formula from SMILES. Write @ or @@ on a stereocentre to get a wedge or a hashed bond. carbons writes the carbons too, and lonePairs shows the dots. size is the length of a bond.",
      "lewis draws every atom, bond and lone pair, with brackets round an ion. It takes SMILES as well: O=C=O, not CO2.",
      "Point at parts with atom, bond and lonePair: by number in SMILES order, by element such as \"O\", or \"C:2\" for the second carbon. curly draws an arrow between two of them, and half: true makes it a fish-hook. Highlight works on them too.",
    ],
    code: `import { scene, molecule, curly, highlight, wait } from "@notes/studio";

export default scene("SN2", function* (s) {
  const hydroxide = s.add(molecule("[OH-]", { at: [150, 300], size: 130, lonePairs: true }));
  const bromide = s.add(molecule("CBr", { at: [600, 300], size: 170, carbons: true }));
  yield* hydroxide.enter();
  yield* bromide.enter();
  yield* wait(0.5);

  // The hydroxide attacks from the side opposite the bromine.
  const attack = s.add(curly(hydroxide.lonePair("O"), bromide.atom("C")));
  const leave = s.add(curly(bromide.bond("C", "Br"), bromide.atom("Br")));
  yield* attack.write();
  yield* leave.write();
  yield* wait(1);

  // A stereocentre: the SMILES @ gives the wedge.
  const butanol = s.add(molecule("CC[C@H](C)O", { at: [1200, 500], size: 140, label: "butan-2-ol" }));
  yield* butanol.enter();
  yield* s.add(highlight(butanol.atom("C:3"))).write(0.4);
  yield* wait(2);
});`,
  },
  {
    title: "Narration",
    text: [
      "Press Narration in the Editor and choose a recording. Then give it word timings. Timing the words automatically is disabled for now. Import a subtitle file (SRT or VTT) or a list of words with times, or tap them: type what is said, play the recording and press Space as each word begins.",
      "Point at a word in the strip to check its timing. beat(\"mirror\") waits until that word is next spoken. A phrase works too: beat(\"mirror images\"). Capitals and punctuation do not matter. If the word is not said, or has already gone by, the line under the editor says so.",
      "The strip at the bottom shows the sound and its words. Press Play to hear it against the picture, or click a word to jump to it. The video lasts at least as long as the recording, and Export uses the recording as its sound.",
    ],
    code: `import { scene, title, text, beat } from "@notes/studio";

export default scene("Narrated", function* (s) {
  yield* beat("mirror");
  yield* s.add(title("Mirror molecules", { at: [160, 140] })).write(1.5);
  yield* beat("hands");
  yield* s.add(text("Some molecules come in two hands.", { at: [160, 320] })).write();
});`,
  },
  {
    title: "Timelines and diagrams",
    text: [
      "lanes draws a timeline with a row for each thing followed. An event has a year, or any number, and may run to another with to.",
      "diagram takes a list of links, [from, to] or [from, to, label], makes a box for each name and lays them out. direction is \"right\" or \"down\". box(name) and link(from, to) pick a part to highlight.",
    ],
    code: `import { scene, lanes, diagram } from "@notes/studio";

export default scene("Timelines", function* (s) {
  const history = s.add(lanes({
    at: [160, 120], from: 1800, to: 1900,
    lanes: [
      { name: "Pasteur", events: [{ at: 1822, to: 1895 }, { at: 1848, text: "crystals" }] },
      { name: "Kekule", events: [{ at: 1865, text: "benzene ring" }] },
    ],
  }));
  yield* history.enter();

  const d = s.add(diagram({ at: [240, 620], links: [["light", "leaf"], ["water", "leaf"], ["leaf", "sugar", "makes"]] }));
  yield* d.enter();
});`,
  },
  {
    title: "Maps",
    text: [
      "map draws the countries of the world. highlight shades them by their English names, focus zooms to them, markers labels places and routes draws arrows the short way round. Places are [longitude, latitude]. projection is \"equal\", \"mercator\" or \"globe\".",
      "states draws the borders inside a country: Australia, Brazil, Canada, China, India, Indonesia, Russia, South Africa and the United States of America. highlight and focus take state names too. names writes the names of what is shaded, or of every state with \"all\", leaving out those too small. graticule adds lines of longitude and latitude. lineWidth sets how thick the lines are, 0.5 of the pen unless set. labelBackground puts a patch of the paper colour behind names and marker labels so they stay readable.",
    ],
    code: `import { scene, map } from "@notes/studio";

export default scene("Route", function* (s) {
  const world = s.add(map({
    at: [210, 180], width: 1500, highlight: ["India", "United Kingdom"],
    markers: [{ at: [77.2, 28.6], text: "Delhi" }, { at: [-0.1, 51.5], text: "London" }],
    routes: [{ from: [77.2, 28.6], to: [-0.1, 51.5] }],
  }));
  yield* world.enter(4);
  yield* world.fadeOut();

  const india = s.add(map({ at: [510, 90], width: 900, height: 900, states: "India", highlight: ["Kerala", "Gujarat"], names: true, labelBackground: true }));
  yield* india.enter(4);
});`,
  },
  {
    title: "Circuits",
    text: [
      "circuit places parts between points of a grid. Each is [kind, from, to, label]. The kinds are wire, resistor, capacitor, inductor, battery, source, lamp, switch, diode, ammeter, voltmeter and ground. A dot is drawn where three or more ends meet. part(label) picks one out.",
    ],
    code: `import { scene, circuit, highlight } from "@notes/studio";

export default scene("Circuit", function* (s) {
  const c = s.add(circuit({
    at: [500, 300], unit: 280,
    parts: [
      ["battery", [0, 1], [0, 0], "9 V"],
      ["switch", [0, 0], [1, 0], "S"],
      ["resistor", [1, 0], [2, 0], "R"],
      ["lamp", [2, 0], [2, 1], "L"],
      ["wire", [2, 1], [0, 1]],
    ],
  }));
  yield* c.enter(3);
  yield* s.add(highlight(c.part("R"))).write();
});`,
  },
  {
    title: "Several scenes",
    text: [
      "video(name, [first, second]) plays scenes one after another. When a scene ends, what it drew fades away before the next begins. between sets how long that takes, and 0 cuts straight over. A scene made with keep: true leaves its drawing on screen for the next.",
      "Beat times given to a scene are counted from that scene's start. The timeline names each scene; press a name to jump to it.",
      "A scene can have its own file: press Files, type a name and press New scene. It is made in a scenes folder next to your script and imported for you, ready to go in the list.",
    ],
    code: `import { scene, video, title, text, wait } from "@notes/studio";

const opening = scene("Opening", function* (s) {
  yield* s.add(title("Cells", { at: [160, 140] })).write();
  yield* wait(1);
});

const facts = scene("Facts", function* (s) {
  yield* s.add(text("Every living thing is made of them.", { at: [160, 420], size: 56 })).write();
  yield* wait(2);
});

export default video("Cells", [opening, facts]);`,
  },
  {
    title: "Your own drawings",
    text: [
      "drawing() turns several objects into one picture you can place as often as you like. Return the objects in the order they are drawn. Coordinates are used exactly as written: [0, 0] is the drawing's top left, and at says where that point goes in a scene. Give it a size, { size: [600, 400] }, and the preview outlines that box while you work on the file; width then scales the box, so adding parts never changes how big the others come out.",
      "Name colours by their job: primary (the pen colour), tint, text, quiet, rule or paper. The drawing then follows whatever paper and pen the video uses, and pen: gives one copy a colour of its own.",
      "enter draws it, and part(name) picks out an object inside it to animate or highlight. Give that object a name when you make it.",
      "To keep a drawing in its own file, press Files, type a name and press New drawing. It goes in a drawings folder next to your script, with the import line written for you. Open it from Files to see it on its own while you edit; Back returns to your script. A file can also export several drawings by name.",
    ],
    code: `import { scene, drawing, circle, text, highlight, wait } from "@notes/studio";

const cell = drawing((options: { label?: string }) => [
  circle([200, 200], 190, { color: "primary", fill: "tint" }),
  circle([240, 180], 60, { color: "primary", fill: "paper", name: "nucleus" }),
  text(options.label ?? "cell", { at: [150, 300], name: "label" }),
], { size: [400, 400] });

export default scene("Cells", function* (s) {
  const plant = s.add(cell({ at: [200, 300], label: "plant cell" }));
  yield* plant.enter(2);
  const other = s.add(cell({ at: [1100, 300], width: 300, pen: "magenta" }));
  yield* other.enter(1.5);
  yield* s.add(highlight(plant.part("label"))).write();
  yield* wait(1);
});`,
  },
  {
    title: "Labelling things",
    text: [
      "labelArrow draws a straight line from a label to the thing it names. at is where the label goes (its top left) and point is where the line ends, so moving one does not disturb the other. head: false leaves off the arrow head.",
      "It works in a scene and inside a drawing, where both positions are the drawing's own.",
    ],
    code: `import { scene, drawing, circle, wait } from "@notes/studio";
import { labelArrow } from "@notes/components";

const cell = drawing(() => [
  circle([550, 300], 190, { color: "primary", fill: "tint" }),
  circle([590, 280], 60, { color: "primary", fill: "paper" }),
  labelArrow({ text: "nucleus", at: [830, 60], point: [630, 240] }),
  labelArrow({ text: "membrane", at: [30, 460], point: [400, 415] }),
], { size: [1100, 600] });

export default scene("Labels", function* (s) {
  yield* s.add(cell({ at: [400, 240] })).enter(3);
  yield* wait(1);
});`,
  },
  {
    title: "Keeping a drawing in Assets",
    text: [
      "Open a drawing's own file and press Add to Assets to keep it in the Assets tab with your pictures. Any video can then use it by name, with no import: asset(\"cell\", { at: [400, 240] }). at places the drawing's top left, its [0, 0], and width, scale, pen and the drawing's own settings work as before.",
      "It keeps its colour roles, so it follows the paper and pen. The copy in Assets is taken when you press the button: after changing the file, press it again to update it.",
    ],
  },
  {
    title: "Using several files",
    text: [
      "A long video is easier to work on in pieces. Each video is a folder holding its main script, main.ts, and folders for its scenes, drawings and components. One video cannot see another's.",
      "1. Press Save and name the video first. 2. Press Files, type a name such as intro, and press New scene or New drawing. The file is made with a starter in it, and the line that imports it is written at the top of your script. 3. Use it: put a scene in the list given to video(), or call a drawing inside a scene.",
      "To edit a file, press Files and Open beside its name. It previews on its own. Save it, then press Back to return to your main script, which picks up the change.",
      "A file hands over what it exports. export default is imported under any name; a file can also export several things by name, imported in braces. From your main script the path starts ./scenes or ./drawings; from one of those files, a drawing is at ../drawings. A file made some other way is found too, if it is a .ts file in one of the three folders with a name of letters and digits.",
    ],
    files: [
      ["lesson.ts (your main script)", `import { video } from "@notes/studio";
import intro from "./scenes/intro";

export default video("Lesson", [intro]);`],
      ["scenes/intro.ts", `import { scene, wait } from "@notes/studio";
import badge from "../drawings/badge";

export default scene("Intro", function* (s) {
  yield* s.add(badge({ at: [160, 160] })).enter();
  yield* wait(1);
});`],
      ["drawings/badge.ts", `import { drawing, circle } from "@notes/studio";

export default drawing(() => circle([100, 100], 90, { color: "primary", fill: "tint" }));`],
    ],
  },
  {
    title: "Pictures and other assets",
    text: [
      "The Assets tab imports SVG, PNG, JPEG and WebP pictures, and sound files. Assets are kept in the desktop app, so every video can use them.",
      "A picture is sorted into line art, a flat illustration or a photo, and you can change that. Line art is drawn with the pen. A flat illustration has its outlines drawn and then its colours brushed in. A photo is uncovered by broad marker strokes from one corner to the other.",
      "A picture's colours, other than a photo's, become shades of the video's pen, and nothing else: dark colours take the pen itself, lighter ones its middle shade or tint. Black, grey and white stay text, grey and paper. Change the pen or paper and the picture follows. In Clean up, click an area to give it another of these.",
      "Clean up lets you delete stray strokes, change their order, join them and recolour areas. Add to my scene writes the line for you.",
    ],
    code: `import { scene, asset, wait } from "@notes/studio";

export default scene("Picture", function* (s) {
  // "pasteur" and "heart" are ids from your Assets tab.
  const photo = s.add(asset("pasteur", { at: [160, 160], width: 700 }));
  yield* photo.reveal("diagonal", 2, { from: "top-left" });
  const drawing = s.add(asset("heart", { at: [1100, 260], width: 500 }));
  yield* drawing.draw(3);
  yield* wait(2);
});`,
  },
  {
    title: "Components",
    text: [
      "The Library tab shows all of them drawing, with their code and settings. Add to my scene writes one in after the statement your cursor is in.",
      "To make your own: save your video, shift-click objects in the preview, then press Save as component. It goes in the components folder of that video, and appears in the Library. Its text stays changeable; animations from the script are not kept.",
    ],
  },
  {
    title: "Appearance",
    text: ["Paper and Pen at the top change the whole app and the video. Plain mode swaps the handwriting in the app's controls for an ordinary font. Reduce motion stops the app's own animations."],
  },
  {
    title: "Saving and exporting",
    text: ["New starts an empty scene, and Open and Save keep scripts as .ts files. Your latest draft is kept even if you do not save. Export makes a 1920 by 1080 MP4 at 30 frames a second, with an audio file if you choose one."],
  },
  {
    title: "Keys",
    list: [
      ["Ctrl+S", "Save."],
      ["Ctrl+Shift+S", "Save as."],
      ["Ctrl+N", "New."], ["Ctrl+O", "Open."],
      ["Ctrl+Z", "Undo, in the editor."],
      ["F11", "Full screen, and back."],
    ],
  },
];
