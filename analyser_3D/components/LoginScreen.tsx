import React, { useState } from 'react';
import { Lock, Clock, Shield, Loader2, UserCheck } from 'lucide-react';
import { auroraDB } from '../services/databaseService';

interface LoginScreenProps {
  onLoginSuccess: (sessionId: string, accessCode: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [sessionId, setSessionId] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Conexión simulada a Aurora DB
      const isValid = await auroraDB.authenticateUser(sessionId, accessCode);

      if (isValid) {
        onLoginSuccess(sessionId, accessCode);
      } else {
        setError('Credenciales inválidas. Verifique sus datos en la base de datos.');
      }
    } catch (err) {
      setError('Error de conexión con el servidor de autenticación.');
    } finally {
      setIsLoading(false);
    }
  };

      // MODO PRODUCCIÓN: Verificar con backend
      const response = await fetch(`${import.meta.env.VITE_API_URL}/sessions/${sessionId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ accessCode }),
      });

      const data = await response.json();

      if (response.ok && data.valid) {
        onLoginSuccess(sessionId, accessCode);
      } else {
        setError(data.error || 'Credenciales inválidas');
      }
    } catch (err) {
      setError('Error de conexión. Intenta nuevamente.');
      console.error('Login error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4">
            <Shield className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2">
            MediSync <span className="text-blue-600">AI</span>
          </h1>
          <p className="text-slate-600">Consulta médica virtual segura</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-200">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-800 mb-2">Acceso a Sesión</h2>
            <p className="text-sm text-slate-600">
              Ingresa las credenciales temporales que recibiste
            </p>
          </div>

          {/* Dev Mode Notice */}
          {(!import.meta.env.VITE_API_URL || import.meta.env.VITE_API_URL === '') && (
            <div className="mb-4 space-y-3">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-yellow-800 mb-1">🔧 MODO DESARROLLO</p>
                <p className="text-xs text-yellow-700">
                  Credenciales de prueba:<br/>
                  <span className="font-mono font-bold">ID: 8A32-234FGZ</span><br/>
                  <span className="font-mono font-bold">Código: 232-24</span>
                </p>
              </div>

              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <UserCheck className="text-indigo-600 flex-shrink-0 mt-0.5" size={16} />
                  <div>
                    <p className="text-xs font-semibold text-indigo-800 mb-1">USUARIO DE PRUEBA</p>
                    <p className="text-xs text-indigo-700">
                      Ingresarás como: <span className="font-bold">{patientData.personal.nombre}</span><br/>
                      Edad: {patientData.personal.edad} años<br/>
                      Seguro: {patientData.seguro.aseguradora} ({patientData.seguro.plan})
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Session ID */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                ID de Sesión
              </label>
              <input
                type="text"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                placeholder="ej: 8ah2j3k9-..."
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                required
              />
            </div>

            {/* Access Code */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Código de Acceso
              </label>
              <input
                type="text"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                placeholder="ej: A93F-K2PZ"
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition font-mono"
                maxLength={9}
                required
              />
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Verificando...
                </>
              ) : (
                <>
                  <Lock size={20} />
                  Acceder a Consulta
                </>
              )}
            </button>
          </form>

          {/* Info Cards */}
          <div className="mt-6 space-y-3">
            <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
              <Clock className="text-blue-600 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <p className="text-sm font-medium text-blue-900">Sesión temporal</p>
                <p className="text-xs text-blue-700">Válida por 1 hora desde su creación</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg">
              <Shield className="text-green-600 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <p className="text-sm font-medium text-green-900">Privacidad garantizada</p>
                <p className="text-xs text-green-700">Tus datos se eliminan al finalizar</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-500 mt-6">
          Esta consulta no sustituye la atención médica profesional presencial
        </p>
      </div>
    </div>
  );
};
