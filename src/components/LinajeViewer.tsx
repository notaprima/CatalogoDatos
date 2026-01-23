'use client';

import { useState, useRef, useEffect } from 'react';
import { GitBranch, ChevronRight, Code, Database, FileCode, Loader2, X, Terminal, Copy, Check } from 'lucide-react';

interface Log {
  tipo: 'info' | 'success' | 'warning' | 'error';
  mensaje: string;
  timestamp: string;
}

interface PasoLinaje {
  nivel: number;
  tipo: 'columna' | 'procedimiento' | 'tabla_origen';
  nombre: string;
  esquema: string;
  transformacion?: string;
  condiciones?: string[];
  codigoSQL?: string;
  columnaOrigen?: string;
  tablaOrigen?: string;
}

interface ResultadoLinaje {
  columnaConsultada: string;
  tablaConsultada: string;
  esquemaConsultada: string;
  pasos: PasoLinaje[];
  resumen: string;
}

interface LinajeViewerProps {
  esquema: string;
  tabla: string;
  columna: string;
  onClose: () => void;
}

export default function LinajeViewer({ esquema, tabla, columna, onClose }: LinajeViewerProps) {
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<ResultadoLinaje | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedPasos, setExpandedPasos] = useState<Set<number>>(new Set());
  const [logs, setLogs] = useState<Log[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll a los últimos logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const analizarLinaje = async () => {
    try {
      setLoading(true);
      setError(null);
      setLogs([]);
      setResultado(null);

      const response = await fetch('/api/linaje/analizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ esquema, tabla, columna }),
      });

      if (!response.ok) {
        throw new Error('Error al iniciar análisis de linaje');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No se pudo obtener el stream de respuesta');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.substring(6));
            
            if (data.tipo === 'resultado') {
              setResultado(data.datos);
              setLoading(false);
            } else if (data.tipo === 'error') {
              setError(data.mensaje);
              setLoading(false);
            } else {
              setLogs(prev => [...prev, {
                tipo: data.tipo,
                mensaje: data.mensaje,
                timestamp: data.timestamp
              }]);
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      setLoading(false);
    }
  };

  const togglePaso = (index: number) => {
    const newExpanded = new Set(expandedPasos);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedPasos(newExpanded);
  };

  const getIconoPorTipo = (tipo: string) => {
    switch (tipo) {
      case 'columna':
        return <Database className="h-5 w-5 text-blue-600" />;
      case 'procedimiento':
        return <FileCode className="h-5 w-5 text-purple-600" />;
      case 'tabla_origen':
        return <Database className="h-5 w-5 text-green-600" />;
      default:
        return <Code className="h-5 w-5 text-gray-600" />;
    }
  };

  const getLogColor = (tipo: string) => {
    switch (tipo) {
      case 'success':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
      case 'warning':
        return 'text-yellow-600';
      default:
        return 'text-gray-600';
    }
  };

  const getColorPorTipo = (tipo: string) => {
    switch (tipo) {
      case 'columna':
        return 'bg-blue-50 border-blue-200';
      case 'procedimiento':
        return 'bg-purple-50 border-purple-200';
      case 'tabla_origen':
        return 'bg-green-50 border-green-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const copiarCodigo = async (codigo: string, index: number) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (err) {
      console.error('Error al copiar:', err);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <GitBranch className="h-8 w-8" />
              <div>
                <h2 className="text-2xl font-bold">Análisis de Linaje de Datos</h2>
                <p className="text-blue-100 text-sm mt-1">
                  {esquema}.{tabla}.{columna}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {!resultado && !loading && (
            <div className="text-center py-12">
              <GitBranch className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Analizar Linaje de Datos
              </h3>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Este análisis trazará el origen de la columna <strong>{columna}</strong> hacia atrás,
                identificando procedimientos almacenados, transformaciones y tablas de origen.
                El proceso puede tomar varios segundos dependiendo de la complejidad.
              </p>
              <button
                onClick={analizarLinaje}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium flex items-center gap-2 mx-auto"
              >
                <GitBranch className="h-5 w-5" />
                Iniciar Análisis de Linaje
              </button>
            </div>
          )}

          {loading && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
                <h3 className="text-lg font-semibold text-gray-900">
                  Analizando linaje de datos...
                </h3>
              </div>
              
              {/* Console de logs en tiempo real */}
              <div className="bg-gray-900 rounded-lg p-4 max-h-96 overflow-y-auto">
                <div className="flex items-center gap-2 mb-3 text-gray-400">
                  <Terminal className="h-4 w-4" />
                  <span className="text-sm font-mono">Console de análisis</span>
                </div>
                <div className="space-y-1 font-mono text-sm">
                  {logs.map((log, idx) => (
                    <div key={idx} className={`${getLogColor(log.tipo)}`}>
                      <span className="text-gray-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                      {' '}{log.mensaje}
                    </div>
                  ))}
                  {logs.length === 0 && (
                    <div className="text-gray-500">Iniciando análisis...</div>
                  )}
                  <div ref={logsEndRef} />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-red-800 font-medium">Error al analizar linaje:</p>
              <p className="text-red-600 text-sm mt-1">{error}</p>
            </div>
          )}

          {resultado && (
            <div className="space-y-6">
              {/* Resumen */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <GitBranch className="h-5 w-5 text-blue-600" />
                  Resumen del Linaje
                </h3>
                <p className="text-gray-700">{resultado.resumen}</p>
              </div>

              {/* Pasos del linaje */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Code className="h-5 w-5 text-purple-600" />
                  Flujo de Transformaciones ({resultado.pasos.length} pasos desde origen hasta destino)
                </h3>

                <div className="space-y-4">
                  {resultado.pasos.map((paso, index) => {
                    const siguientePaso = resultado.pasos[index + 1];
                    const cambioNivel = siguientePaso && siguientePaso.nivel !== paso.nivel;
                    
                    return (
                      <div key={index}>
                        <div
                          className={`border-2 rounded-lg transition-all ${getColorPorTipo(paso.tipo)} ${paso.nivel === 0 ? 'border-blue-500 shadow-lg' : ''}`}
                          style={{ 
                            marginLeft: `${paso.nivel * 32}px`,
                            maxWidth: `calc(100% - ${paso.nivel * 32}px)`
                          }}
                        >
                          <button
                            onClick={() => togglePaso(index)}
                            className="w-full p-4 flex items-start gap-3 hover:bg-white/50 transition-colors text-left"
                          >
                            <div className="flex-shrink-0 mt-0.5">
                              {getIconoPorTipo(paso.tipo)}
                            </div>
                            
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="font-mono text-sm font-semibold text-gray-900">
                                  {paso.esquema}.{paso.nombre}
                                </span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${paso.nivel === 0 ? 'bg-blue-500 text-white' : 'bg-white/80 text-gray-600'}`}>
                                  Nivel {paso.nivel}
                                </span>
                                <span className="text-xs bg-white/80 px-2 py-0.5 rounded-full text-gray-600 capitalize">
                                  {paso.tipo === 'tabla_origen' ? '🎯 Origen' : paso.tipo === 'procedimiento' ? '⚙️ Proc' : '📊 Tabla'}
                                </span>
                              </div>

                              {paso.transformacion && (
                                <p className="text-sm text-gray-700 mb-2 leading-relaxed">
                                  {paso.transformacion}
                                </p>
                              )}

                              {paso.columnaOrigen && paso.tablaOrigen && (
                                <div className="flex items-center gap-2 text-xs bg-white/60 px-2 py-1 rounded">
                                  <ChevronRight className="h-3 w-3 text-blue-600" />
                                  <span>
                                    <strong className="text-blue-900">{paso.tablaOrigen}.{paso.columnaOrigen}</strong>
                                  </span>
                                </div>
                              )}
                            </div>

                            <ChevronRight
                              className={`h-5 w-5 text-gray-400 flex-shrink-0 transition-transform ${
                                expandedPasos.has(index) ? 'transform rotate-90' : ''
                              }`}
                            />
                          </button>

                      {expandedPasos.has(index) && (
                        <div className="px-4 pb-4 space-y-3">
                          {paso.condiciones && paso.condiciones.length > 0 && (
                            <div>
                              <h4 className="text-sm font-semibold text-gray-700 mb-2">
                                Condiciones Aplicadas:
                              </h4>
                              <ul className="list-disc list-inside space-y-1">
                                {paso.condiciones.map((condicion, idx) => (
                                  <li key={idx} className="text-sm text-gray-600">
                                    {condicion}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {paso.codigoSQL && (
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-sm font-semibold text-gray-700">
                                  Código SQL (extracto):
                                </h4>
                                <button
                                  onClick={() => copiarCodigo(paso.codigoSQL!, index)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-colors"
                                  title="Copiar código"
                                >
                                  {copiedIndex === index ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-green-600" />
                                      <span className="text-green-600">Copiado</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" />
                                      <span>Copiar</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <pre className="bg-gray-900 text-gray-100 p-3 rounded text-xs overflow-x-auto">
                                {paso.codigoSQL}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                        </div>
                        
                        {/* Flecha visual entre niveles */}
                        {cambioNivel && (
                          <div 
                            className="flex items-center gap-2 my-2 text-gray-400"
                            style={{ marginLeft: `${Math.min(paso.nivel, siguientePaso.nivel) * 32 + 20}px` }}
                          >
                            <div className="flex-1 border-t-2 border-dashed border-gray-300"></div>
                            <ChevronRight className="h-4 w-4" />
                            <div className="flex-1 border-t-2 border-dashed border-gray-300"></div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Acción para volver a analizar */}
              <div className="flex justify-center pt-4">
                <button
                  onClick={analizarLinaje}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm font-medium"
                >
                  Volver a Analizar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t bg-gray-50 px-6 py-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-medium"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
