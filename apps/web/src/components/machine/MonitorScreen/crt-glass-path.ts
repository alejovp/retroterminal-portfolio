export const crtGlassShapeId = 'monitor-glass-shape';

const sideBulge = 0.006;
const edgeBulge = 0.006;
const cornerWidth = 0.055;
const cornerHeight = 0.075;

function point(x: number, y: number): string {
  return `${Number(x.toFixed(4))} ${Number(y.toFixed(4))}`;
}

export function buildCrtGlassPath(): string {
  const left = sideBulge;
  const right = 1 - sideBulge;
  const top = edgeBulge;
  const bottom = 1 - edgeBulge;

  return [
    `M ${point(left + cornerWidth, top)}`,
    `Q ${point(0.5, -edgeBulge)} ${point(right - cornerWidth, top)}`,
    `Q ${point(right, top)} ${point(right, top + cornerHeight)}`,
    `Q ${point(1 + sideBulge, 0.5)} ${point(right, bottom - cornerHeight)}`,
    `Q ${point(right, bottom)} ${point(right - cornerWidth, bottom)}`,
    `Q ${point(0.5, 1 + edgeBulge)} ${point(left + cornerWidth, bottom)}`,
    `Q ${point(left, bottom)} ${point(left, bottom - cornerHeight)}`,
    `Q ${point(-sideBulge, 0.5)} ${point(left, top + cornerHeight)}`,
    `Q ${point(left, top)} ${point(left + cornerWidth, top)}`,
    'Z',
  ].join(' ');
}
