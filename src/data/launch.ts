import { parser } from '@lezer/python';

export const launchStarter = '# Kalkış denetimi\nif enerji > 60:\n    kalkis_izni_ver()\nelse:\n    pil_uyarisi_ver()';
export const launchChecks = [40, 59, 60, 85] as const;
export const lessonLaunchChecks = [59, 60, 61, 85] as const;
export const launchThreshold = 60;

export type Energy = typeof launchChecks[number] | typeof lessonLaunchChecks[number];
export type LaunchOutcome = 'warning' | 'launch';
type LaunchError = 'syntax' | 'shape' | 'condition' | 'command' | 'length';
type LaunchCase = { energy: Energy; outcome: LaunchOutcome; passed: boolean; line: number };
type LaunchResult = { status: 'error'; line: number; error: LaunchError }
  | { status: 'check' | 'complete'; cases: LaunchCase[]; conditionLine: number };
type PythonNode = ReturnType<typeof parser.parse>['topNode'];

const comparisons = {
  '>': (a: number, b: number) => a > b,
  '>=': (a: number, b: number) => a >= b,
  '<': (a: number, b: number) => a < b,
  '<=': (a: number, b: number) => a <= b,
  '==': (a: number, b: number) => a === b,
  '!=': (a: number, b: number) => a !== b,
};
const commands = new Map<string, LaunchOutcome>([
  ['kalkis_izni_ver', 'launch'],
  ['pil_uyarisi_ver', 'warning'],
]);

function children(node: PythonNode) {
  const nodes: PythonNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name !== 'Comment') nodes.push(child);
  }
  return nodes;
}

export function runLaunchPython(input: string, checks: readonly Energy[] = launchChecks): LaunchResult {
  const source = input.replace(/\r\n?/g, '\n');
  const line = (offset: number) => source.slice(0, offset).split('\n').length;
  const value = (node: PythonNode) => source.slice(node.from, node.to);
  const error = (code: LaunchError, offset: number): LaunchResult => ({ status: 'error', line: line(offset), error: code });
  if (source.length > 1_600) return error('length', 0);

  const tree = parser.parse(source);
  let syntaxOffset: number | undefined;
  tree.iterate({ enter(node) { if (node.type.isError) syntaxOffset ??= node.from; } });
  if (syntaxOffset !== undefined) {
    const at = syntaxOffset > 0 && source[syntaxOffset - 1] === '\n' ? syntaxOffset - 1 : syntaxOffset;
    return error('syntax', at);
  }

  const statements = children(tree.topNode);
  const statement = statements[0];
  if (statements.length !== 1 || statement?.name !== 'IfStatement' ||
      source.slice(source.lastIndexOf('\n', statement.from - 1) + 1, statement.from).length !== 0) {
    return error('shape', statements[1]?.from ?? statement?.from ?? 0);
  }

  const [keyword, condition, accepted, fallback, rejected, extra] = children(statement);
  if (keyword.name !== 'if' || accepted?.name !== 'Body' ||
      fallback?.name !== 'else' || rejected?.name !== 'Body' || extra) {
    return error('shape', fallback?.from ?? statement.from);
  }
  if (condition?.name !== 'BinaryExpression') return error('condition', condition?.from ?? statement.from);
  const [left, op, right, chain] = children(condition);
  const operator = op && value(op);
  const leftIsEnergy = left?.name === 'VariableName' && value(left) === 'enerji';
  const rightIsEnergy = right?.name === 'VariableName' && value(right) === 'enerji';
  const literal = leftIsEnergy ? right : left;
  if (chain || leftIsEnergy === rightIsEnergy || op?.name !== 'CompareOp' ||
      !operator || !Object.prototype.hasOwnProperty.call(comparisons, operator) || literal?.name !== 'Number' ||
      !/^(?:0|[1-9]\d{0,2})$/.test(value(literal)) || Number(value(literal)) > 100) {
    return error('condition', condition.from);
  }
  const compare = comparisons[operator as keyof typeof comparisons];
  const boundary = Number(value(literal));

  function branch(body: PythonNode) {
    const [colon, instruction, extra] = children(body);
    const call = instruction?.firstChild;
    const name = call?.firstChild;
    const args = call?.getChild('ArgList');
    if (colon?.name !== ':' || extra || instruction?.name !== 'ExpressionStatement' ||
        line(instruction.from) === line(colon.from) || call?.name !== 'CallExpression' ||
        name?.name !== 'VariableName' || !args || children(args).map((node) => node.name).join('') !== '()') {
      return { offset: instruction?.from ?? body.from };
    }
    return { offset: instruction.from, outcome: commands.get(value(name)) };
  }

  const yes = branch(accepted);
  const no = branch(rejected);
  if (!yes.outcome) return error('command', yes.offset);
  if (!no.outcome) return error('command', no.offset);
  const positive = { outcome: yes.outcome, line: line(yes.offset) };
  const negative = { outcome: no.outcome, line: line(no.offset) };
  const cases = checks.map((energy) => {
    const passes = leftIsEnergy ? compare(energy, boundary) : compare(boundary, energy);
    const branch = passes ? positive : negative;
    return { energy, ...branch, passed: (energy >= launchThreshold) === (branch.outcome === 'launch') };
  });
  return { cases, conditionLine: line(condition.from), status: cases.every((trial) => trial.passed) ? 'complete' : 'check' };
}
