export const sample = `import { scene, title, text, rect, circle, arrow, group, all, stagger, wait, stack, beat } from "@notes/studio";

export default scene("Mirror molecules", function* (s) {
  const heading = s.add(title("Mirror molecules", { at: [160, 110] }));
  yield* heading.write(1.2);

  // Three facts, one under the other
  const facts = [
    "A carbon with four different groups is a chiral centre.",
    "Its mirror image cannot be laid on top of it.",
    "The two forms turn polarised light opposite ways.",
  ].map((line) => text(line, { at: [160, 300], width: 700 }));
  stack(facts, { at: [160, 300], gap: 40 });
  facts.forEach((fact) => s.add(fact));
  yield* stagger(0.4, ...facts.map((fact) => fact.write(1.4)));

  const mirror = s.add(rect(1300, 260, 4, 560, { color: "rule", name: "mirror" }));
  yield* mirror.write(0.6);

  const atom = circle([1120, 540], 60, { fill: "tint" });
  const label = text("C", { at: [1108, 516], color: "ink" });
  const left = s.add(group([atom, label], { name: "left atom" }));
  yield* all(atom.write(0.8), label.write(0.4));

  const pointer = s.add(arrow([[1180, 420], [1300, 360], [1420, 440]]));
  yield* pointer.write(0.7);
  yield* wait(0.5);

  yield* beat("mirror");
  const right = s.add(circle([1484, 540], 60, { fill: "tint", name: "right atom" }));
  yield* right.write(0.8);
  yield* all(left.moveTo([-60, 0], 1), right.moveTo([60, 0], 1));
}, { beats: { mirror: 7 } });
`;
