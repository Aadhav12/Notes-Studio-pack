// TypeScript to JavaScript, wrapping every call with its source location (SPEC 4.2).
import ts from "typescript";
import type { Loc } from "./model.ts";

export interface Compiled {
  code: string;
  locs: Loc[];
  errors: { line: number; message: string }[];
}

const enter = (f: ts.NodeFactory, id: number) =>
  f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier("__at"), "enter"), undefined, [f.createNumericLiteral(id)]);

export function compile(source: string): Compiled {
  const locs: Loc[] = [];

  const addLocations: ts.TransformerFactory<ts.SourceFile> = (context) => (file) => {
    const f = context.factory;
    const visit = (node: ts.Node): ts.Node => {
      const wrap =
        ts.isCallExpression(node) && !ts.isOptionalChain(node) &&
        node.expression.kind !== ts.SyntaxKind.SuperKeyword && node.expression.kind !== ts.SyntaxKind.ImportKeyword;
      const visited = ts.visitEachChild(node, visit, context);
      if (!wrap) return visited;
      const start = file.getLineAndCharacterOfPosition(node.getStart(file));
      const end = file.getLineAndCharacterOfPosition(node.getEnd());
      const id = locs.push({ line: start.line + 1, endLine: end.line + 1, column: start.character + 1 }) - 1;
      return f.createCallExpression(f.createIdentifier("__at"), undefined, [enter(f, id), visited as ts.Expression]);
    };
    return ts.visitNode(file, visit) as ts.SourceFile;
  };

  const out = ts.transpileModule(source, {
    fileName: "scene.ts",
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: false },
    transformers: { before: [addLocations] },
  });
  const errors = (out.diagnostics ?? []).map((d) => ({
    line: d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : 1,
    message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
  }));
  return { code: out.outputText, locs, errors };
}

/** A saved component: translated without locations, so its objects belong to the line that called it. */
export function compilePlain(source: string): Compiled {
  const out = ts.transpileModule(source, {
    fileName: "component.ts",
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: false },
  });
  const errors = (out.diagnostics ?? []).map((d) => ({
    line: d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : 1,
    message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
  }));
  return { code: out.outputText, locs: [], errors };
}
