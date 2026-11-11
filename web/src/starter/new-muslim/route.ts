// «المسلم الجديد»'s paths (add-on 0072-add160 §ج2), apart from its data so the way in (the starting path's sheet, the
// settings) carries no more than these lines: /today/newmuslim, the steps and the plan; /today/newmuslim/<step>, a step.
export const NM_PATH = '/today/newmuslim'
export const nmStepPath = (id: string) => `${NM_PATH}/${id}`
/** The step a /today/newmuslim/<id> path asks for (null for the page of the steps and the plan). */
export const nmStepOfPath = (pathname: string): string | null => pathname.match(/^\/today\/newmuslim\/([a-z]{2,20})\/?$/)?.[1] ?? null
