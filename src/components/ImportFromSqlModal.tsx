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
  const [previewData, setPreviewData] = useState<any>(null);

  // Cargar esquemas al abrir el modal
  useEffect(() => {
    if (isOpen) {
      loadEsquemas();
    } else {
      // Reset al cerrar
      setStep(1);
      setSelectedEsquema('');
      setSelectedTabla('');
      setSearchEsquema('');
      setSearchTabla('');
      setPreviewData(null);
    }
  }, [isOpen]);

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
    try {
      const response = await fetch(
        `/api/catalogo-sql?esquema=${encodeURIComponent(esquema)}&tabla=${encodeURIComponent(tabla)}`
      );
      if (response.ok) {
        const data = await response.json();
        setPreviewData(data);
        setStep(3);
      }
    } catch (error) {
      console.error('Error al cargar preview:', error);
      alert('Error al cargar la información de la tabla');
    } finally {
      setLoading(false);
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
        columnas: previewData.columnas || [],
        datosEjemplo: previewData.datosEjemplo || ''
      });
      onClose();
    }
  };

  const filteredEsquemas = esquemas.filter(e => 
    e.nombre.toLowerCase().includes(searchEsquema.toLowerCase())
  );

  const filteredTablas = tablas.filter(t => 
    t.nombre.toLowerCase().includes(searchTabla.toLowerCase())
  );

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
                  <div className="mb-4">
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

              {/* Step 3: Preview y Confirmación */}
              {step === 3 && previewData && (
                <div className="space-y-6">
                  <div className="flex items-center gap-4 mb-4">
                    <button
                      onClick={() => setStep(2)}
                      className="text-blue-600 hover:text-blue-700 font-medium"
                    >
                      ← Volver a tablas
                    </button>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-bold text-lg text-gray-900 mb-2">
                      {previewData.esquema}.{previewData.tabla}
                    </h3>
                    {previewData.descripcion && (
                      <p className="text-gray-700">{previewData.descripcion}</p>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Columns className="w-5 h-5" />
                      Columnas ({previewData.columnas?.length || 0})
                    </h4>
                    <div className="max-h-64 overflow-auto border border-gray-200 rounded-lg">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 sticky top-0">
                          <tr>
                            <th className="px-4 py-2 text-left font-semibold text-gray-700">Nombre</th>
                            <th className="px-4 py-2 text-left font-semibold text-gray-700">Tipo</th>
                            <th className="px-4 py-2 text-center font-semibold text-gray-700">Nullable</th>
                            <th className="px-4 py-2 text-center font-semibold text-gray-700">PK</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.columnas?.map((col: any, idx: number) => (
                            <tr key={idx} className="border-t border-gray-200 hover:bg-gray-50">
                              <td className="px-4 py-2 font-mono">{col.nombre}</td>
                              <td className="px-4 py-2 text-gray-600">{col.tipoDato}</td>
                              <td className="px-4 py-2 text-center">
                                {col.esNullable ? '✓' : '✗'}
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
