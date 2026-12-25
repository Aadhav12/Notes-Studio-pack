import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow, group, text, all, sequence } from "@notes/engine/studio.ts";
import { centred, component, need, scale, type Common } from "../component.ts";

export type Species = string | { formula: string; name?: string };
export interface ReactionProps extends Common {
  from: Species[];
  to: Species[];
  above?: string;
  below?: string;
}

export function reaction(props: ReactionProps) {
  need(props.from, "reaction() from");
  need(props.to, "reaction() to");
  const { size, u } = scale(props);
  const gap = 0.6 * size, small = size * 0.85;
  const drawn: NodeHandle[] = [];
  let x = 0;
  const species = (list: Species[]) => list.map((item, i) => {
    const { formula, name } = typeof item === "string" ? { formula: item, name: undefined } : item;
    if (i) {
      const plus = text("+", { size, color: "ink" });
      plus.data.x = x;
      plus.data.y = -plus.height / 2;
      drawn.push(plus);
      x += plus.width + gap;
    }
    const body = text(formula, { size });
    const under = name ? text(name, { size: small, color: "ink" }) : null;
    const w = Math.max(body.width, under?.width ?? 0);
    body.data.x = x + (w - body.width) / 2;
    body.data.y = -body.height / 2;
    if (under) {
      under.data.x = x + (w - under.width) / 2;
      under.data.y = body.height / 2;
    }
    const node = group(under ? [body, under] : [body], { name: formula });
    drawn.push(node);
    x += w + gap;
    return node;
  });

  const from = species(props.from);
  const condition = (value: string | undefined) => (value ? text(value, { size: small, color: "ink" }) : null);
  const above = condition(props.above), below = condition(props.below);
  const long = Math.max(110 * u, (above?.width ?? 0) + 12 * u, (below?.width ?? 0) + 12 * u);
  const shaft = arrow([[x + 4 * u, 0], [x + long / 2, -2 * u], [x + long - 4 * u, 0]]);
  const written = [above, below].map((node, i) => {
    if (!node) return null;
    const placed = centred(i ? props.below! : props.above!, x + long / 2, 0, long, { size: small, color: "ink" });
    placed.data.y = i ? 8 * u : -placed.height - 6 * u;
    return placed;
  });
  const middle = group([shaft, ...written.filter((w): w is NodeHandle => w !== null)], { name: "arrow" });
  drawn.push(middle);
  x += long + gap;
  const to = species(props.to);
  const products = drawn.slice(drawn.indexOf(middle) + 1);
  const node = component("reaction", props, drawn, { from, arrow: middle, to }, products);
  return Object.assign(node, {
    /** The reactants fade back as the products are written. */
    react: (seconds?: number) => all(...from.map((f) => f.fadeTo(0.45)), sequence(...products.map((p) => p.write(seconds === undefined ? undefined : seconds / products.length)))),
  });
}
