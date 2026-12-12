/** Word widths are in em and include the trailing typing-space glyph. */
export function fitVersePage(
  verses: readonly (readonly (readonly number[])[])[],
  wrap: boolean,
  width: number,
  height: number,
  preferred: number,
  leading: number,
  gutterEm = 0,
) {
  const layout = (size: number) => {
    const gutter = gutterEm * size;
    let widest = 0;
    let tallest = 1;
    for (const verse of verses) {
      let rows = 0;
      for (const words of verse) {
        rows++;
        let line = 0;
        for (const word of words) {
          // Inline word boxes are rounded individually by the browser.
          const advance = Math.ceil(word * size * 64) / 64;
          if (wrap && line > 0 && line + advance > width - gutter - 2) {
            rows++;
            line = 0;
          }
          line += advance;
          widest = Math.max(widest, line);
        }
      }
      tallest = Math.max(tallest, rows);
    }
    return {
      size,
      width: Math.ceil(widest + gutter) + 2,
      height: Math.ceil(tallest * size * leading),
    };
  };
  const fits = (box: ReturnType<typeof layout>) =>
    box.width <= width && box.height <= height;
  const requested = layout(preferred);
  if (fits(requested)) return requested;
  let low = 0;
  let high = preferred;
  while (high - low > 0.125) {
    const mid = (low + high) / 2;
    if (fits(layout(mid))) low = mid;
    else high = mid;
  }
  return layout(low);
}
