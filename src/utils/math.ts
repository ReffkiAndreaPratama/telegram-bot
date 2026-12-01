/**
 * Kalkulator kecil tanpa eval(), mendukung + - * / % ^ dan tanda kurung.
 * Contoh: "2 + 3 * (4 - 1)" -> 11
 */
export function calculate(expression: string): number {
  const compact = expression.replace(/\s+/g, "");
  if (!compact) throw new Error("Ekspresi kosong.");
  if (compact.length > 200) throw new Error("Ekspresi terlalu panjang (maksimal 200 karakter).");

  const tokens = compact.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g);
  if (!tokens || tokens.join("") !== compact) {
    throw new Error("Gunakan hanya angka dan operator + - * / % ^ ( ).");
  }

  let position = 0;
  const peek = (): string | undefined => tokens[position];
  const consume = (): string => tokens[position++]!;

  function parseExpression(): number {
    let value = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  function parseTerm(): number {
    let value = parseUnary();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parseUnary();
      if ((op === "/" || op === "%") && right === 0) {
        throw new Error("Tidak bisa membagi dengan nol.");
      }
      if (op === "*") value *= right;
      else if (op === "/") value /= right;
      else value %= right;
    }
    return value;
  }

  function parseUnary(): number {
    const token = peek();
    if (token === "+") {
      consume();
      return parseUnary();
    }
    if (token === "-") {
      consume();
      return -parseUnary();
    }
    return parsePower();
  }

  function parsePower(): number {
    const base = parsePrimary();
    if (peek() === "^") {
      consume();
      return base ** parseUnary();
    }
    return base;
  }

  function parsePrimary(): number {
    const token = peek();
    if (token === undefined) throw new Error("Ekspresi belum lengkap.");

    if (token === "(") {
      consume();
      const value = parseExpression();
      if (peek() !== ")") throw new Error("Tanda kurung tidak seimbang.");
      consume();
      return value;
    }

    if (/^\d/.test(token)) {
      consume();
      return Number(token);
    }

    throw new Error(`Token tidak terduga: "${token}".`);
  }

  const result = parseExpression();
  if (position !== tokens.length) throw new Error("Ekspresi tidak valid.");
  if (!Number.isFinite(result)) throw new Error("Hasil bukan angka yang valid.");
  return result;
}

/** Angka rapi untuk ditampilkan: 12, 3.5, 0.333333333333 */
export function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  const rounded = Number.parseFloat(value.toPrecision(12));
  return String(rounded);
}
