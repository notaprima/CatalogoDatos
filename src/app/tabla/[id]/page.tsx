'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ArrowLeft, Edit2, Trash2, Plus, Database, 
  Calendar, Tag, Loader2, Table, FileCode, Network 
} from 'lucide-react';
import ColumnTable from '@/components/ColumnTable';
import ColumnForm from '@/components/ColumnForm';
import TableForm from '@/components/TableForm';
import ConfirmDialog from '@/components/ConfirmDialog';
import ImportColumnsModal from '@/components/ImportColumnsModal';
import DiagramaERModal from '@/components/DiagramaERModal';
import LinajeViewer from '@/components/LinajeViewer';
import { Tabla, Columna } from '@/types';

export default function TablaDetailPage() {
  const params = useParams();
  const router = useRouter();
  const tablaId = Number(params.id);

  const [tabla, setTabla] = useState<Tabla | null>(null);
  const [columnas, setColumnas] = useState<Columna[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados para modales
  const [showTableForm, setShowTableForm] = useState(false);
  const [showColumnForm, setShowColumnForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showDiagramaER, setShowDiagramaER] = useState(false);
  const [showLinajeViewer, setShowLinajeViewer] = useState(false);
  const [columnaLinaje, setColumnaLinaje] = useState<Columna | null>(null);
  const [editingColumna, setEditingColumna] = useState<Columna | undefined>();
  const [showDeleteTableConfirm, setShowDeleteTableConfirm] = useState(false);
  const [showDeleteColumnConfirm, setShowDeleteColumnConfirm] = useState(false);
  const [columnaToDelete, setColumnaToDelete] = useState<Columna | undefined>();

  // Cargar datos de la tabla
  const loadTabla = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [tablaRes, columnasRes] = await Promise.all([
        fetch(`/api/tablas/${tablaId}`),
        fetch(`/api/tablas/${tablaId}/columnas`)
      ]);

      if (!tablaRes.ok) {
        throw new Error('Tabla no encontrada');
      }

      const tablaData = await tablaRes.json();
      const columnasData = columnasRes.ok ? await columnasRes.json() : [];

      setTabla(tablaData);
      setColumnas(columnasData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, [tablaId]);

  useEffect(() => {
    if (tablaId) {
      loadTabla();
    }
  }, [tablaId, loadTabla]);

  // Actualizar tabla
  const handleUpdateTabla = async (updatedTabla: Tabla) => {
    try {
      const response = await fetch(`/api/tablas/${tablaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTabla)
      });

      if (!response.ok) {
        throw new Error('Error al actualizar la tabla');
      }

      setShowTableForm(false);
      loadTabla();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al actualizar');
    }
  };

  // Eliminar tabla
  const handleDeleteTabla = async () => {
    try {
      const response = await fetch(`/api/tablas/${tablaId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Error al eliminar la tabla');
      }

      router.push('/');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  // Crear o actualizar columna
  const handleSaveColumna = async (columna: Columna) => {
    try {
      const isEditing = !!editingColumna?.id;
      const url = isEditing 
        ? `/api/tablas/${tablaId}/columnas/${editingColumna.id}`
        : `/api/tablas/${tablaId}/columnas`;
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(columna)
      });

      if (!response.ok) {
        throw new Error('Error al guardar la columna');
      }

      setShowColumnForm(false);
      setEditingColumna(undefined);
      loadTabla();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al guardar');
    }
  };

  // Eliminar columna
  const handleDeleteColumna = async () => {
    if (!columnaToDelete?.id) return;

    try {
      const response = await fetch(`/api/tablas/${tablaId}/columnas/${columnaToDelete.id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Error al eliminar la columna');
      }

      setShowDeleteColumnConfirm(false);
      setColumnaToDelete(undefined);
      loadTabla();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  // Importar columnas desde CREATE TABLE
  const handleImportColumnas = async (columnasToImport: Columna[]) => {
    try {
      let successCount = 0;
      let errorCount = 0;

      for (const columna of columnasToImport) {
        try {
          const response = await fetch(`/api/tablas/${tablaId}/columnas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(columna)
          });

          if (response.ok) {
            successCount++;
          } else {
            errorCount++;
          }
        } catch {
          errorCount++;
        }
      }

      setShowImportModal(false);
      loadTabla();

      if (errorCount > 0) {
        alert(`Importación completada: ${successCount} columnas creadas, ${errorCount} errores (posibles duplicados)`);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al importar');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-primary-600 animate-spin" />
      </div>
    );
  }

  if (error || !tabla) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Database className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            {error || 'Tabla no encontrada'}
          </h2>
          <button
            onClick={() => router.push('/')}
            className="text-primary-600 hover:text-primary-800 flex items-center gap-2 mx-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al catálogo
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="h-5 w-5 text-gray-600" />
              </button>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-100 rounded-lg">
                  <Table className="h-6 w-6 text-primary-600" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">
                    {tabla.esquema}.{tabla.nombre}
                  </h1>
                  <div className="flex items-center gap-2 flex-wrap">
                    {tabla.tipoTabla && (
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        tabla.tipoTabla === 'DataMart' ? 'bg-blue-100 text-blue-800' :
                        tabla.tipoTabla === 'Dimensión' ? 'bg-purple-100 text-purple-800' :
                        tabla.tipoTabla === 'Maestra' ? 'bg-green-100 text-green-800' :
                        tabla.tipoTabla === 'Staging' ? 'bg-orange-100 text-orange-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {tabla.tipoTabla}
                      </span>
                    )}
                    {tabla.areaNegocio && (
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        tabla.areaNegocio === 'Biometano' ? 'bg-emerald-100 text-emerald-800' :
                        tabla.areaNegocio === 'Distribuidora' ? 'bg-sky-100 text-sky-800' :
                        tabla.areaNegocio === 'Green' ? 'bg-lime-100 text-lime-800' :
                        tabla.areaNegocio === 'Grupo' ? 'bg-amber-100 text-amber-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {tabla.areaNegocio}
                      </span>
                    )}
                    {tabla.categoria && (
                      <div className="flex items-center gap-1">
                        <Tag className="h-3 w-3 text-gray-400" />
                        <span className="text-sm text-gray-500">{tabla.categoria}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDiagramaER(true)}
                className="px-3 py-2 text-purple-600 hover:bg-purple-50 rounded-lg 
                           transition-colors flex items-center gap-2 border border-purple-200"
              >
                <Network className="h-4 w-4" />
                Ver Relaciones
              </button>
              <button
                onClick={() => setShowTableForm(true)}
                className="px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg 
                           transition-colors flex items-center gap-2"
              >
                <Edit2 className="h-4 w-4" />
                Editar
              </button>
              <button
                onClick={() => setShowDeleteTableConfirm(true)}
                className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg 
                           transition-colors flex items-center gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Eliminar
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Información de la tabla */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Información de la Tabla
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Descripción</h3>
              <p className="text-gray-900">
                {tabla.descripcion || 'Sin descripción'}
              </p>
            </div>
            
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Fechas</h3>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                {tabla.fechaCreacion && (
                  <div className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    <span>Creada: {new Date(tabla.fechaCreacion).toLocaleDateString('es-ES')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {tabla.explicacion && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-500 mb-1">
                Explicación Detallada
              </h3>
              <p className="text-gray-900 whitespace-pre-wrap">
                {tabla.explicacion}
              </p>
            </div>
          )}

          {tabla.datosEjemplo && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-500 mb-2">
                Datos de Ejemplo
              </h3>
              <div className="overflow-x-auto border rounded-lg">
                <table className="min-w-full divide-y divide-gray-200">
                  {(() => {
                    const lines = tabla.datosEjemplo.trim().split('\n');
                    const headers = lines[0]?.split('\t') || [];
                    const rows = lines.slice(1);
                    return (
                      <>
                        <thead className="bg-gray-50">
                          <tr>
                            {headers.map((header, idx) => (
                              <th key={idx} className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {rows.map((row, rowIdx) => (
                            <tr key={rowIdx} className="hover:bg-gray-50">
                              {row.split('\t').map((cell, cellIdx) => (
                                <td key={cellIdx} className="px-3 py-2 text-sm text-gray-600 whitespace-nowrap">
                                  {cell || <span className="text-gray-300">NULL</span>}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </>
                    );
                  })()}
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Columnas */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Columnas ({columnas.length})
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowImportModal(true)}
                className="px-3 py-2 text-primary-600 border border-primary-300 hover:bg-primary-50 
                           rounded-lg transition-colors flex items-center gap-2 text-sm"
              >
                <FileCode className="h-4 w-4" />
                Importar desde DDL
              </button>
              <button
                onClick={() => {
                  setEditingColumna(undefined);
                  setShowColumnForm(true);
                }}
                className="px-3 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg 
                           transition-colors flex items-center gap-2 text-sm"
              >
                <Plus className="h-4 w-4" />
                Añadir Columna
              </button>
            </div>
          </div>

          <ColumnTable
            columnas={columnas}
            tablaNombre={tabla.nombre}
            tablaEsquema={tabla.esquema}
            onEdit={(columna) => {
              setEditingColumna(columna);
              setShowColumnForm(true);
            }}
            onDelete={(columna) => {
              setColumnaToDelete(columna);
              setShowDeleteColumnConfirm(true);
            }}
            onVerLinaje={(columna) => {
              setColumnaLinaje(columna);
              setShowLinajeViewer(true);
            }}
          />
        </div>
      </div>

      {/* Modals */}
      {showTableForm && tabla && (
        <TableForm
          tabla={tabla}
          onSave={handleUpdateTabla}
          onClose={() => setShowTableForm(false)}
        />
      )}

      {showColumnForm && (
        <ColumnForm
          columna={editingColumna}
          tablaId={tablaId}
          onSave={handleSaveColumna}
          onClose={() => {
            setShowColumnForm(false);
            setEditingColumna(undefined);
          }}
        />
      )}

      {showDeleteTableConfirm && (
        <ConfirmDialog
          title="Eliminar Tabla"
          message={`¿Estás seguro de que deseas eliminar la tabla "${tabla.esquema}.${tabla.nombre}"? Esta acción también eliminará todas las columnas asociadas y no se puede deshacer.`}
          confirmLabel="Eliminar"
          onConfirm={handleDeleteTabla}
          onCancel={() => setShowDeleteTableConfirm(false)}
        />
      )}

      {showDeleteColumnConfirm && columnaToDelete && (
        <ConfirmDialog
          title="Eliminar Columna"
          message={`¿Estás seguro de que deseas eliminar la columna "${columnaToDelete.nombre}"? Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          onConfirm={handleDeleteColumna}
          onCancel={() => {
            setShowDeleteColumnConfirm(false);
            setColumnaToDelete(undefined);
          }}
        />
      )}

      {showImportModal && (
        <ImportColumnsModal
          tablaId={tablaId}
          onImport={handleImportColumnas}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {showDiagramaER && tabla && (
        <DiagramaERModal
          isOpen={showDiagramaER}
          onClose={() => setShowDiagramaER(false)}
          tablaId={tablaId}
          tablaNombre={tabla.nombre}
          esquema={tabla.esquema}
        />
      )}

      {showLinajeViewer && tabla && columnaLinaje && (
        <LinajeViewer
          esquema={tabla.esquema}
          tabla={tabla.nombre}
          columna={columnaLinaje.nombre}
          onClose={() => {
            setShowLinajeViewer(false);
            setColumnaLinaje(null);
          }}
        />
      )}
    </main>
  );
}
