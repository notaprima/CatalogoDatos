'use client';

import { useState, useEffect } from 'react';
import { X, Link2, Unlink, Loader2, Database, ExternalLink } from 'lucide-react';
import { Columna, ColumnaSimilar } from '@/types';

interface RelacionesColumnaModalProps {
  columna: Columna;
  tablaNombre: string;
  onClose: () => void;
}

const tipoRelacionColors: Record<string, string> = {
  'FK': 'bg-blue-100 text-blue-800',
  'LOOKUP': 'bg-purple-100 text-purple-800',
  'REFERENCIA': 'bg-green-100 text-green-800',
};

const tipoTablaColors: Record<string, string> = {
  'DataMart': 'bg-blue-100 text-blue-800',
  'Dimensión': 'bg-purple-100 text-purple-800',
  'Maestra': 'bg-green-100 text-green-800',
  'Staging': 'bg-orange-100 text-orange-800',
};

export default function RelacionesColumnaModal({ columna, tablaNombre, onClose }: RelacionesColumnaModalProps) {
  const [columnasSimilares, setColumnasSimilares] = useState<ColumnaSimilar[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);

  useEffect(() => {
    loadColumnasSimilares();
  }, [columna.id]);

  const loadColumnasSimilares = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/columnas/${columna.id}/similares`);
      
      if (!response.ok) {
        throw new Error('Error al cargar columnas similares');
      }
      
      const data = await response.json();
      setColumnasSimilares(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRelacion = async (columnaSimilar: ColumnaSimilar, tipoRelacion: string = 'FK') => {
    try {
      setProcessingId(columnaSimilar.id);

      if (columnaSimilar.esRelacion && columnaSimilar.relacionId) {
        // Eliminar relación
        const response = await fetch(`/api/relaciones?id=${columnaSimilar.relacionId}`, {
          method: 'DELETE'
        });

        if (!response.ok) {
          throw new Error('Error al eliminar relación');
        }
      } else {
        // Crear relación
        const response = await fetch('/api/relaciones', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            columnaOrigenId: columna.id,
            columnaDestinoId: columnaSimilar.id,
            tipoRelacion
          })
        });

        if (!response.ok) {
          throw new Error('Error al crear relación');
        }
      }

      // Recargar lista
      await loadColumnasSimilares();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al procesar');
    } finally {
      setProcessingId(null);
    }
  };

  const handleChangeTipoRelacion = async (columnaSimilar: ColumnaSimilar, nuevoTipo: string) => {
    if (!columnaSimilar.esRelacion) {
      // Si no hay relación, crearla con el tipo seleccionado
      await handleToggleRelacion(columnaSimilar, nuevoTipo);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-100 rounded-lg">
              <Link2 className="h-5 w-5 text-primary-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                Relaciones de Columna
              </h2>
              <p className="text-sm text-gray-500">
                <span className="font-mono">{tablaNombre}.{columna.nombre}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 text-primary-600 animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-8 text-red-600">
              <p>{error}</p>
            </div>
          ) : columnasSimilares.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Database className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p className="font-medium">No se encontraron columnas similares</p>
              <p className="text-sm mt-1">
                No hay otras columnas con el nombre "{columna.nombre}" en el catálogo.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-gray-600 mb-4">
                Se encontraron <span className="font-semibold">{columnasSimilares.length}</span> columnas 
                con el mismo nombre en otras tablas. Marca las que tengan relación:
              </p>
              
              {columnasSimilares.map((cs) => (
                <div 
                  key={cs.id}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    cs.esRelacion 
                      ? 'border-primary-300 bg-primary-50' 
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-medium text-gray-900">
                          {cs.tablaEsquema}.{cs.tablaNombre}
                        </span>
                        {cs.tipoTabla && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tipoTablaColors[cs.tipoTabla] || 'bg-gray-100 text-gray-800'}`}>
                            {cs.tipoTabla}
                          </span>
                        )}
                        {cs.esRelacion && cs.tipoRelacion && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tipoRelacionColors[cs.tipoRelacion] || 'bg-gray-100 text-gray-800'}`}>
                            {cs.tipoRelacion}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Columna: <span className="font-mono">{cs.nombre}</span>
                        <span className="mx-2">•</span>
                        Tipo: <span className="font-mono">{cs.tipoDato}</span>
                      </p>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {!cs.esRelacion && (
                        <select
                          className="text-sm border border-gray-300 rounded px-2 py-1 bg-white"
                          onChange={(e) => handleChangeTipoRelacion(cs, e.target.value)}
                          defaultValue=""
                        >
                          <option value="" disabled>Tipo...</option>
                          <option value="FK">FK</option>
                          <option value="LOOKUP">LOOKUP</option>
                          <option value="REFERENCIA">REFERENCIA</option>
                        </select>
                      )}
                      
                      <button
                        onClick={() => handleToggleRelacion(cs)}
                        disabled={processingId === cs.id}
                        className={`p-2 rounded-lg transition-colors flex items-center gap-2 ${
                          cs.esRelacion
                            ? 'bg-red-100 text-red-600 hover:bg-red-200'
                            : 'bg-primary-100 text-primary-600 hover:bg-primary-200'
                        }`}
                        title={cs.esRelacion ? 'Quitar relación' : 'Marcar como relación'}
                      >
                        {processingId === cs.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : cs.esRelacion ? (
                          <>
                            <Unlink className="h-4 w-4" />
                            <span className="text-sm">Quitar</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="h-4 w-4" />
                            <span className="text-sm">Vincular</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`/tabla/${cs.tablaId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-gray-400 hover:text-primary-600 transition-colors"
                        title="Ver tabla"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t bg-gray-50">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-500">
              <span className="font-semibold">FK:</span> Foreign Key • 
              <span className="font-semibold ml-2">LOOKUP:</span> Tabla de lookup • 
              <span className="font-semibold ml-2">REFERENCIA:</span> Referencia general
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
