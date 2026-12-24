import art from './art/divider.webp'
import { ART, heightAt } from './geometry'
import './ornament.css'

/** (ب) The divider under a list page's title: the lapis rose between two rose branches. Decoration only. */
export const Divider = () => <img className="ilm ilm-divider" src={art} width={ART.divider.pt} height={heightAt('divider')} alt="" aria-hidden="true" decoding="async" draggable={false} data-testid="ilm-divider" />
