'use client';

import { useState, useEffect } from 'react';
import { X, Database, Table, Columns, Loader2, Download } from 'lucide-react';

interface ImportFromSqlModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (data: {
    esquema: string;
    tabla: string;
    descripcion: string;
    explicacion?: string;
    tipoTabla?: string;
    areaNegocio?: string;
    categoria?: string;
    columnas: any[];
    datosEjemplo: string;
  }) => void;
}

interface Esquema {
  nombre: string;
  cantidadTablas: number;
}

interface Tabla {
  nombre: string;
  descripcion?: string;
}

export default function ImportFromSqlModal({ isOpen, onClose, onImport }: ImportFromSqlModalProps) {
  const [step, setStep] = useState(1); // 1: seleccionar esquema, 2: seleccionar tabla, 3: confirmación
  const [esquemas, setEsquemas] = useState<Esquema[]>([]);
  const [tablas, setTablas] = useState<Tabla[]>([]);
  const [selectedEsquema, setSelectedEsquema] = useState('');
  const [selectedTabla, setSelectedTabla] = useState('');
  const [searchEsquema, setSearchEsquema] = useState('');
  const [searchTabla, setSearchTabla] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingIA, setLoadingIA] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [categoriasExistentes, setCategoriasExistentes] = useState<string[]>([]);
  const [areasExistentes, setAreasExistentes] = useState<string[]>([]);
  const [tablasImportadas, setTablasImportadas] = useState<Set<string>>(new Set());
  const [escribirNuevaCategoria, setEscribirNuevaCategoria] = useState(false);
  const [escribirNuevaArea, setEscribirNuevaArea] = useState(false);

  // Cargar esquemas al abrir el modal
  useEffect(() => {
    if (isOpen) {
      loadEsquemas();
      loadCategoriasYAreas();
      loadTablasImportadas();
    } else {
      // Reset al cerrar
      setStep(1);
      setSelectedEsquema('');
      setSelectedTabla('');
      setSearchEsquema('');
      setSearchTabla('');
      setPreviewData(null);
      setEscribirNuevaCategoria(false);
      setEscribirNuevaArea(false);
    }
  }, [isOpen]);

  const loadCategoriasYAreas = async () => {
    try {
      const response = await fetch('/api/filtros');
      if (response.ok) {
        const data = await response.json();
        setCategoriasExistentes(data.categorias || []);
        setAreasExistentes(data.areasNegocio || []);
      }
    } catch (error) {
      console.error('Error al cargar filtros:', error);
    }
  };

  const loadTablasImportadas = async () => {
    try {
      const response = await fetch('/api/tablas');
      if (response.ok) {
        const tablas = await response.json();
        const importadas = new Set<string>(
          tablas.map((t: any) => `${t.esquema}.${t.nombre}`)
        );
        setTablasImportadas(importadas);
      }
    } catch (error) {
      console.error('Error al cargar tablas importadas:', error);
    }
  };

  const loadEsquemas = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/catalogo-sql');
      if (response.ok) {
        const data = await response.json();
        setEsquemas(data.esquemas || []);
      }
    } catch (error) {
      console.error('Error al cargar esquemas:', error);
      alert('Error al cargar los esquemas del catálogo SQL');
    } finally {
      setLoading(false);
    }
  };

  const loadTablas = async (esquema: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/catalogo-sql?esquema=${encodeURIComponent(esquema)}`);
      if (response.ok) {
        const data = await response.json();
        setTablas(data.tablas || []);
        setStep(2);
      }
    } catch (error) {
      console.error('Error al cargar tablas:', error);
      alert('Error al cargar las tablas del esquema');
    } finally {
      setLoading(false);
    }
  };

  const loadPreview = async (esquema: string, tabla: string) => {
    setLoading(true);
    setLoadingIA(true);
    try {
      const response = await fetch(
        `/api/catalogo-sql?esquema=${encodeURIComponent(esquema)}&tabla=${encodeURIComponent(tabla)}`
      );
      if (response.ok) {
        const data = await response.json();
        setPreviewData(data);
        setStep(3);
        
        // Llamar a la IA para sugerencias en paralelo
        generarSugerenciasIA(esquema, tabla, data.columnas);
      }
    } catch (error) {
      console.error('Error al cargar preview:', error);
      alert('Error al cargar la información de la tabla');
      setLoadingIA(false);
    } finally {
      setLoading(false);
    }
  };

  const generarSugerenciasIA = async (esquema: string, tabla: string, columnas: any[]) => {
    try {
      const response = await fetch('/api/ia-sugerencias', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          esquema,
          nombreTabla: tabla,
          columnas: columnas.map((col: any) => ({
            nombre: col.nombre,
            tipoDato: col.tipoDato,
            esNullable: col.esNullable,
            esPrimaryKey: col.esPrimaryKey
          }))
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const sugerencias = data.sugerencias;
        
        // Aplicar sugerencias al previewData
        setPreviewData((prev: any) => {
          if (!prev) return prev;
          
          // Actualizar columnas con descripciones de IA
          const columnasActualizadas = prev.columnas.map((col: any) => ({
            ...col,
            descripcion: sugerencias.columnasDescripciones?.[col.nombre] || col.descripcion || ''
          }));

          // Verificar si las sugerencias de IA existen en las listas
          const areaSugerida = sugerencias.areaNegocio || '';
          const categoriaSugerida = sugerencias.categoria || '';
          
          // Si la sugerencia no está en la lista, activar modo escritura
          if (areaSugerida && !areasExistentes.includes(areaSugerida)) {
            setEscribirNuevaArea(true);
          }
          if (categoriaSugerida && !categoriasExistentes.includes(categoriaSugerida)) {
            setEscribirNuevaCategoria(true);
          }

          return {
            ...prev,
            tipoTabla: sugerencias.tipoTabla || prev.tipoTabla || '',
            areaNegocio: areaSugerida || prev.areaNegocio || '',
            categoria: categoriaSugerida || prev.categoria || '',
            descripcion: sugerencias.descripcion || prev.descripcion || '',
            explicacion: sugerencias.explicacion || prev.explicacion || '',
            columnas: columnasActualizadas
          };
        });
      }
    } catch (error) {
      console.error('Error al generar sugerencias de IA:', error);
      // No mostrar error al usuario, simplemente no aplicar sugerencias
    } finally {
      setLoadingIA(false);
    }
  };

  const handleSelectEsquema = (esquema: string) => {
    setSelectedEsquema(esquema);
    loadTablas(esquema);
  };

  const handleSelectTabla = (tabla: string) => {
    setSelectedTabla(tabla);
    loadPreview(selectedEsquema, tabla);
  };

  const handleConfirmImport = () => {
    if (previewData) {
      onImport({
        esquema: previewData.esquema,
        tabla: previewData.tabla,
        descripcion: previewData.descripcion || '',
        explicacion: previewData.explicacion || '',
        tipoTabla: previewData.tipoTabla || '',
        areaNegocio: previewData.areaNegocio || '',
        categoria: previewData.categoria || '',
        columnas: previewData.columnas || [],
        datosEjemplo: previewData.datosEjemplo || ''
      });
      onClose();
    }
  };

  const filteredEsquemas = esquemas.filter(e => 
    e.nombre.toLowerCase().includes(searchEsquema.toLowerCase())
  );

  const filteredTablas = tablas.filter(t => {
    const nombreCompleto = `${selectedEsquema}.${t.nombre}`;
    const yaImportada = tablasImportadas.has(nombreCompleto);
    const coincideBusqueda = t.nombre.toLowerCase().includes(searchTabla.toLowerCase());
    return !yaImportada && coincideBusqueda;
  });

  const tablasDisponibles = tablas.filter(t => {
    const nombreCompleto = `${selectedEsquema}.${t.nombre}`;
    return !tablasImportadas.has(nombreCompleto);
  }).length;

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        // Cerrar solo si se hace clic en el fondo oscuro
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div 
        className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <Database className="w-6 h-6 text-blue-600" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                Importar desde Catálogo SQL
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {step === 1 && 'Paso 1: Selecciona un esquema'}
                {step === 2 && `Paso 2: Selecciona una tabla de ${selectedEsquema}`}
                {step === 3 && 'Paso 3: Revisa y confirma la importación'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
          ) : (
            <>
              {/* Step 1: Seleccionar Esquema */}
              {step === 1 && (
                <div>
                  <div className="mb-4 space-y-3">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <p className="text-sm text-blue-800">
                        <span className="font-semibold">{tablasDisponibles}</span> de <span className="font-semibold">{tablas.length}</span> tablas disponibles para importar
                        {tablas.length - tablasDisponibles > 0 && (
                          <span className="text-blue-600"> ({tablas.length - tablasDisponibles} ya importadas)</span>
                        )}
                      </p>
                    </div>
                    <input
                      type="text"
                      placeholder="Buscar esquema..."
                      value={searchEsquema}
                      onChange={(e) => setSearchEsquema(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredEsquemas.map((esquema) => (
                      <button
                        key={esquema.nombre}
                        onClick={() => handleSelectEsquema(esquema.nombre)}
                        className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
                      >
                        <div className="flex items-center gap-3">
                          <Database className="w-5 h-5 text-gray-400 group-hover:text-blue-600" />
                          <div>
                            <div className="font-semibold text-gray-900">{esquema.nombre}</div>
                            <div className="text-sm text-gray-500">
                              {esquema.cantidadTablas} {esquema.cantidadTablas === 1 ? 'tabla' : 'tablas'}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {filteredEsquemas.length === 0 && (
                    <div className="text-center py-12 text-gray-500">
                      No se encontraron esquemas
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Seleccionar Tabla */}
              {step === 2 && (
                <div>
                  <div className="mb-4 flex items-center gap-4">
                    <button
                      onClick={() => setStep(1)}
                      className="text-blue-600 hover:text-blue-700 font-medium"
                    >
                      ← Volver a esquemas
                    </button>
                    <input
                      type="text"
                      placeholder="Buscar tabla..."
                      value={searchTabla}
                      onChange={(e) => setSearchTabla(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div className="space-y-2">
                    {filteredTablas.map((tabla) => (
                      <button
                        key={tabla.nombre}
                        onClick={() => handleSelectTabla(tabla.nombre)}
                        className="w-full p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
                      >
                        <div className="flex items-start gap-3">
                          <Table className="w-5 h-5 text-gray-400 group-hover:text-blue-600 mt-1" />
                          <div className="flex-1">
                            <div className="font-semibold text-gray-900">{tabla.nombre}</div>
                            {tabla.descripcion && (
                              <div className="text-sm text-gray-500 mt-1">{tabla.descripcion}</div>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {filteredTablas.length === 0 && (
                    <div className="text-center py-12 text-gray-500">
                      No se encontraron tablas en este esquema
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Preview y Confirmación con Sugerencias IA */}
              {step === 3 && previewData && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-4">
                    <button
                      onClick={() => setStep(2)}
                      className="text-blue-600 hover:text-blue-700 font-medium"
                    >
                      ← Volver a tablas
                    </button>
                    {loadingIA && (
                      <div className="flex items-center gap-2 text-sm text-blue-600">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Generando sugerencias con IA...</span>
                      </div>
                    )}
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-bold text-lg text-gray-900 mb-2">
                      {previewData.esquema}.{previewData.tabla}
                    </h3>
                  </div>

                  {/* Información de la Tabla */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Tipo de Tabla
                      </label>
                      <select
                        value={previewData.tipoTabla || ''}
                        onChange={(e) => setPreviewData({...previewData, tipoTabla: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Seleccionar...</option>
                        <option value="Dimensión">Dimensión</option>
                        <option value="Hechos">Hechos</option>
                        <option value="Staging">Staging</option>
                        <option value="Maestro">Maestro</option>
                        <option value="Transaccional">Transaccional</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Área de Negocio
                      </label>
                      {!escribirNuevaArea && areasExistentes.length > 0 ? (
                        <div className="space-y-2">
                          <select
                            value={areasExistentes.includes(previewData.areaNegocio) ? previewData.areaNegocio : ''}
                            onChange={(e) => {
                              if (e.target.value === '__nueva__') {
                                setEscribirNuevaArea(true);
                              } else {
                                setPreviewData({...previewData, areaNegocio: e.target.value});
                              }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Seleccionar...</option>
                            {areasExistentes.map((area) => (
                              <option key={area} value={area}>{area}</option>
                            ))}
                            <option value="__nueva__">✏️ Escribir nueva área...</option>
                          </select>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={previewData.areaNegocio || ''}
                            onChange={(e) => setPreviewData({...previewData, areaNegocio: e.target.value})}
                            placeholder="Escribe el área de negocio..."
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            autoFocus
                          />
                          {areasExistentes.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setEscribirNuevaArea(false);
                              }}
                              className="text-sm text-blue-600 hover:text-blue-700"
                            >
                              ← Volver a seleccionar existente
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Categoría
                      </label>
                      {!escribirNuevaCategoria && categoriasExistentes.length > 0 ? (
                        <div className="space-y-2">
                          <select
                            value={categoriasExistentes.includes(previewData.categoria) ? previewData.categoria : ''}
                            onChange={(e) => {
                              if (e.target.value === '__nueva__') {
                                setEscribirNuevaCategoria(true);
                              } else {
                                setPreviewData({...previewData, categoria: e.target.value});
                              }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Seleccionar...</option>
                            {categoriasExistentes.map((cat) => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                            <option value="__nueva__">✏️ Escribir nueva categoría...</option>
                          </select>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={previewData.categoria || ''}
                            onChange={(e) => setPreviewData({...previewData, categoria: e.target.value})}
                            placeholder="Escribe la categoría..."
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            autoFocus
                          />
                          {categoriasExistentes.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setEscribirNuevaCategoria(false);
                              }}
                              className="text-sm text-blue-600 hover:text-blue-700"
                            >
                              ← Volver a seleccionar existente
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Descripción
                      </label>
                      <input
                        type="text"
                        value={previewData.descripcion || ''}
                        onChange={(e) => setPreviewData({...previewData, descripcion: e.target.value})}
                        placeholder="Descripción breve de la tabla..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Explicación Detallada
                      </label>
                      <textarea
                        value={previewData.explicacion || ''}
                        onChange={(e) => setPreviewData({...previewData, explicacion: e.target.value})}
                        placeholder="Explicación más detallada del propósito y contenido..."
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Columnas con descripciones editables */}
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Columns className="w-5 h-5" />
                      Columnas ({previewData.columnas?.length || 0})
                    </h4>
                    <div className="max-h-96 overflow-auto border border-gray-200 rounded-lg">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 sticky top-0">
                          <tr>
                            <th className="px-4 py-2 text-left font-semibold text-gray-700">Nombre</th>
                            <th className="px-4 py-2 text-left font-semibold text-gray-700">Tipo</th>
                            <th className="px-4 py-2 text-left font-semibold text-gray-700 w-2/5">Descripción</th>
                            <th className="px-4 py-2 text-center font-semibold text-gray-700">PK</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.columnas?.map((col: any, idx: number) => (
                            <tr key={idx} className="border-t border-gray-200 hover:bg-gray-50">
                              <td className="px-4 py-2 font-mono text-xs">{col.nombre}</td>
                              <td className="px-4 py-2 text-gray-600 text-xs">{col.tipoDato}</td>
                              <td className="px-4 py-2">
                                <input
                                  type="text"
                                  value={col.descripcion || ''}
                                  onChange={(e) => {
                                    const columnasActualizadas = [...previewData.columnas];
                                    columnasActualizadas[idx] = {...col, descripcion: e.target.value};
                                    setPreviewData({...previewData, columnas: columnasActualizadas});
                                  }}
                                  placeholder="Descripción de la columna..."
                                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                                />
                              </td>
                              <td className="px-4 py-2 text-center">
                                {col.esPrimaryKey ? '🔑' : ''}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {previewData.datosEjemplo && (
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                        <Download className="w-5 h-5" />
                        Datos de Ejemplo (Top 10)
                      </h4>
                      <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 max-h-64 overflow-auto text-xs">
                        {previewData.datosEjemplo}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t p-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
          >
            Cancelar
          </button>
          {step === 3 && (
            <button
              onClick={handleConfirmImport}
              disabled={loading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Importar Tabla
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
