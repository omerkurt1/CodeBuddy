import { parser } from '@lezer/python';
import { diagnosePythonSyntax } from './pythonExplain.ts';

type Node = ReturnType<typeof parser.parse>['topNode'];
type Scalar = string | number;
export type LessonValue = Scalar | Scalar[];
type Value = LessonValue | boolean | null;
type GameFunctions = Readonly<Record<string, (args: readonly Value[]) => Value | { error: string }>>;
const isTruthy = (value: Value) => Array.isArray(value) ? value.length > 0 : Boolean(value);
type Procedure = { params: string[]; body: Node };
export type LessonPythonResult =
  | { status: 'ran'; outputs: { value: Value; line: number }[]; calledFunction: boolean }
  | { status: 'syntax' | 'runtime' | 'limit' | 'unsupported'; line: number; message: string };

class PythonFault extends Error {
  readonly status: Exclude<LessonPythonResult['status'], 'ran'>;
  readonly node: Node;
  constructor(status: PythonFault['status'], node: Node, message: string) {
    super(message);
    this.status = status;
    this.node = node;
  }
}

function children(node: Node, skip: readonly string[] = []) {
  const result: Node[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name !== 'Comment' && !skip.includes(child.name)) result.push(child);
  }
  return result;
}

export function runLessonPython(text: string, values: Record<string, LessonValue>, command: string, input?: string, functions?: GameFunctions): LessonPythonResult {
  if (text.length > 1600) return { status: 'limit', line: 1, message: 'Kod bu deneme için fazla uzun.' };
  const source = text.replace(/\r\n?/g, '\n');
  const tree = parser.parse(source);
  const globals = new Map<string, Value>(Object.entries(values));
  const procedures = new Map<string, Procedure>();
  const outputs: { value: Value; line: number }[] = [];
  let steps = 240;
  let inputRead = false;
  let calledFunction = false;
  const raw = (node: Node) => source.slice(node.from, node.to);
  const line = (offset: number) => source.slice(0, offset).split('\n').length;
  const fail = (node: Node, message: string, status: PythonFault['status'] = 'runtime'): never => {
    throw new PythonFault(status, node, message);
  };
  const check = (node: Node) => {
    if (--steps < 0) fail(node, 'Kod çok fazla adım çalıştırdı. Tekrar sayısını azalt.', 'limit');
  };
  const unsupported = (node: Node) => fail(node, 'Bu derste bu Python yapısı desteklenmiyor.', 'unsupported');
  const boundedInt = (value: number, node: Node) => {
    if (!Number.isSafeInteger(value)) return fail(node, 'Bu derste daha küçük tam sayılar kullan.', 'limit');
    return value;
  };

  function expression(node: Node, scope: Map<string, Value>, depth: number): Value {
    check(node);
    const parts = children(node);
    if (node.name === 'Number' && /^(?:0(?:_?0)*|[1-9](?:_?\d)*)$/.test(raw(node))) return boundedInt(Number(raw(node).replace(/_/g, '')), node);
    if (node.name === 'None') return null;
    if (node.name === 'Boolean') return raw(node) === 'True';
    if (node.name === 'String') {
      const literal = raw(node);
      if (!/^(["'])(?:[^\\\r\n]|\\[nrt\\'"])*\1$/.test(literal) || literal.startsWith('"""') || literal.startsWith("'''")) return unsupported(node);
      return literal.slice(1, -1).replace(/\\([nrt\\'"])/g, (_, char: string) =>
        ({ n: '\n', r: '\r', t: '\t' } as Record<string, string>)[char] ?? char);
    }
    if (node.name === 'VariableName') {
      const name = raw(node);
      if (scope.has(name)) return scope.get(name) ?? null;
      if (globals.has(name)) return globals.get(name) ?? null;
      return fail(node, `“${name}” adlı bir değer bulunamadı.`);
    }
    if (node.name === 'ParenthesizedExpression' && parts.length === 3) return expression(parts[1], scope, depth);
    if (node.name === 'ArrayExpression') {
      const items = children(node, ['[', ']', ',']);
      if (items.length > 24) return fail(node, 'Bu denemede en fazla 24 öğe kullan.', 'limit');
      return items.map((item) => {
        const value = expression(item, scope, depth);
        if (typeof value === 'number' || typeof value === 'string') return value;
        return unsupported(item);
      });
    }
    if (node.name === 'UnaryExpression' && parts.length === 2 && ['+', '-'].includes(raw(parts[0]))) {
      const value = expression(parts[1], scope, depth);
      if (typeof value !== 'number') return fail(node, 'Bu işaret için bir sayı gerekiyor.');
      return raw(parts[0]) === '-' ? -value : value;
    }
    if (node.name === 'BinaryExpression' && parts.length === 3) {
      const [left, operator, right] = parts;
      const op = raw(operator);
      if (op === 'and' || op === 'or') {
        const value = expression(left, scope, depth);
        return isTruthy(value) === (op === 'and') ? expression(right, scope, depth) : value;
      }
      if (!['+', '-', '*', '//', '>', '>=', '<', '<=', '==', '!='].includes(op)) return unsupported(operator);
      const a = expression(left, scope, depth);
      const b = expression(right, scope, depth);
      if (op === '==' || op === '!=') {
        const comparable = (value: Value) => typeof value === 'boolean' ? Number(value) : value;
        const equal = Array.isArray(a) && Array.isArray(b)
          ? a.length === b.length && a.every((item, index) => item === b[index])
          : comparable(a) === comparable(b);
        return op === '==' ? equal : !equal;
      }
      if (operator.name === 'CompareOp') {
        if (typeof a === 'number' && typeof b === 'number' || typeof a === 'string' && typeof b === 'string') {
          if (op === '>') return a > b;
          if (op === '>=') return a >= b;
          if (op === '<') return a < b;
          return a <= b;
        }
        return fail(node, 'Bu iki değer karşılaştırılamıyor. Değerlerin türüne bak.');
      }
      if (op === '//') {
        if (typeof a !== 'number' || typeof b !== 'number') return fail(node, 'Tam sayı bölmek için iki sayı kullan.');
        if (b === 0) return fail(node, 'Bir sayıyı sıfıra bölemezsin.');
        return boundedInt(Math.floor(a / b), node);
      }
      if (typeof a === 'number' && typeof b === 'number') return boundedInt(op === '+' ? a + b : op === '-' ? a - b : a * b, node);
      if (op === '+' && typeof a === 'string' && typeof b === 'string') {
        if (a.length + b.length > 1024) return fail(node, 'Metin fazla uzadı.', 'limit');
        return a + b;
      }
      if (op === '+' && Array.isArray(a) && Array.isArray(b)) {
        if (a.length + b.length > 24) return fail(node, 'Liste fazla uzadı.', 'limit');
        return [...a, ...b];
      }
      if (op === '*') {
        const [item, count] = typeof a === 'number' ? [b, a] : [a, b];
        if (typeof item === 'string' && typeof count === 'number') {
          if (!item || count <= 0) return '';
          if (item.length * count > 1024) return fail(node, 'Metin fazla uzadı.', 'limit');
          return item.repeat(count);
        }
      }
      return fail(node, 'Bu iki değerle bu işlem yapılamıyor. Değerlerin türüne bak.');
    }
    if (node.name !== 'CallExpression' || parts.length !== 2 || parts[0].name !== 'VariableName') return unsupported(node);
    const name = raw(parts[0]);
    const args = children(parts[1], ['(', ')', ',']).map((arg) => expression(arg, scope, depth));
    if (scope.has(name) || globals.has(name)) return fail(node, `“${name}” bir değer. Fonksiyon gibi çağrılamaz.`);
    const fn = procedures.get(name);
    if (fn) {
      if (depth >= 8) return fail(node, 'Fonksiyon kendini çok fazla çağırdı.', 'limit');
      if (args.length !== fn.params.length) return fail(node, `“${name}” için ${fn.params.length} değer gerekiyor.`);
      const locals = new Map(fn.params.map((param, index) => [param, args[index]]));
      calledFunction = true;
      return block(children(fn.body, [':']), locals, depth + 1) ?? null;
    }
    if (name === 'input') {
      if (args.length > 1) return fail(node, 'input() en fazla bir değer alır.');
      if (inputRead || input === undefined) return fail(node, 'Bu denemede okunacak yeni bir sayaç değeri yok.');
      inputRead = true;
      return input;
    }
    if (name === 'int') {
      if (args.length === 0) return 0;
      if (args.length !== 1) return unsupported(node);
      const value = args[0];
      if (typeof value === 'number') return value;
      if (typeof value === 'string' && /^[+-]?\d(?:_?\d)*$/.test(value.trim())) {
        return boundedInt(Number(value.trim().replace(/_/g, '')), node);
      }
      return fail(node, 'int() bu değeri tam sayıya çeviremiyor.');
    }
    if (functions && Object.hasOwn(functions, name)) {
      const result = functions[name](args);
      if (result && typeof result === 'object' && !Array.isArray(result)) return fail(node, result.error);
      return result;
    }
    if (name === command) {
      if (args.length !== 1) return fail(node, `“${command}” bir değer bekliyor.`);
      outputs.push({ value: args[0], line: line(node.from) });
      return null;
    }
    return fail(node, `“${name}” adlı fonksiyon bulunamadı.`);
  }

  function block(statements: Node[], scope: Map<string, Value>, depth: number): Value | undefined {
    for (const node of statements) {
      check(node);
      const parts = children(node);
      if (node.name === 'AssignStatement' && parts.length === 3 && parts[0].name === 'VariableName' && raw(parts[1]) === '=') {
        const name = raw(parts[0]);
        scope.set(name, expression(parts[2], scope, depth));
        if (!depth) procedures.delete(name);
      } else if (node.name === 'ExpressionStatement' && parts.length === 1) {
        expression(parts[0], scope, depth);
      } else if (node.name === 'ForStatement' && parts.length === 5 && parts[1].name === 'VariableName') {
        const items = expression(parts[3], scope, depth);
        if (!Array.isArray(items) && typeof items !== 'string') return fail(parts[3], 'for ile gezmek için bir liste veya metin kullan.');
        for (const item of items) {
          check(node);
          scope.set(raw(parts[1]), item);
          const returned = block(children(parts[4], [':']), scope, depth);
          if (returned !== undefined) return returned;
        }
      } else if (node.name === 'IfStatement' && (parts.length === 3 || parts.length === 5 && parts[3].name === 'else')) {
        const condition = expression(parts[1], scope, depth);
        const branch = isTruthy(condition) ? parts[2] : parts[4];
        if (branch) {
          const returned = block(children(branch, [':']), scope, depth);
          if (returned !== undefined) return returned;
        }
      } else if (node.name === 'FunctionDefinition' && !depth && parts.length === 4 && parts[3].name === 'Body') {
        const params = children(parts[2], ['(', ')', ',']);
        if (params.length > 4 || params.some((param) => param.name !== 'VariableName')) unsupported(node);
        const names = params.map(raw);
        if (new Set(names).size !== names.length) fail(node, 'Parametre adları birbirinden farklı olmalı.', 'syntax');
        const name = raw(parts[1]);
        scope.delete(name);
        procedures.set(name, { params: names, body: parts[3] });
      } else if (node.name === 'ReturnStatement') {
        if (!depth) fail(node, 'return bir fonksiyonun içinde olmalı.', 'syntax');
        if (parts.length > 2) unsupported(node);
        return parts[1] ? expression(parts[1], scope, depth) : null;
      } else {
        unsupported(node);
      }
    }
  }

  try {
    tree.iterate({ enter(node) {
      if (node.type.isError) {
        const errLine = line(node.node.from);
        const hint = diagnosePythonSyntax(source, errLine);
        fail(node.node, hint ?? 'Python bu satırı okuyamadı. Yazımı ve girintiyi kontrol et.', 'syntax');
      }
    } });
    const statements = children(tree.topNode);
    for (const statement of statements) {
      const prefix = source.slice(source.lastIndexOf('\n', statement.from - 1) + 1, statement.from);
      if (/^\s+$/.test(prefix)) fail(statement, 'Bu satır gereksiz yere içeriden başlıyor.', 'syntax');
    }
    block(statements, globals, 0);
    return { status: 'ran', outputs, calledFunction };
  } catch (error) {
    if (!(error instanceof PythonFault)) throw error;
    return { status: error.status, line: line(error.node.from), message: error.message };
  }
}
