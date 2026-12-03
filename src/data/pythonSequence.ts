import { parser } from '@lezer/python';

type SequenceError = 'syntax' | 'indentation' | 'unsupported' | 'parentheses' | 'arguments' | 'name' | 'limit';
type CommandStep<Command extends string> = { command: Command; line: number };
type Failure = { status: 'error'; line: number; error: SequenceError; steps: [] };
type Result<Command extends string> = Failure
  | { status: 'recipe'; line: number; expected: Command | undefined; steps: CommandStep<Command>[] }
  | { status: 'served' | 'unfinished'; steps: CommandStep<Command>[] };
type PythonNode = ReturnType<typeof parser.parse>['topNode'];

const maxCommands = 24;

function pythonChildren(node: PythonNode) {
  const children: PythonNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (!['(', ')', ',', ':', 'Comment'].includes(child.name)) children.push(child);
  }
  return children;
}

export function runPythonSequence<Command extends string>(input: string, recipe: readonly Command[], loops: boolean, playMismatch = false): Result<Command> {
  const source = input.replace(/\r\n?/g, '\n');
  const program: CommandStep<Command>[] = [];
  const text = (node: PythonNode) => source.slice(node.from, node.to);
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length;
  const indentation = (node: PythonNode) =>
    source.slice(source.lastIndexOf('\n', node.from - 1) + 1, node.from).length;
  const error = (code: SequenceError, at: number): Failure =>
    ({ status: 'error', line: lineOf(at), error: code, steps: [] });
  if (source.length > 1_600) return error('limit', 0);

  const tree = parser.parse(source);
  let invalid: Failure | undefined;
  tree.iterate({
    enter(node) {
      if (!node.type.isError || invalid) return;
      // Missing tokens are often reported just after a line's final character.
      const at = node.from > 0 && source[node.from - 1] === '\n' ? node.from - 1 : node.from;
      invalid = error(node.node.parent?.name === 'Body' ? 'indentation' : 'syntax', at);
    },
  });
  if (invalid) return invalid;

  function readCall(statement: PythonNode, steps: CommandStep<Command>[]): Failure | undefined {
    const call = statement.firstChild;
    if (statement.name !== 'ExpressionStatement' || !call) return error('unsupported', statement.from);
    if (call.name === 'VariableName') return error('parentheses', call.from);
    const name = call.firstChild;
    const args = call.getChild('ArgList');
    if (call.name !== 'CallExpression' || name?.name !== 'VariableName' || !args) {
      return error('unsupported', statement.from);
    }
    const command = recipe.find((item) => item === text(name));
    if (!command) return error('name', name.from);
    if (pythonChildren(args).length) return error('arguments', args.from);
    steps.push({ command, line: lineOf(statement.from) });
  }

  for (const statement of pythonChildren(tree.topNode)) {
    if (indentation(statement)) return error('indentation', statement.from);
    if (statement.name === 'ForStatement' && loops) {
      if (statement.getChild(',') || pythonChildren(statement).map((child) => child.name).join(' ') !== 'for VariableName in CallExpression Body') {
        return error('unsupported', statement.from);
      }
      const loopVar = statement.getChild('VariableName');
      const call = statement.getChild('CallExpression');
      const callee = call?.firstChild;
      const args = call?.getChild('ArgList');
      const [count, extra] = args ? pythonChildren(args) : [];
      const body = statement.getChild('Body');
      if (!body || !loopVar || ['range', ...recipe].includes(text(loopVar)) ||
          callee?.name !== 'VariableName' || text(callee) !== 'range' ||
          count?.name !== 'Number' || extra || !/^(0|[1-9]\d*)$/.test(text(count))) {
        return error('unsupported', statement.from);
      }
      const commands: CommandStep<Command>[] = [];
      const children = pythonChildren(body);
      if (!children.length) return error('indentation', body.to);
      for (const child of children) {
        if (!indentation(child) || lineOf(child.from) === lineOf(statement.from)) {
          return error('indentation', child.from);
        }
        const result = readCall(child, commands);
        if (result) return result;
      }
      const repeat = Number(text(count));
      if (repeat > maxCommands || program.length + repeat * commands.length > maxCommands) {
        return error('limit', count.from);
      }
      for (let i = 0; i < repeat; i++) program.push(...commands);
    } else {
      const result = readCall(statement, program);
      if (result) return result;
      if (program.length > maxCommands) return error('limit', statement.from);
    }
  }

  for (const [index, step] of program.entries()) {
    const expected = recipe[index];
    if (step.command !== expected) {
      return { status: 'recipe', line: step.line, expected, steps: playMismatch ? program : program.slice(0, index) };
    }
  }
  return { status: program.length === recipe.length ? 'served' : 'unfinished', steps: program };
}
