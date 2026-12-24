type P3 = { x: number; y: number; z: number }
type Win = { x0: number; y0: number; w: number; h: number }
type Kind = 'prayer' | 'wudu' | 'hajj'
type Cam = { image: { w: number; h: number }; f: number; cx: number; cy: number; R: number[][]; C: number[] }
export const SCENES: Record<Kind, { cam: Cam } & Record<string, unknown>> & { hajj: { cam: Cam; over: { x: number; y: number; w: number; h: number } } }
export function onPainting(cam: Cam, P: P3 | number[]): [number, number]
export function inkWindow(kind: Kind, j: Record<string, P3 | undefined>, aspect: number): Win
export function setCamera(camera: unknown, cam: Cam, win: Win): void
export function inkBackground(kind: Kind, win: Win, stageWidth: number): { size: string; position: string }
export function inkScene(kind: Kind, stageOf: () => Element | null): unknown
