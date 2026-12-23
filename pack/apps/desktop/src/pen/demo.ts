/** Played on a loop on the pen test page: a title, a paragraph, shapes and every mark. */
export const demo = `import { scene, title, text, rect, circle, arrow, group, highlight, around, wait } from "@notes/studio";

export default scene("Pen test", function* (s) {
  const heading = s.add(title("Mirror molecules", { at: [160, 90] }));
  yield* heading.write();

  const fact = s.add(text("A carbon with four different groups is a chiral centre. Its mirror image cannot be laid on top of it.", { at: [160, 270], width: 760, size: 46 }));
  yield* fact.write();
  const mark = s.add(highlight(fact, { words: "chiral centre" }));
  yield* mark.write();
  const under = s.add(around(fact, "underline", { words: "mirror image" }));
  yield* under.write();

  const box = s.add(rect(1180, 250, 240, 150, { fill: "tint" }));
  const atom = s.add(circle([1650, 325], 80));
  yield* box.write();
  yield* atom.write();
  const bend = s.add(arrow([[1300, 450], [1420, 560], [1560, 540], [1650, 430]]));
  yield* bend.write();

  const label = s.add(text("butan-2-ol", { at: [1330, 600], size: 52 }));
  yield* label.write();
  const ring = s.add(around(label, "circle", { pen: "magenta" }));
  yield* ring.write();

  const list = s.add(group([
    text("0123456789  & ? ! % ( )", { at: [160, 700] }),
    text("The quick brown fox jumps over the lazy dog.", { at: [160, 780] }),
    text("Fünf Gäste, déjà vu, señor, Ångström.", { at: [160, 860] }),
  ]));
  yield* list.write();
  yield* wait(1);
  yield* label.erase();
  yield* wait(1.5);
});
`;
