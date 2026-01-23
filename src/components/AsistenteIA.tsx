'use client';

import { useState } from 'react';

interface Mensaje {
  rol: 'usuario' | 'asistente';
  contenido: string;
  timestamp: string;
}

// Función para formatear la respuesta del asistente
function formatearRespuesta(texto: string) {
  const lineas = texto.split('\n');
  const elementos: JSX.Element[] = [];
  
  lineas.forEach((linea, index) => {
    const lineaTrim = linea.trim();
    
    if (!lineaTrim) {
      // Línea vacía - espacio
      elementos.push(<div key={index} className="h-2"></div>);
    } else if (lineaTrim.startsWith('TABLA:')) {
      // Nombre de tabla con icono
      const nombreTabla = lineaTrim.replace('TABLA:', '').trim();
      elementos.push(
        <div key={index} className="flex items-center gap-2 bg-blue-50 border-l-4 border-blue-500 px-3 py-2 rounded my-2">
          <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          <span className="font-semibold text-blue-900">{nombreTabla}</span>
        </div>
      );
    } else if (lineaTrim.startsWith('- ')) {
      // Item de lista con bullet
      const contenido = lineaTrim.substring(2);
      const [nombre, ...descripcionParts] = contenido.split(':');
      const descripcion = descripcionParts.join(':').trim();
      
      elementos.push(
        <div key={index} className="flex gap-2 ml-4 my-1">
          <span className="text-blue-500 flex-shrink-0">•</span>
          <span className="text-gray-900">
            {descripcion ? (
              <>
                <span className="font-medium">{nombre.trim()}</span>
                <span className="text-gray-700">: {descripcion}</span>
              </>
            ) : (
              nombre.trim()
            )}
          </span>
        </div>
      );
    } else {
      // Texto normal
      elementos.push(
        <p key={index} className="text-gray-900 leading-relaxed my-1">
          {lineaTrim}
        </p>
      );
    }
  });
  
  return elementos;
}

export default function AsistenteIA() {
  const [abierto, setAbierto] = useState(false);
  const [pregunta, setPregunta] = useState('');
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [cargando, setCargando] = useState(false);

  const handleLimpiar = () => {
    setMensajes([]);
    setPregunta('');
  };

  const handleEnviar = async () => {
    if (!pregunta.trim()) return;

    const mensajeUsuario: Mensaje = {
      rol: 'usuario',
      contenido: pregunta,
      timestamp: new Date().toISOString()
    };

    setMensajes(prev => [...prev, mensajeUsuario]);
    setCargando(true);
    const preguntaActual = pregunta;
    setPregunta('');

    try {
      const response = await fetch('/api/asistente', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pregunta: preguntaActual }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.details || data.error || `Error HTTP ${response.status}`);
      }

      const mensajeAsistente: Mensaje = {
        rol: 'asistente',
        contenido: data.respuesta,
        timestamp: data.timestamp
      };

      setMensajes(prev => [...prev, mensajeAsistente]);
    } catch (error) {
      console.error('Error completo:', error);
      const mensajeError: Mensaje = {
        rol: 'asistente',
        contenido: `Error al procesar tu consulta:\n\n${error instanceof Error ? error.message : 'Error desconocido'}\n\nPosibles causas:\n- Conexión VPN bloqueando el acceso\n- Credenciales de Azure OpenAI incorrectas\n- Endpoint de Azure no accesible\n\nRevisa la consola del navegador (F12) para más detalles.`,
        timestamp: new Date().toISOString()
      };
      setMensajes(prev => [...prev, mensajeError]);
    } finally {
      setCargando(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleEnviar();
    }
  };

  if (!abierto) {
    return (
      <button
        onClick={() => setAbierto(true)}
        className="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white rounded-full p-4 shadow-lg transition-all duration-200 flex items-center gap-2 z-50"
        title="Asistente IA"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span className="font-medium">Asistente IA</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 w-[500px] bg-white rounded-lg shadow-2xl border border-gray-200 flex flex-col z-50" style={{ height: '600px' }}>
      {/* Header */}
      <div className="bg-blue-600 text-white px-4 py-3 rounded-t-lg flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="font-semibold">Asistente del Catálogo</h3>
        </div>
        <div className="flex items-center gap-2">
          {mensajes.length > 0 && (
            <button
              onClick={handleLimpiar}
              className="hover:bg-blue-700 rounded p-1.5 transition-colors flex items-center gap-1 text-sm"
              title="Limpiar chat"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span>Limpiar</span>
            </button>
          )}
          <button
            onClick={() => setAbierto(false)}
            className="hover:bg-blue-700 rounded p-1 transition-colors"
            title="Cerrar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Mensajes */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {mensajes.length === 0 && (
          <div className="text-center text-gray-500 mt-8">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-sm font-medium">Pregúntame sobre el catálogo de datos</p>
            <p className="text-xs mt-2 text-gray-400">
              Por ejemplo: "¿Qué tablas hay de clientes?" o "Explícame la tabla DimProducto"
            </p>
          </div>
        )}

        {mensajes.map((mensaje, index) => (
          <div
            key={index}
            className={`flex ${mensaje.rol === 'usuario' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-4 py-3 ${
                mensaje.rol === 'usuario'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-gray-200 shadow-sm'
              }`}
            >
              {mensaje.rol === 'usuario' ? (
                <div className="text-sm whitespace-pre-wrap break-words">
                  {mensaje.contenido}
                </div>
              ) : (
                <div className="text-sm">
                  {formatearRespuesta(mensaje.contenido)}
                </div>
              )}
              <div className={`text-xs mt-2 ${mensaje.rol === 'usuario' ? 'text-blue-100' : 'text-gray-500'}`}>
                {new Date(mensaje.timestamp).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        ))}

        {cargando && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-lg px-4 py-2">
              <div className="flex space-x-2">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-4">
        <div className="flex gap-2">
          <textarea
            value={pregunta}
            onChange={(e) => setPregunta(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Escribe tu pregunta aquí..."
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={2}
            disabled={cargando}
          />
          <button
            onClick={handleEnviar}
            disabled={cargando || !pregunta.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg px-4 py-2 transition-colors self-end"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Presiona Enter para enviar, Shift+Enter para nueva línea
        </p>
      </div>
    </div>
  );
}
