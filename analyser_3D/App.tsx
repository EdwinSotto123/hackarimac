import React, { useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, Html, useHelper } from '@react-three/drei';
import { HumanModel } from './components/HumanModel';
import { InfoPanel } from './components/InfoPanel';
import { ChatBot } from './components/ChatBot';
import { LoginScreen } from './components/LoginScreen';
import { Loader2, Activity, Box, User, MessageSquare, LogOut } from 'lucide-react';
import type { ZoneInfo } from './utils/zoneMapping';

// Fix for missing JSX elements in strict environments
declare global {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      spotLight: any;
      group: any;
    }
  }
}

// Error Boundary Component for 3D Loading
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("========================================");
    console.error("CRITICAL 3D MODEL ERROR CAUGHT BY BOUNDARY");
    console.error("Error Message:", error?.message);
    console.error("Full Error Object:", error);
    console.error("Component Stack:", errorInfo?.componentStack);
    console.error("========================================");
  }

  render() {
    if (this.state.hasError) {
      // Wrap HTML content in <Html> from @react-three/drei to render it inside the Canvas
      return (
        <Html center>
          <div className="flex flex-col items-center justify-center bg-slate-100 p-6 text-center rounded-lg shadow-xl border border-red-200 w-80">
            <Activity className="text-red-500 mb-4" size={48} />
            <h2 className="text-xl font-bold text-slate-800 mb-2">Error cargando el modelo</h2>
            <p className="text-slate-600 text-sm mb-4">
              No se pudo encontrar el archivo <b>source/cuerpoentero2/cuerpoentero.obj</b> o la textura.
            </p>
            <p className="text-xs font-mono bg-slate-200 p-2 rounded text-red-600 mb-4 w-full break-words">
              {this.state.error?.message || "Unknown Error"}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Recargar Página
            </button>
          </div>
        </Html>
      );
    }

    return this.props.children;
  }
}

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [accessCode, setAccessCode] = useState<string>('');
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [zoneInfo, setZoneInfo] = useState<ZoneInfo | undefined>(undefined);
  const [activeModel, setActiveModel] = useState<'body' | 'head'>('body');
  const [showTexture, setShowTexture] = useState<boolean>(false);
  const [showChat, setShowChat] = useState<boolean>(true);
  const [waitingForZoneSelection, setWaitingForZoneSelection] = useState<boolean>(false);
  const [currentAnalyzingZone, setCurrentAnalyzingZone] = useState<string | null>(null);
  const [currentClickPoint, setCurrentClickPoint] = useState<{ x: number; y: number; z: number } | null>(null);

  const handlePartSelect = (name: string, zone?: ZoneInfo, clickPoint?: { x: number; y: number; z: number }) => {
    setSelectedPart(name);
    setZoneInfo(zone);
    
    // Guardar las coordenadas del click
    if (clickPoint) {
      setCurrentClickPoint(clickPoint);
    }
    
    // Si el chat está esperando selección, no mostrar el InfoPanel tradicional
    if (!waitingForZoneSelection) {
      // Comportamiento normal
    }
  };

  const handleClosePanel = () => {
    setSelectedPart(null);
    setZoneInfo(undefined);
  };

  const handleRequestZoneSelection = () => {
    setWaitingForZoneSelection(true);
    setSelectedPart(null);
    setZoneInfo(undefined);
  };

  const handleSelectBodyModel = (model: 'body' | 'head') => {
    setActiveModel(model);
  };

  const handleAnalysisComplete = (data: any) => {
    console.log('Análisis completo:', data);
    setWaitingForZoneSelection(false);
  };

  const handleLoginSuccess = (sid: string, code: string) => {
    setSessionId(sid);
    setAccessCode(code);
    setIsLoggedIn(true);
  };

  const handleLogout = async () => {
    // Llamar al endpoint para terminar la sesión
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/sessions/${sessionId}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error('Error ending session:', error);
    }
    setIsLoggedIn(false);
    setSessionId('');
    setAccessCode('');
  };

  // Mostrar pantalla de login si no está autenticado
  if (!isLoggedIn) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="w-full h-screen bg-slate-50 relative overflow-hidden font-sans flex">
      
      {/* Left Side - 3D Model */}
      <div className="flex-1 relative">
        {/* Header UI */}
        <div className="absolute top-0 left-0 w-full p-6 pointer-events-none z-10 flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
              <Activity className="text-blue-600" />
              MediSync <span className="text-blue-600">AI</span>
            </h1>
            <p className="text-slate-500 mt-1 max-w-md">
              Consulta médica virtual con IA
            </p>
          </div>

          {/* Model Selection Controls */}
          <div className="pointer-events-auto flex flex-col gap-2 items-end">
            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="bg-red-500/90 backdrop-blur text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-sm hover:bg-red-600 transition-colors"
              title="Finalizar sesión"
            >
              <LogOut size={16} />
              Finalizar
            </button>

            {/* Body vs Head Toggle */}
            <div className="bg-white/90 backdrop-blur border border-slate-200 p-1 rounded-lg flex gap-1 shadow-sm">
              <button
                onClick={() => setActiveModel('body')}
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeModel === 'body'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                <User size={16} /> Cuerpo
              </button>
              <button
                onClick={() => setActiveModel('head')}
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeModel === 'head'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                <User size={16} /> Cabeza
              </button>
            </div>

            {/* Texture Toggle */}
            <div className="bg-white/90 backdrop-blur border border-slate-200 p-1 rounded-lg shadow-sm">
              <button
                onClick={() => setShowTexture(!showTexture)}
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors w-full justify-center ${showTexture
                    ? 'bg-green-100 text-green-700'
                    : 'text-slate-500 hover:bg-slate-100'
                  }`}
              >
                {showTexture ? 'Ocultar Textura' : 'Mostrar Textura'}
              </button>
            </div>
          </div>
        </div>

        {/* Indicator when waiting for zone selection */}
        {waitingForZoneSelection && (
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white px-6 py-3 rounded-full shadow-lg z-20 animate-pulse pointer-events-none">
            <div className="flex items-center gap-2">
              <MessageSquare size={20} />
              <span className="font-semibold">Haz click en la zona del cuerpo</span>
            </div>
          </div>
        )}

        {/* 3D Scene Canvas */}
        <Canvas shadows camera={{ position: [0, 1, 5.5], fov: 45 }}>
          <ErrorBoundary>
            <Suspense fallback={<Html center><Loader2 className="animate-spin text-blue-500" size={32} /></Html>}>
              <ambientLight intensity={0.9} />
              <spotLight position={[5, 10, 5]} angle={0.5} penumbra={1} intensity={1} castShadow />
              <spotLight position={[-5, 5, 2]} angle={0.5} penumbra={1} intensity={0.5} />
              <Environment preset="city" />

              <group position={[0, -0.8, 0]}>
                <HumanModel
                  onPartSelect={handlePartSelect}
                  selectedPart={currentAnalyzingZone || selectedPart}
                  activeModel={activeModel}
                  showTexture={showTexture}
                  externalClickPoint={currentClickPoint}
                />
              </group>

              <ContactShadows opacity={0.4} scale={10} blur={2} far={4} resolution={256} color="#000000" />

              <OrbitControls
                enablePan={true}
                minPolarAngle={Math.PI / 6}
                maxPolarAngle={Math.PI / 1.8}
                minDistance={1.5}
                maxDistance={8}
                target={[0, 1, 0]}
              />
            </Suspense>
          </ErrorBoundary>
        </Canvas>

        {/* Info Panel (solo si NO está en modo chat) */}
        {!showChat && selectedPart && !waitingForZoneSelection && (
          <InfoPanel selectedPart={selectedPart} zoneInfo={zoneInfo} onClose={handleClosePanel} />
        )}

        {/* Attribution */}
        <div className="absolute bottom-4 left-6 text-slate-400 text-xs pointer-events-none">
          <p>Modelo 3D Interactivo para fines informativos.</p>
          <p>No sustituye la consulta médica profesional.</p>
        </div>
      </div>

      {/* Right Side - Chat */}
      {showChat && (
        <div className="w-[450px] h-screen border-l border-slate-200 bg-white flex flex-col">
          <ChatBot 
            onRequestZoneSelection={handleRequestZoneSelection}
            onSelectBodyModel={handleSelectBodyModel}
            selectedZone={selectedPart || undefined}
            zoneInfo={zoneInfo}
            onAnalysisComplete={handleAnalysisComplete}
            onSetCurrentAnalyzingZone={setCurrentAnalyzingZone}
            onSetCurrentClickPoint={setCurrentClickPoint}
            clickPoint={currentClickPoint || undefined}
            sessionId={sessionId}
            accessCode={accessCode}
          />
        </div>
      )}

      {/* Toggle Chat Button */}
      <button
        onClick={() => setShowChat(!showChat)}
        className="absolute top-1/2 right-4 transform -translate-y-1/2 bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-colors z-30"
        title={showChat ? 'Ocultar chat' : 'Mostrar chat'}
      >
        <MessageSquare size={24} />
      </button>
    </div>
  );
};

export default App;