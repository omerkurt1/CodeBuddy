import { parser } from '@lezer/python';

export type Position = { x: number; y: number };
type Terrain = 'surface' | 'soil' | 'rock' | 'treasure';
type Blocked = 'edge' | 'rock' | 'surface' | 'tunnel';
type PythonError = 'syntax' | 'indentation' | 'name' | 'parentheses' | 'arguments' | 'direction' | 'unsupported' | 'limit';
export type DigMove = {
  type: 'dig' | 'blocked' | 'found';
  direction: Direction;
  position: Position;
  target: Position;
  line: number;
};
type Run =
  | { status: 'error'; line: number; error: PythonError; moves: [] }
  | { status: Blocked | 'found' | 'unfinished'; moves: DigMove[] };

export const treasureMap: readonly (readonly Terrain[])[] = [
  ['surface', 'surface', 'surface', 'surface', 'surface'],
  ['soil', 'soil', 'rock', 'soil', 'soil'],
  ['soil', 'soil', 'rock', 'soil', 'soil'],
  ['soil', 'soil', 'soil', 'treasure', 'soil'],
];

export const start: Position = { x: 1, y: 0 };
export const starterPython = '# Sandığa bir tünel aç.\nkaz("aşağı")\nkaz("sağ")\nkaz("aşağı")\nkaz("sağ")\nkaz("sağ")';
export const directions = {
  'aşağı': { x: 0, y: 1 },
  'sağ': { x: 1, y: 0 },
  'sol': { x: -1, y: 0 },
  'yukarı': { x: 0, y: -1 },
} as const;

export type Direction = keyof typeof directions;
type PythonNode = ReturnType<typeof parser.parse>['topNode'];
type Instruction = { direction: Direction; line: number };
type Failure = Extract<Run, { status: 'error' }>;
const maximumMoves = 48;

function childrenOf(node: PythonNode) {
  const children: PythonNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (!['(', ')', ',', 'Comment'].includes(child.name)) children.push(child);
  }
  return children;
}


export function runTreasurePython(input: string): Run {
  if (input.length > 2_000) return { status: 'error', line: 1, error: 'limit', moves: [] };
  const source = input.replace(/\r\n?/g, '\n').trimEnd();
  const tree = parser.parse(source);
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length;
  const errorAt = (error: PythonError, offset: number): Failure => ({
    status: 'error', line: lineOf(offset), error, moves: [],
  });

  let syntaxError: Failure | undefined;
  tree.iterate({
    enter(node) {
      if (node.type.isError) syntaxError ??= errorAt('syntax', node.from);
    },
  });
  if (syntaxError) return syntaxError;

  const program: Instruction[] = [];

  function readCommand(statement: PythonNode, target: Instruction[]): Failure | undefined {
    if (statement.name === 'Comment') return;
    if (statement.name !== 'ExpressionStatement') return errorAt('unsupported', statement.from);

    const expression = statement.firstChild;
    if (expression?.name === 'VariableName') {
      return errorAt(source.slice(expression.from, expression.to) === 'kaz' ? 'parentheses' : 'name', statement.from);
    }
    const name = expression?.firstChild;
    const args = expression?.getChild('ArgList');
    if (expression?.name !== 'CallExpression' || name?.name !== 'VariableName' || !args) {
      return errorAt('unsupported', statement.from);
    }

    if (source.slice(name.from, name.to) !== 'kaz') return errorAt('name', name.from);
    const [value, extra] = childrenOf(args);
    if (value?.name !== 'String' || extra) return errorAt('arguments', args.from);
    const direction = /^(['"])([^'"]*)\1$/.exec(source.slice(value.from, value.to))?.[2];
    if (!direction || !Object.hasOwn(directions, direction)) return errorAt('direction', value.from);
    target.push({ direction: direction as Direction, line: lineOf(statement.from) });
  }

  for (let statement = tree.topNode.firstChild; statement; statement = statement.nextSibling) {
    if (statement.name === 'Comment') continue;
    const indent = source.slice(source.lastIndexOf('\n', statement.from - 1) + 1, statement.from);
    if (indent.length) return errorAt('indentation', statement.from);

    if (statement.name === 'ForStatement') {
      const variable = statement.getChild('VariableName');
      const call = statement.getChild('CallExpression');
      const args = call?.getChild('ArgList');
      const [count, extra] = args ? childrenOf(args) : [];
      const body = statement.getChild('Body');
      const variableName = variable && source.slice(variable.from, variable.to);
      if (!variableName || variableName === 'kaz' || variableName === 'range' ||
          !call || source.slice(call.from, call.firstChild?.to) !== 'range' ||
          count?.name !== 'Number' || extra || !body) {
        return errorAt('unsupported', statement.from);
      }

      const literal = source.slice(count.from, count.to);
      if (!/^(0|[1-9]\d*)$/.test(literal)) return errorAt('unsupported', count.from);
      const times = Number(literal);
      const commandsInLoop: Instruction[] = [];
      for (let child = body.firstChild?.nextSibling; child; child = child.nextSibling) {
        const failure = readCommand(child, commandsInLoop);
        if (failure) return failure;
      }
      if (commandsInLoop.length === 0) return errorAt('syntax', body.from);
      if (times > 24 || program.length + times * commandsInLoop.length > maximumMoves) {
        return errorAt('limit', count.from);
      }
      for (let index = 0; index < times; index++) program.push(...commandsInLoop);
    } else {
      const failure = readCommand(statement, program);
      if (failure) return failure;
    }
    if (program.length > maximumMoves) return errorAt('limit', statement.from);
  }

  const moves: DigMove[] = [];
  const dug = new Set<string>();
  let position = start;

  for (const { direction, line } of program) {
    const offset = directions[direction];
    const target = { x: position.x + offset.x, y: position.y + offset.y };
    const terrain = target.y < 0 || target.x < 0
      ? 'edge'
      : treasureMap.at(target.y)?.at(target.x) ?? 'edge';
    const cell = target.y + ',' + target.x;
    const obstacle = terrain === 'edge' || terrain === 'surface' || terrain === 'rock'
      ? terrain
      : dug.has(cell) ? 'tunnel' : null;

    if (obstacle) {
      moves.push({ type: 'blocked', direction, position, target, line });
      return { moves, status: obstacle };
    }

    position = target;
    dug.add(cell);
    moves.push({ type: terrain === 'treasure' ? 'found' : 'dig', direction, position, target, line });
    if (terrain === 'treasure') return { moves, status: 'found' };
  }
  return { moves, status: 'unfinished' };
}
