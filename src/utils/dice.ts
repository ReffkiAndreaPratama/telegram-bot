/**
 * Parser dadu format NdM (contoh: 2d6, 1d20, 3d8)
 */
export interface DiceResult {
  rolls: number[];
  total: number;
  notation: string;
}

export function rollDice(input: string): DiceResult {
  const match = input.trim().toLowerCase().match(/^(\d+)d(\d+)$/);
  if (!match) throw new Error('Format tidak valid. Gunakan format NdM, contoh: `2d6`, `1d20`');

  const count = parseInt(match[1]!, 10);
  const sides = parseInt(match[2]!, 10);

  if (count < 1 || count > 100) throw new Error("Jumlah dadu harus antara 1–100.");
  if (sides < 2 || sides > 1000) throw new Error("Jumlah sisi harus antara 2–1000.");

  const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
  const total = rolls.reduce((a, b) => a + b, 0);

  return { rolls, total, notation: `${count}d${sides}` };
}
