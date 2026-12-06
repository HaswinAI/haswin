import { useState, useEffect } from 'react';
import { AppProvider } from './context/AppContext';
import Navigation from './components/Navigation';
import Hero from './components/Hero';
import About from './components/About';
import Skills from './components/Skills';
import Internship from './components/Internship';
import Projects from './components/Projects';
import Gallery from './components/Gallery';
import Certificates from './components/Certificates';
import Contact from './components/Contact';
import CustomCursor from './components/CustomCursor';
import MaintenanceGameOverlay from './components/MaintenanceGameOverlay';

function App() {
  const [isMaintenanceActive, setIsMaintenanceActive] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsMaintenanceActive(true);
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <AppProvider>
      <CustomCursor />
      <div
        className={`relative w-full min-h-screen edge-glow flex flex-col transition-all duration-700 ${
          isMaintenanceActive
            ? 'blur-[12px] brightness-75 scale-[1.01] pointer-events-none select-none'
            : ''
        }`}
      >
        <Navigation />
        <main className="flex-grow">
          <Hero />
          <About />
          <Skills />
          <Internship />
          <Projects />
          <Gallery />
          <Certificates />
          <Contact />
        </main>
      </div>
      <MaintenanceGameOverlay isOpen={isMaintenanceActive} />
    </AppProvider>
  );
}

export default App;