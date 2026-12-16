import type { TimingMode } from '../../game/contracts'
import { HowToPlay } from './HowToPlay'
import { Logo } from './Logo'

export function Header({ timingMode }: { timingMode: TimingMode }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <h1 className="site-title">
          <Logo />
        </h1>
        <nav aria-label="Game">
          <HowToPlay timingMode={timingMode} />
        </nav>
      </div>
    </header>
  )
}
