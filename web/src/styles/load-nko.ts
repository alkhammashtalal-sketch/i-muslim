// N'Ko's bundled face (fonts-nko.css) is a separate style chunk, asked for only where N'Ko text can be drawn: the language
// picker (its name «ߒߞߏ») and any screen while N'Ko is the content language. Out of the first screen's CSS (size budget,
// worker/test/budget-0072-add160.test.ts).
let started = false
export const loadNkoFont = (): void => {
  if (started) return
  started = true
  void import('./fonts-nko.css')
}
