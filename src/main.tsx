import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {GraphicsRecoveryBoundary} from './components/GraphicsRecovery';
import './index.css';

createRoot(document.getElementById('root')!).render(<GraphicsRecoveryBoundary><App /></GraphicsRecoveryBoundary>);
