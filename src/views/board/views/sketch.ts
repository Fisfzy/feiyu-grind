/** 手画的圆角框：四条边略微鼓出或收进一点，圆角大小也不一样。同一个框每次画出来都相同。 */
export function sketchBox(w: number, h: number, seed: number): string {
  const wobble = (i: number, size: number): number => Math.round(Math.sin(seed * 12.9 + i * 78.2) * size * 10) / 10;
  const corner = (i: number): number => 13 + wobble(i, 2.5);
  const [a, b, c, d] = [corner(0), corner(1), corner(2), corner(3)];
  return `M${a} ${wobble(4, 0.8)}Q${w / 2} ${wobble(5, 1.8)} ${w - b} ${wobble(6, 0.8)}Q${w} 0 ${w + wobble(7, 0.8)} ${b}Q${w + wobble(8, 1.6)} ${h / 2} ${w + wobble(9, 0.8)} ${h - c}Q${w} ${h} ${w - c} ${h + wobble(10, 0.8)}Q${w / 2} ${h + wobble(11, 1.8)} ${d} ${h + wobble(12, 0.8)}Q0 ${h} ${wobble(13, 0.8)} ${h - d}Q${wobble(14, 1.6)} ${h / 2} ${wobble(15, 0.8)} ${a}Q0 0 ${a} ${wobble(4, 0.8)}Z`;
}
