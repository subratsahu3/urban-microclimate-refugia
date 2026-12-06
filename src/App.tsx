import { useState } from 'react';
import { Bug } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MicroclimatePanel } from './components/MicroclimatePanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary
      moduleName="Urban Microclimate Refugia Mapper"
      onReset={() => setResetCounter((c) => c + 1)}
    >
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <Bug size={21} />
              </div>
              <div>
                <h1 className="brand-title">Urban Microclimate Refugia &amp; Pollinator Thermal Mapper</h1>
                <p className="brand-subtitle">
                  Thermal drone orthomosaic energy balance, insect thermal survival &amp; low-cost shade retrofit optimization
                </p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="Urban Microclimate Refugia Mapper"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <MicroclimatePanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          Urban Microclimate Refugia &amp; Pollinator Thermal Mapper · Deployed on GitHub Pages · 100% Client-Side Scientific Simulator
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
