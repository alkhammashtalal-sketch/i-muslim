import type { ReactNode } from 'react'
import art from './art/headpiece.webp'
import { ART, headIn, heightAt } from './geometry'
import './ornament.css'

/** (أ) The rose headpiece over a page's opening words, which stand centred in its clear middle; a longer text goes on
 *  under it, never cut. The picture is decoration only. */
export const Headpiece = ({ children }: { children: ReactNode }) => (
  <div className="ilm-head" data-testid="ilm-headpiece">
    <div className="ilm-head-box">
      <img className="ilm ilm-head-art" src={art} width={ART.headpiece.pt} height={heightAt('headpiece')} alt="" aria-hidden="true" decoding="async" draggable={false} />
      <div className="ilm-head-in" style={headIn()}>
        {children}
      </div>
    </div>
  </div>
)
