function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (ch === '#' && !inSingle && !inDouble) {
      return line.slice(0, i);
    }
  }
  return line;
}

function translateCondition(cond: string): string {
  return cond
    .trim()
    .replace(/\band\b/g, 've')
    .replace(/\bor\b/g, 'veya')
    .replace(/\bnot\s+/g, 'değil ')
    .replace(/==/g, 'eşitse')
    .replace(/!=/g, 'eşit değilse')
    .replace(/>=/g, 'büyük veya eşitse')
    .replace(/<=/g, 'küçük veya eşitse')
    .replace(/>/g, 'büyükse')
    .replace(/</g, 'küçükse')
    .replace(/\s+/g, ' ')
    .trim();
}

export function explainPythonLine(rawLine: string): string | null {
  const withoutComment = stripInlineComment(rawLine).trim();
  if (!withoutComment) return null;

  const forMatch = withoutComment.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+?):$/);
  if (forMatch) {
    return `${forMatch[2].trim()} içindeki her ${forMatch[1]} için:`;
  }

  const ifMatch = withoutComment.match(/^if\s+(.+?):$/);
  if (ifMatch) {
    return `eğer ${translateCondition(ifMatch[1])} ise:`;
  }

  if (withoutComment === 'else:') {
    return 'değilse:';
  }

  const defMatch = withoutComment.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\):$/);
  if (defMatch) {
    const params = defMatch[2].trim();
    return params
      ? `${defMatch[1]} adlı komutu tanımla (girdi: ${params}):`
      : `${defMatch[1]} adlı komutu tanımla:`;
  }

  const returnMatch = withoutComment.match(/^return\b(.*)$/);
  if (returnMatch) {
    const expr = returnMatch[1].trim();
    return expr ? `${expr} sonucunu geri ver` : 'sonucu geri ver';
  }

  const printMatch = withoutComment.match(/^print\((.+)\)$/);
  if (printMatch) {
    return `${printMatch[1].trim()} değerini ekrana yaz`;
  }

  const assignMatch = withoutComment.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
  if (assignMatch) {
    const target = assignMatch[1];
    const rhs = assignMatch[2].trim();

    const incMatch = rhs.match(new RegExp(`^${target}\\s*\\+\\s*(.+)$`));
    if (incMatch) {
      return `${target} değerini ${incMatch[1].trim()} artır`;
    }

    const decMatch = rhs.match(new RegExp(`^${target}\\s*-\\s*(.+)$`));
    if (decMatch) {
      return `${target} değerini ${decMatch[1].trim()} azalt`;
    }

    const intMatch = rhs.match(/^int\((.+)\)$/);
    if (intMatch) {
      return `${intMatch[1].trim()} metnini tam sayıya çevirip ${target} içine koy`;
    }

    return `${target} değişkenine ${rhs} değerini ver`;
  }

  const callMatch = withoutComment.match(/^([A-Za-z_]\w*)\((.*)\)$/);
  if (callMatch) {
    const args = callMatch[2].trim();
    return args
      ? `${callMatch[1]}(${args}) komutunu çalıştır`
      : `${callMatch[1]} komutunu çalıştır`;
  }

  return null;
}

function hasUnclosedQuote(line: string): boolean {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (ch === '#' && !inSingle && !inDouble) {
      break;
    }
  }
  return inSingle || inDouble;
}

function hasUnbalancedOpenParen(line: string): boolean {
  const code = stripInlineComment(line);
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
  }
  return depth > 0;
}

export function diagnosePythonSyntax(source: string, errorLine: number): string | null {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const idx = Math.max(0, Math.min(lines.length - 1, errorLine - 1));
  const rawLine = lines[idx] ?? '';
  const codeOnly = stripInlineComment(rawLine).trim();

  let prevCode = '';
  for (let i = idx - 1; i >= 0; i--) {
    const candidate = stripInlineComment(lines[i] ?? '').trim();
    if (candidate) {
      prevCode = candidate;
      break;
    }
  }

  if (hasUnclosedQuote(rawLine)) {
    return 'Açtığın tırnak işaretini satır sonunda kapatmayı unutmuşsun.';
  }

  if (hasUnbalancedOpenParen(rawLine)) {
    return 'Açtığın parantezi ) ile kapatmayı unutmuşsun.';
  }

  if (/^(If|Else|For|Def|Return|Print)\b/.test(codeOnly)) {
    return 'Python anahtar kelimeleri (if, for, def, else) küçük harfle yazılır.';
  }

  if (/^(if\b|else\b|for\b|def\b)/.test(codeOnly) && !codeOnly.endsWith(':')) {
    return 'Bu satırın sonuna iki nokta (:) koymayı unutmuş olabilirsin.';
  }

  if (/^if\s+[^#]*[^=!<>]=[^=]/.test(codeOnly)) {
    return 'if içinde eşitlik kontrolü için tek = yerine çift == kullanılır.';
  }

  if (prevCode.endsWith(':') && codeOnly && !/^\s+/.test(rawLine)) {
    return 'İki noktadan (:) sonraki satırı 4 boşluk içeri kaydırmalısın.';
  }

  return null;
}
