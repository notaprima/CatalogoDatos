'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Database, Loader2, LayoutGrid, List, LogOut, Terminal, Users } from 'lucide-react';
import SearchBar from '@/components/SearchBar';
import FilterPanel from '@/components/FilterPanel';
import TableCard from '@/components/TableCard';
import TableForm from '@/components/TableForm';
import ConfirmDialog from '@/components/ConfirmDialog';
import AsistenteIA from '@/components/AsistenteIA';
import { Tabla } from '@/types';
import { useAuth } from '@/contexts/AuthContext';

type VistaTabla = 'cards' | 'lista';
type OrdenColumna = 'nombre' | 'esquema' | 'categoria' | 'tipoTabla' | 'areaNegocio' | 'datosSensibles';
type DireccionOrden = 'asc' | 'desc';

export default function Home() {
  const { user, logout } = useAuth();
  const [tablas, setTablas] = useState<Tabla[]>([]);
  const [filtros, setFiltros] = useState<{ esquemas: string[]; categorias: string[]; tiposTabla: string[]; areasNegocio: string[] }>({
    esquemas: [],
    categorias: [],
    tiposTabla: [],
    areasNegocio: []
  });
  const [busqueda, setBusqueda] = useState('');
  const [selectedEsquema, setSelectedEsquema] = useState('');
  const [selectedCategoria, setSelectedCategoria] = useState('');
  const [selectedTipoTabla, setSelectedTipoTabla] = useState('');
  const [selectedAreaNegocio, setSelectedAreaNegocio] = useState('');
  const [selectedDatosSensibles, setSelectedDatosSensibles] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vistaActual, setVistaActual] = useState<VistaTabla>('cards');
  const [ordenColumna, setOrdenColumna] = useState<OrdenColumna>('nombre');
  const [direccionOrden, setDireccionOrden] = useState<DireccionOrden>('asc');
  
  const [showTableForm, setShowTableForm] = useState(false);
  const [editingTabla, setEditingTabla] = useState<Tabla | undefined>();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [tablaToDelete, setTablaToDelete] = useState<Tabla | undefined>();

  // Cargar filtros disponibles
  const loadFiltros = useCallback(async () => {
    try {
      const response = await fetch('/api/filtros');
      if (response.ok) {
        const data = await response.json();
        setFiltros(data);
      }
    } catch (err) {
      console.error('Error al cargar filtros:', err);
    }
  }, []);

  // Cargar tablas
  const loadTablas = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams();
      if (busqueda) params.append('busqueda', busqueda);
      if (selectedEsquema) params.append('esquema', selectedEsquema);
      if (selectedCategoria) params.append('categoria', selectedCategoria);
      if (selectedTipoTabla) params.append('tipoTabla', selectedTipoTabla);
      if (selectedAreaNegocio) params.append('areaNegocio', selectedAreaNegocio);
      if (selectedDatosSensibles) params.append('datosSensibles', selectedDatosSensibles);

      const response = await fetch(`/api/tablas?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error('Error al cargar las tablas');
      }
      
      const data = await response.json();
      
      // Deduplicar por ID antes de establecer el estado
      const tablasUnicas = Array.from(
        new Map(data.map((tabla: Tabla) => [tabla.id, tabla])).values()
      ) as Tabla[];
      
      setTablas(tablasUnicas);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, [busqueda, selectedEsquema, selectedCategoria, selectedTipoTabla, selectedAreaNegocio, selectedDatosSensibles]);

  useEffect(() => {
    loadFiltros();
  }, [loadFiltros]);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      loadTablas();
    }, 300);

    return () => clearTimeout(debounceTimer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda, selectedEsquema, selectedCategoria, selectedTipoTabla, selectedAreaNegocio, selectedDatosSensibles]);

  // Crear o actualizar tabla
  const handleSaveTabla = async (tabla: Tabla) => {
    try {
      const isEditing = !!editingTabla?.id;
      const url = isEditing ? `/api/tablas/${editingTabla.id}` : '/api/tablas';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tabla)
      });

      if (!response.ok) {
        throw new Error('Error al guardar la tabla');
      }

      const savedTabla = await response.json();

      // Si hay columnas importadas, crearlas automáticamente
      const importedColumns = (window as any).__importedColumns;
      if (!isEditing && importedColumns && Array.isArray(importedColumns) && savedTabla.id) {
        try {
          // Crear todas las columnas importadas
          await Promise.all(
            importedColumns.map((col: any) =>
              fetch(`/api/tablas/${savedTabla.id}/columnas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  ...col,
                  tablaId: savedTabla.id
                })
              })
            )
          );
          // Limpiar las columnas importadas
          delete (window as any).__importedColumns;
          
          // Redirigir a la página de detalle de la tabla
          window.location.href = `/tabla/${savedTabla.id}`;
          return;
        } catch (err) {
          console.error('Error al importar columnas:', err);
          // Continuar de todas formas
        }
      }

      setShowTableForm(false);
      setEditingTabla(undefined);
      loadTablas();
      loadFiltros();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al guardar');
    }
  };

  // Eliminar tabla
  const handleDeleteTabla = async () => {
    if (!tablaToDelete?.id) return;

    try {
      const response = await fetch(`/api/tablas/${tablaToDelete.id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Error al eliminar la tabla');
      }

      setShowDeleteConfirm(false);
      setTablaToDelete(undefined);
      loadTablas();
      loadFiltros();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  const handleTableClick = (tabla: Tabla) => {
    window.location.href = `/tabla/${tabla.id}`;
  };

  const handleClearFilters = () => {
    setSelectedEsquema('');
    setSelectedCategoria('');
    setSelectedTipoTabla('');
    setSelectedAreaNegocio('');
    setSelectedDatosSensibles('');
  };

  const handleOrdenar = (columna: OrdenColumna) => {
    if (ordenColumna === columna) {
      setDireccionOrden(direccionOrden === 'asc' ? 'desc' : 'asc');
    } else {
      setOrdenColumna(columna);
      setDireccionOrden('asc');
    }
  };

  const tablasOrdenadas = [...tablas].sort((a, b) => {
    let valorA = '';
    let valorB = '';

    switch (ordenColumna) {
      case 'nombre':
        valorA = a.nombre.toLowerCase();
        valorB = b.nombre.toLowerCase();
        break;
      case 'esquema':
        valorA = a.esquema.toLowerCase();
        valorB = b.esquema.toLowerCase();
        break;
      case 'categoria':
        valorA = (a.categoria || '').toLowerCase();
        valorB = (b.categoria || '').toLowerCase();
        break;
      case 'tipoTabla':
        valorA = (a.tipoTabla || '').toLowerCase();
        valorB = (b.tipoTabla || '').toLowerCase();
        break;
      case 'areaNegocio':
        valorA = (a.areaNegocio || '').toLowerCase();
        valorB = (b.areaNegocio || '').toLowerCase();
        break;
      case 'datosSensibles':
        valorA = a.datosSensibles ? '1' : '0';
        valorB = b.datosSensibles ? '1' : '0';
        break;
    }

    if (valorA < valorB) return direccionOrden === 'asc' ? -1 : 1;
    if (valorA > valorB) return direccionOrden === 'asc' ? 1 : -1;
    return 0;
  });

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Database className="h-8 w-8 text-primary-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Catálogo de Datos</h1>
                <p className="text-sm text-gray-500">Data Warehouse - SQL Server</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Botón de gestión de usuarios (solo para admin) */}
              {user && user.role === 'Administrador' && (
                <button
                  onClick={() => window.location.href = '/usuarios'}
                  className="px-3 py-2 text-purple-700 hover:bg-purple-50 border border-purple-300 rounded-lg transition-colors flex items-center gap-2"
                  title="Gestión de usuarios"
                >
                  <Users className="h-4 w-4" />
                  <span className="text-sm hidden sm:inline">Usuarios</span>
                </button>
              )}
              {/* Botón de logout */}
              {user && (
                <button
                  onClick={logout}
                  className="px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-2"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="text-sm hidden sm:inline">Cerrar sesión</span>
                </button>
              )}
              {/* Botones de cambio de vista */}
              <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                <button
                  onClick={() => setVistaActual('cards')}
                  className={`px-3 py-2 flex items-center gap-2 transition-colors ${
                    vistaActual === 'cards' 
                      ? 'bg-primary-600 text-white' 
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                  title="Vista de tarjetas"
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span className="text-sm">Tarjetas</span>
                </button>
                <button
                  onClick={() => setVistaActual('lista')}
                  className={`px-3 py-2 flex items-center gap-2 transition-colors border-l border-gray-300 ${
                    vistaActual === 'lista' 
                      ? 'bg-primary-600 text-white' 
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                  title="Vista de lista"
                >
                  <List className="h-4 w-4" />
                  <span className="text-sm">Lista</span>
                </button>
              </div>
              <button
                onClick={() => window.location.href = '/consultas-sql'}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg 
                           transition-colors flex items-center gap-2"
                title="Ir a ejecutor de consultas SQL"
              >
                <Terminal className="h-4 w-4" />
                Consultas SQL
              </button>
              <button
                onClick={() => {
                  setEditingTabla(undefined);
                  setShowTableForm(true);
                }}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg 
                           transition-colors flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Nueva Tabla
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Search Bar */}
        <div className="mb-6">
          <SearchBar
            value={busqueda}
            onChange={setBusqueda}
            placeholder="Buscar tablas por nombre, descripción..."
          />
        </div>

        <div className="flex gap-6">
          {/* Filter Panel */}
          <aside className="w-64 flex-shrink-0">
            <FilterPanel
              esquemas={filtros.esquemas}
              categorias={filtros.categorias}
              tiposTabla={filtros.tiposTabla}
              areasNegocio={filtros.areasNegocio}
              selectedEsquema={selectedEsquema}
              selectedCategoria={selectedCategoria}
              selectedTipoTabla={selectedTipoTabla}
              selectedAreaNegocio={selectedAreaNegocio}
              selectedDatosSensibles={selectedDatosSensibles}
              onEsquemaChange={setSelectedEsquema}
              onCategoriaChange={setSelectedCategoria}
              onTipoTablaChange={setSelectedTipoTabla}
              onAreaNegocioChange={setSelectedAreaNegocio}
              onDatosSensiblesChange={setSelectedDatosSensibles}
              onClearFilters={handleClearFilters}
            />
          </aside>

          {/* Main Content */}
          <div className="flex-1">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 text-primary-600 animate-spin" />
              </div>
            ) : error ? (
              <div className="bg-red-50 text-red-600 p-4 rounded-lg">
                <p className="font-medium">Error al cargar los datos</p>
                <p className="text-sm">{error}</p>
                <p className="text-sm mt-2">
                  Asegúrate de que la base de datos esté configurada correctamente.
                </p>
              </div>
            ) : tablas.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Database className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium mb-2">No hay tablas en el catálogo</h3>
                <p className="mb-4">
                  {busqueda || selectedEsquema || selectedCategoria
                    ? 'No se encontraron tablas con los filtros aplicados.'
                    : 'Comienza añadiendo tu primera tabla al catálogo.'}
                </p>
                {!busqueda && !selectedEsquema && !selectedCategoria && (
                  <button
                    onClick={() => setShowTableForm(true)}
                    className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg 
                               transition-colors inline-flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Añadir Primera Tabla
                  </button>
                )}
              </div>
            ) : vistaActual === 'cards' ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
                {tablasOrdenadas.map((tabla) => (
                  <TableCard
                    key={tabla.id}
                    tabla={tabla}
                    onClick={() => handleTableClick(tabla)}
                    onEdit={() => {
                      setEditingTabla(tabla);
                      setShowTableForm(true);
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th 
                        onClick={() => handleOrdenar('esquema')}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          Esquema
                          {ordenColumna === 'esquema' && (
                            <span>{direccionOrden === 'asc' ? '↑' : '↓'}</span>
                          )}
                        </div>
                      </th>
                      <th 
                        onClick={() => handleOrdenar('nombre')}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          Nombre
                          {ordenColumna === 'nombre' && (
                            <span>{direccionOrden === 'asc' ? '↑' : '↓'}</span>
                          )}
                        </div>
                      </th>
                      <th 
                        onClick={() => handleOrdenar('categoria')}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          Categoría
                          {ordenColumna === 'categoria' && (
                            <span>{direccionOrden === 'asc' ? '↑' : '↓'}</span>
                          )}
                        </div>
                      </th>
                      <th 
                        onClick={() => handleOrdenar('tipoTabla')}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          Tipo
                          {ordenColumna === 'tipoTabla' && (
                            <span>{direccionOrden === 'asc' ? '↑' : '↓'}</span>
                          )}
                        </div>
                      </th>
                      <th 
                        onClick={() => handleOrdenar('areaNegocio')}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          Área
                          {ordenColumna === 'areaNegocio' && (
                            <span>{direccionOrden === 'asc' ? '↑' : '↓'}</span>
                          )}
                        </div>
                      </th>
                      <th 
                        onClick={() => handleOrdenar('datosSensibles')}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          Datos Sensibles
                          {ordenColumna === 'datosSensibles' && (
                            <span>{direccionOrden === 'asc' ? '↑' : '↓'}</span>
                          )}
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {tablasOrdenadas.map((tabla) => (
                      <tr 
                        key={tabla.id}
                        onClick={() => handleTableClick(tabla)}
                        className="hover:bg-gray-50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          {tabla.esquema}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                          {tabla.nombre}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          {tabla.categoria || '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          {tabla.tipoTabla || '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          {tabla.areaNegocio || '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          {tabla.datosSensibles ? (
                            <span className="px-2 py-1 text-xs rounded-full font-medium bg-red-100 text-red-800">
                              Sí
                            </span>
                          ) : (
                            <span className="px-2 py-1 text-xs rounded-full font-medium bg-green-100 text-green-800">
                              No
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Results count */}
            {!loading && !error && tablas.length > 0 && (
              <p className="mt-4 text-sm text-gray-500 text-center">
                Mostrando {tablas.length} tabla{tablas.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {showTableForm && (
        <TableForm
          tabla={editingTabla}
          onSave={handleSaveTabla}
          onClose={() => {
            setShowTableForm(false);
            setEditingTabla(undefined);
          }}
        />
      )}

      {showDeleteConfirm && tablaToDelete && (
        <ConfirmDialog
          title="Eliminar Tabla"
          message={`¿Estás seguro de que deseas eliminar la tabla "${tablaToDelete.esquema}.${tablaToDelete.nombre}"? Esta acción también eliminará todas las columnas asociadas.`}
          confirmLabel="Eliminar"
          onConfirm={handleDeleteTabla}
          onCancel={() => {
            setShowDeleteConfirm(false);
            setTablaToDelete(undefined);
          }}
        />
      )}

      {/* Asistente IA */}
      <AsistenteIA />
    </main>
  );
}
