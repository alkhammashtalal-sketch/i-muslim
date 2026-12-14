// Types for sequence.js (the prayers' order checked: add-ons 07:05 and 16:55 of relay/w1/topics/lessons-premium.md).
type Data = { steps: { key: string; pose?: string }[] }
export declare const ISTIRAHA: 'istiraha'
export declare function checkSequences(set: unknown, data: Data): { report: string[]; problems: string[] }
export declare function sequenceErrors(set: unknown, data: Data): string[]
