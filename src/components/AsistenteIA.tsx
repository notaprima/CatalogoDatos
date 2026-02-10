'use client';

import { useState } from 'react';

interface Mensaje {
  rol: 'usuario' | 'asistente';
  contenido: string;
  timestamp: string;
  sqlGenerado?: string;
}

// Función para copiar código al portapapeles
function copiarCodigo(codigo: string) {
  navigator.clipboard.writeText(codigo);
}

// Función para formatear la respuesta del asistente con soporte para bloques SQL
function formatearRespuesta(texto: string) {
  // Regex para detectar bloques de código SQL
  const partes = texto.split(/(```sql[\s\S]*?```|```[\s\S]*?```|\*\*[^\*]+?\*\*)/g);
  
  return partes.map((parte, idx) => {
    // Detectar bloques ```sql (con espacios en blanco opcionales)
    if (parte.startsWith('```sql')) {
      const codigo = parte.replace(/```sql[\s\n]*/, '').replace(/[\s\n]*```$/, '').trim();
      return (
        <div key={idx} className="my-3 bg-gradient-to-br from-gray-900 to-gray-800 rounded-lg shadow-lg border border-gray-700 overflow-hidden">
          <div className="bg-gradient-to-r from-green-600 to-emerald-600 px-3 py-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center">
              <svg className="w-3 h-3 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
              </svg>
              SQL Query
            </span>
            <button
              onClick={() => copiarCodigo(codigo)}
              className="text-xs bg-white/20 hover:bg-white/30 text-white px-2 py-1 rounded transition-colors flex items-center gap-1"
              title="Copiar código"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copiar
            </button>
          </div>
          <div className="p-3 overflow-x-auto">
            <pre className="text-xs text-green-400 font-mono leading-relaxed">{codigo}</pre>
          </div>
        </div>
      );
    } 
    
    // Detectar bloques ``` genéricos que podrían ser SQL
    else if (parte.startsWith('```')) {
      const codigo = parte.replace(/```[\s\n]*/, '').replace(/[\s\n]*```$/, '').trim();
      const esSQL = /SELECT|INSERT|UPDATE|DELETE|CREATE|WITH|FROM|WHERE/i.test(codigo);
      
      if (esSQL) {
        return (
          <div key={idx} className="my-3 bg-gradient-to-br from-gray-900 to-gray-800 rounded-lg shadow-lg border border-gray-700 overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center">
                <svg className="w-3 h-3 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
                SQL Query
              </span>
              <button
                onClick={() => copiarCodigo(codigo)}
                className="text-xs bg-white/20 hover:bg-white/30 text-white px-2 py-1 rounded transition-colors flex items-center gap-1"
                title="Copiar código"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Copiar
              </button>
            </div>
            <div className="p-3 overflow-x-auto">
              <pre className="text-xs text-green-400 font-mono leading-relaxed">{codigo}</pre>
            </div>
          </div>
        );
      } else {
        // Código no-SQL
        return (
          <div key={idx} className="my-2 bg-gray-900 rounded-lg p-3 overflow-x-auto border border-gray-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400">Código</span>
              <button
                onClick={() => copiarCodigo(codigo)}
                className="text-xs text-gray-400 hover:text-white transition-colors"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
            <pre className="text-xs text-gray-300 font-mono">{codigo}</pre>
          </div>
        );
      } 
    }
    
    // Detectar texto en negrita
    else if (parte.startsWith('**') && parte.endsWith('**')) {
      const texto = parte.replace(/\*\*/g, '');
      return <strong key={idx} className="font-semibold text-blue-600">{texto}</strong>;
    }
    
    // Detectar listas con viñetas
    else if (parte.trim().startsWith('•') || parte.trim().startsWith('-')) {
      const lineas = parte.split('\n').filter(l => l.trim());
      return (
        <div key={idx} className="my-2">
          {lineas.map((linea, i) => {
            const contenido = linea.trim().replace(/^[•\-]\s*/, '');
            const [titulo, ...resto] = contenido.split(':');
            const descripcion = resto.join(':').trim();
            
            return (
              <div key={i} className="flex gap-2 ml-2 my-1">
                <span className="text-blue-500 flex-shrink-0 text-xs mt-0.5">•</span>
                <span className="text-xs text-gray-900">
                  {descripcion ? (
                    <>
                      <span className="font-medium">{titulo.trim()}</span>
                      <span className="text-gray-700">: {descripcion}</span>
                    </>
                  ) : (
                    titulo.trim()
                  )}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    
    // Texto normal
    return (
      <span key={idx} className="text-xs text-gray-900 whitespace-pre-wrap">
        {parte}
      </span>
    );
  });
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

      // Procesar el contenido de la respuesta
      let contenidoConSQL = data.respuesta;
      
      // Remover TODAS las líneas que empiecen con SQL: (para no duplicar ni mostrar en texto plano)
      contenidoConSQL = contenidoConSQL.replace(/^SQL:.+$/gm, '').trim();
      contenidoConSQL = contenidoConSQL.replace(/\n{3,}/g, '\n\n'); // Limpiar múltiples saltos de línea
      
      // Si hay SQL generado y NO tiene bloque ```sql, agregarlo
      const yaTieneBloqueSql = /```sql[\s\S]*?```/.test(contenidoConSQL);
      if (data.sqlGenerado && !yaTieneBloqueSql) {
        contenidoConSQL += `\n\n\`\`\`sql\n${data.sqlGenerado}\n\`\`\``;
      }

      const mensajeAsistente: Mensaje = {
        rol: 'asistente',
        contenido: contenidoConSQL,
        timestamp: data.timestamp,
        sqlGenerado: data.sqlGenerado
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
