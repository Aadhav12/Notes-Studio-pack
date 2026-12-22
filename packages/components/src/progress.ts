/** How far along something is, from 0 to 1, and how to say it. */
export function share(props: { value: number; max?: number; text?: string }): { part: number; reading: string } {
  if (!Number.isFinite(props.value)) throw new Error("A progress value must be a number");
  const part = Math.max(0, Math.min(1, props.value / (props.max || 100)));
  return { part, reading: props.text ?? `${Math.round(part * 100)}%` };
}
