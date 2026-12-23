/** The components ported so far, one after another, for checking their look and motion. */
export const componentDemo = `import { scene, wait } from "@notes/studio";
import { sectionTitle, callout, stepList, barChart, tetraCentre } from "@notes/components";

export default scene("Components", function* (s) {
  const heading = s.add(sectionTitle({ text: "Mirror molecules", note: "Chirality, in five components", at: [120, 70] }));
  yield* heading.enter();

  const aside = s.add(callout({ title: "Remember", text: "A carbon with ==four different groups== is a [[chiral centre]], such as C2 in CH~3~CH(OH)C~2~H~5~.", at: [120, 360], width: 620 }));
  yield* aside.enter();

  const steps = s.add(stepList({
    steps: ["Find the carbon", { text: "Rank its groups", detail: "by atomic number" }, "Read clockwise: R"],
    at: [120, 660], width: 620,
  }));
  yield* steps.enter();

  const molecule = s.add(tetraCentre({ top: "OH", left: "CH~3~", back: "H", front: "C~2~H~5~", tint: true, caption: "butan-2-ol", at: [1280, 90] }));
  yield* molecule.enter();

  const chart = s.add(barChart({
    title: "Rotation", unit: "°", highlight: 1,
    data: [{ label: "R", value: 13 }, { label: "S", value: 13 }, { label: "mix", value: 2 }],
    at: [1010, 470],
  }));
  yield* chart.enter();
  yield* wait(2);
});
`;
