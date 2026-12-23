/** Props every component takes. Each function returns an HTML string. */
export interface Common {
  /** One of NotesKit.accents. Default: the theme's cyan. */
  accent?: 'cyan' | 'magenta' | 'yellow' | 'green' | 'red' | 'blue' | 'purple' | 'orange' | 'graphite';
  /** Font size in px. 20 on screen, 36 on a 1920px slide. */
  size?: number;
  /** True turns off the draw-on animation. */
  still?: boolean;
}
/** A tall capital heading with a hand-drawn underline. */
export interface SectionTitleProps extends Common {
  text: string;
  note?: string;
  underline?: boolean;
}
export function SectionTitle(props: SectionTitleProps): string;
/** One big number with a line that explains it. */
export interface KeyNumberProps extends Common {
  value: string;
  label: string;
  note?: string;
}
export function KeyNumber(props: KeyNumberProps): string;
/** A short aside with a coloured lead-in. */
export interface CalloutProps extends Common {
  title: string;
  text: string;
}
export function Callout(props: CalloutProps): string;
/** Text with key terms in colour or under a highlighter swipe. */
export interface HighlightProps extends Common {
  text: string;
}
export function Highlight(props: HighlightProps): string;
/** A hand-drawn rule, with or without a word in it. */
export interface DividerProps extends Common {
  label?: string;
}
export function Divider(props: DividerProps): string;
/** A label with a curved arrow for pointing at part of a drawing. */
export interface LabelArrowProps extends Common {
  text: string;
  direction?: 'left' | 'right';
}
export function LabelArrow(props: LabelArrowProps): string;
/** Numbered steps with large coloured numerals and an optional second line. */
export interface StepListProps extends Common {
  steps: {text: string; detail?: string}[];
}
export function StepList(props: StepListProps): string;
/** Terms in colour, each with its meaning underneath. */
export interface DefinitionListProps extends Common {
  items: {term: string; meaning: string}[];
}
export function DefinitionList(props: DefinitionListProps): string;
/** Open-circle bullets, in one or more columns. */
export interface BulletListProps extends Common {
  items: string[];
  columns?: number;
}
export function BulletList(props: BulletListProps): string;
/** Tick boxes for things to do or revise. */
export interface ChecklistProps extends Common {
  items: {text: string; done?: boolean}[];
}
export function Checklist(props: ChecklistProps): string;
/** Two columns side by side with a verdict under each. */
export interface CompareProps extends Common {
  left, right: {title: string; points: string[]; verdict?: string; yes?: boolean};
}
export function Compare(props: CompareProps): string;
/** A closed grid drawn in black pen, with headings in colour and answers in black. */
export interface DataTableProps extends Common {
  columns: string[];
  rows: string[][];
  highlight?: number;
  caption?: string;
}
export function DataTable(props: DataTableProps): string;
/** A pencil-shaded bar that fills from left to right. */
export interface ProgressBarProps extends Common {
  value: number;
  max?: number;
  label?: string;
  text?: string;
}
export function ProgressBar(props: ProgressBarProps): string;
/** A circular progress mark with the figure in the middle. */
export interface ProgressRingProps extends Common {
  value: number;
  max?: number;
  label?: string;
  text?: string;
}
export function ProgressRing(props: ProgressRingProps): string;
/** Stages in a row, marked done, now and next. */
export interface StepTrackerProps extends Common {
  steps: string[];
  current: number;
}
export function StepTracker(props: StepTrackerProps): string;
/** Filled circles out of a maximum. */
export interface RatingProps extends Common {
  label: string;
  value: number;
  max?: number;
}
export function Rating(props: RatingProps): string;
/** A small tag that says done, in progress or to do. */
export interface StatusTagProps extends Common {
  kind: 'done' | 'doing' | 'todo';
  text?: string;
}
export function StatusTag(props: StatusTagProps): string;
/** Shaded bars, upright or lying down, with every value written on. */
export interface BarChartProps extends Common {
  data: {label: string; value: number}[];
  unit?: string;
  highlight?: number;
  horizontal?: boolean;
  title?: string;
  max?: number;
}
export function BarChart(props: BarChartProps): string;
/** One dot per item, stacked in pairs. */
export interface DotStackProps extends Common {
  data: {label: string; value: number}[];
  axis?: string;
}
export function DotStack(props: DotStackProps): string;
/** A hand-drawn curve on arrowed axes, with an optional dashed second line. */
export interface LineChartProps extends Common {
  series: {name?: string; points: [number, number][]}[];
  xLabel?, yLabel?: string;
  xTicks?, yTicks?: number[];
  max?: number;
}
export function LineChart(props: LineChartProps): string;
/** A pie with solid, tinted, hatched and plain slices, labelled directly. */
export interface PieChartProps extends Common {
  data: {label: string; value: number}[];
  title?: string;
}
export function PieChart(props: PieChartProps): string;
/** One bar divided into shares. */
export interface SplitBarProps extends Common {
  parts: {label: string; value: number}[];
}
export function SplitBar(props: SplitBarProps): string;
/** A scale with ticks, arrows to key points and an optional tinted range. */
export interface NumberLineProps extends Common {
  min, max: number;
  step?: number;
  markers?: {at: number; label: string}[];
  range?: [number, number];
}
export function NumberLine(props: NumberLineProps): string;
/** Dates along a line, each with a short note. */
export interface TimelineProps extends Common {
  items: {when: string; text: string}[];
}
export function Timeline(props: TimelineProps): string;
/** Tinted boxes joined by arrows. */
export interface FlowStepsProps extends Common {
  items: string[];
}
export function FlowSteps(props: FlowStepsProps): string;
/** Stages around a loop with curved arrows. */
export interface CycleProps extends Common {
  items: string[];
  centre?: string;
}
export function Cycle(props: CycleProps): string;
/** A worked fraction with the answer highlighted. */
export interface EquationProps extends Common {
  left?: string;
  top: string;
  bottom: string;
  times?: string;
  result?: string;
}
export function Equation(props: EquationProps): string;
/** An equation with names under the formulas and conditions on the arrow. */
export interface ReactionProps extends Common {
  from, to: (string | {formula: string; name?: string})[];
  above?, below?: string;
}
export function Reaction(props: ReactionProps): string;
/** A carbon with two flat bonds, one wedge and one dashed bond. */
export interface TetraCentreProps extends Common {
  top, left, back, front: string;
  mirrored?, tint?: boolean;
  caption?: string;
}
export function TetraCentre(props: TetraCentreProps): string;
/** A tetrahedral centre next to its mirror image. */
export interface MirrorPairProps extends Common {
  top, left, back, front: string;
  left_label?, right_label?: string;
}
export function MirrorPair(props: MirrorPairProps): string;
/** A skeletal structure from a list of points and bonds. */
export interface SkeletalFormulaProps extends Common {
  atoms: [number, number][];
  bonds: [from, to, 1 | 2 | 'wedge' | 'hash'][];
  labels?: {[atom]: string};
  tint?: number[];
  name?: string;
  scale?: number;
}
export function SkeletalFormula(props: SkeletalFormulaProps): string;
/** A card that turns over when tapped. */
export interface FlashcardProps extends Common {
  front: string;
  back: string;
}
export function Flashcard(props: FlashcardProps): string;
/** A multiple-choice question that marks itself. */
export interface QuizProps extends Common {
  question: string;
  options: string[];
  answer: number;
  why?: string;
}
export function Quiz(props: QuizProps): string;
export function mount(el: HTMLElement, name: string, props: object): HTMLElement;
