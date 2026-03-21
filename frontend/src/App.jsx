import './styles/index.css'
import Studio from './Studio'
import { PytronTitleBar } from 'pytron-ui/react'

function App() {
  return (
    <div className="app-root">
      <PytronTitleBar
        title="Requests Studio"
        variant="windows"
        icon={
          <img
            src="./Requests-studio.ico"
            style={{ height: 20, width: 20, pointerEvents: 'none', userSelect: 'none', WebkitUserDrag: 'none' }}
            alt="Requests Studio"
            draggable="false"
          />
        }
      />
      <Studio />
    </div>
  )
}

export default App
