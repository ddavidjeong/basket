import ReactDOM from 'react-dom/client'
import '@xyflow/react/dist/style.css'
import '@xterm/xterm/css/xterm.css'
import './index.css'
import App from './App'
import Arrow from './components/Arrow'
import ErrorBoundary from './components/ErrorBoundary'

// The tiny floating-arrow window loads the same bundle with #arrow.
const isArrow = window.location.hash === '#arrow'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>{isArrow ? <Arrow /> : <App />}</ErrorBoundary>
)
