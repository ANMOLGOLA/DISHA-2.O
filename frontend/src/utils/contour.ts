/**
 * Generates smooth topographic contour isoclines mimicking the hill ranges of North-East India.
 */
export function generateContourPaths(width = 1200, height = 800, lineCount = 8): string[] {
  const paths: string[] = [];
  const baseStep = height / (lineCount + 1);

  for (let i = 1; i <= lineCount; i++) {
    const yBase = i * baseStep;
    const amplitude = 30 + (i % 3) * 25;
    
    // Construct smooth cubic bezier waves across the canvas
    const p1 = `M 0 ${yBase + Math.sin(i * 1.2) * amplitude}`;
    const cp1x = width * 0.25;
    const cp1y = yBase - amplitude * 1.4;
    const midX = width * 0.55;
    const midY = yBase + (i % 2 === 0 ? 20 : -20);
    const endX = width;
    const endY = yBase + Math.cos(i * 1.5) * amplitude;

    paths.push(`${p1} Q ${cp1x} ${cp1y}, ${midX} ${midY} T ${endX} ${endY}`);
  }

  return paths;
}
