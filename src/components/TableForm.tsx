'use client';

import { useState, useEffect } from 'react';
import { X, Save, Plus, Download, Settings } from 'lucide-react';
import { Tabla, TIPOS_TABLA, AREAS_NEGOCIO, TipoTabla, AreaNegocio as AreaNegocioType } from '@/types';
import ImportFromSqlModal from './ImportFromSqlModal';

interface Categoria {
  id: number;
  nombre: string;
  descripcion?: string;
}

interface AreaNegocio {
  id: number;
  nombre: string;
  descripcion?: string;
}

interface TableFormProps {
  tabla?: Tabla;
  onSave: (tabla: Tabla) => void;
  onClose: () => void;
}

export default function TableForm({ tabla, onSave, onClose }: TableFormProps) {
  const [formData, setFormData] = useState<Tabla>({
    nombre: tabla?.nombre || '',
    esquema: tabla?.esquema || 'dbo',
    descripcion: tabla?.descripcion || '',
    explicacion: tabla?.explicacion || '',
    categoria: tabla?.categoria || '',
    tipoTabla: tabla?.tipoTabla || '',
    areaNegocio: tabla?.areaNegocio || '',
    datosEjemplo: tabla?.datosEjemplo || ''
  });

  const [showImportModal, setShowImportModal] = useState(false);
  const [showCategoriaModal, setShowCategoriaModal] = useState(false);
  const [showAreaNegocioModal, setShowAreaNegocioModal] = useState(false);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [areasNegocio, setAreasNegocio] = useState<AreaNegocio[]>([]);
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [descripcionCategoria, setDescripcionCategoria] = useState('');
  const [nuevaAreaNegocio, setNuevaAreaNegocio] = useState('');
  const [descripcionAreaNegocio, setDescripcionAreaNegocio] = useState('');
  const [loadingCategorias, setLoadingCategorias] = useState(true);
  const [loadingAreasNegocio, setLoadingAreasNegocio] = useState(true);

  useEffect(() => {
    cargarCategorias();
    cargarAreasNegocio();
  }, []);

  const cargarCategorias = async () => {
    try {
      const response = await fetch('/api/categorias');
      if (response.ok) {
        const data = await response.json();
        setCategorias(data.map((c: any) => ({
          id: c.Id,
          nombre: c.Nombre,
          descripcion: c.Descripcion
        })));
      }
    } catch (error) {
      console.error('Error al cargar categorías:', error);
    } finally {
      setLoadingCategorias(false);
    }
  };

  const cargarAreasNegocio = async () => {
    try {
      const response = await fetch('/api/areas-negocio');
      if (response.ok) {
        const data = await response.json();
        setAreasNegocio(data.map((a: any) => ({
          id: a.id,
          nombre: a.nombre,
          descripcion: a.descripcion
        })));
      }
    } catch (error) {
      console.error('Error al cargar áreas de negocio:', error);
    } finally {
      setLoadingAreasNegocio(false);
    }
  };

  const agregarCategoria = async () => {
    if (!nuevaCategoria.trim()) return;

    try {
      const response = await fetch('/api/categorias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nuevaCategoria,
          descripcion: descripcionCategoria
        })
      });

      if (response.ok) {
        await cargarCategorias();
        setNuevaCategoria('');
        setDescripcionCategoria('');
        alert('Categoría agregada correctamente');
      } else {
        const error = await response.json();
        alert(error.error || 'Error al agregar categoría');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error al agregar categoría');
    }
  };

  const eliminarCategoria = async (id: number, nombre: string) => {
    if (!confirm(`¿Eliminar la categoría "${nombre}"?`)) return;

    try {
      const response = await fetch(`/api/categorias?id=${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await cargarCategorias();
        if (formData.categoria === nombre) {
          setFormData({ ...formData, categoria: '' });
        }
        alert('Categoría eliminada correctamente');
      } else {
        const error = await response.json();
        if (error.enUso) {
          alert(`No se puede eliminar: está en uso por ${error.cantidad} tabla(s)`);
        } else {
          alert(error.error || 'Error al eliminar categoría');
        }
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error al eliminar categoría');
    }
  };

  const agregarAreaNegocio = async () => {
    if (!nuevaAreaNegocio.trim()) return;

    try {
      const response = await fetch('/api/areas-negocio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nuevaAreaNegocio,
          descripcion: descripcionAreaNegocio
        })
      });

      if (response.ok) {
        await cargarAreasNegocio();
        setNuevaAreaNegocio('');
        setDescripcionAreaNegocio('');
        alert('Área de negocio agregada correctamente');
      } else {
        const error = await response.json();
        alert(error.error || 'Error al agregar área de negocio');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error al agregar área de negocio');
    }
  };

  const eliminarAreaNegocio = async (id: number, nombre: string) => {
    if (!confirm(`¿Eliminar el área de negocio "${nombre}"?`)) return;

    try {
      const response = await fetch(`/api/areas-negocio?id=${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await cargarAreasNegocio();
        if (formData.areaNegocio === nombre) {
          setFormData({ ...formData, areaNegocio: '' });
        }
        alert('Área de negocio eliminada correctamente');
      } else {
        const error = await response.json();
        if (error.enUso) {
          alert(`No se puede eliminar: está en uso por ${error.cantidad} tabla(s)`);
        } else {
          alert(error.error || 'Error al eliminar área de negocio');
        }
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error al eliminar área de negocio');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleImport = (data: {
    esquema: string;
    tabla: string;
    descripcion: string;
    explicacion?: string;
    tipoTabla?: string;
    areaNegocio?: string;
    categoria?: string;
    columnas: any[];
    datosEjemplo: string;
  }) => {
    setFormData({
      ...formData,
      nombre: data.tabla,
      esquema: data.esquema,
      descripcion: data.descripcion || formData.descripcion,
      explicacion: data.explicacion || formData.explicacion,
      tipoTabla: (data.tipoTabla as TipoTabla) || formData.tipoTabla,
      areaNegocio: (data.areaNegocio as AreaNegocioType) || formData.areaNegocio,
      categoria: data.categoria || formData.categoria,
      datosEjemplo: data.datosEjemplo || formData.datosEjemplo
    });
    // Guardamos las columnas para usarlas después
    (window as any).__importedColumns = data.columnas;
  };

  const isEditing = !!tabla?.id;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Editar Tabla' : 'Nueva Tabla'}
          </h2>
          <div className="flex items-center gap-2">
            {!isEditing && (
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Importar desde SQL
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Esquema *
              </label>
              <input
                type="text"
                value={formData.esquema}
                onChange={(e) => setFormData({ ...formData, esquema: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nombre de la Tabla *
              </label>
              <input
                type="text"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de Tabla
              </label>
              <select
                value={formData.tipoTabla || ''}
                onChange={(e) => setFormData({ ...formData, tipoTabla: e.target.value as Tabla['tipoTabla'] })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="">Seleccionar tipo...</option>
                {TIPOS_TABLA.map((tipo) => (
                  <option key={tipo} value={tipo}>{tipo}</option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">
                  Área de Negocio
                </label>
                <button
                  type="button"
                  onClick={() => setShowAreaNegocioModal(true)}
                  className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <Settings className="h-3 w-3" />
                  Gestionar
                </button>
              </div>
              <select
                value={formData.areaNegocio || ''}
                onChange={(e) => setFormData({ ...formData, areaNegocio: e.target.value as Tabla['areaNegocio'] })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
                disabled={loadingAreasNegocio}
              >
                <option value="">Seleccionar área...</option>
                {areasNegocio.map((area) => (
                  <option key={area.id} value={area.nombre}>{area.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">
                Categoría
              </label>
              <button
                type="button"
                onClick={() => setShowCategoriaModal(true)}
                className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <Settings className="h-3 w-3" />
                Gestionar
              </button>
            </div>
            <select
              value={formData.categoria || ''}
              onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              disabled={loadingCategorias}
            >
              <option value="">Seleccionar categoría...</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.nombre}>{cat.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descripción
            </label>
            <textarea
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              placeholder="Breve descripción de la tabla..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Explicación Detallada
            </label>
            <textarea
              value={formData.explicacion}
              onChange={(e) => setFormData({ ...formData, explicacion: e.target.value })}
              placeholder="Explicación detallada del contenido y propósito de la tabla..."
              rows={5}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Datos de Ejemplo (primeras filas)
            </label>
            <p className="text-xs text-gray-500 mb-2">
              Pega aquí las primeras filas de la tabla copiadas desde SSMS o cualquier herramienta (formato tabulado)
            </p>
            <textarea
              value={formData.datosEjemplo || ''}
              onChange={(e) => setFormData({ ...formData, datosEjemplo: e.target.value })}
              placeholder="ID_MUNICIPIO	ID_PROVINCIA	NOMBRE_MUNICIPIO	FECHA_MODIFICACION
01001	01	Alegría-Dulantzi	2023-01-15
01002	01	Amurrio	2023-01-15
..."
              rows={6}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none font-mono text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >

      {/* Modal de importación */}
      {showImportModal && (
        <ImportFromSqlModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImport={handleImport}
        />
      )}
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              {isEditing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {isEditing ? 'Guardar Cambios' : 'Crear Tabla'}
            </button>
          </div>
        </form>
      </div>

      {/* Modal de importación */}
      {showImportModal && (
        <ImportFromSqlModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImport={handleImport}
        />
      )}

      {/* Modal de gestión de categorías */}
      {showCategoriaModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white">
              <h3 className="text-lg font-semibold text-gray-900">Gestionar Categorías</h3>
              <button
                onClick={() => setShowCategoriaModal(false)}
                className="p-1 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Agregar nueva categoría */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 mb-3">Agregar Nueva Categoría</h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nombre *
                    </label>
                    <input
                      type="text"
                      value={nuevaCategoria}
                      onChange={(e) => setNuevaCategoria(e.target.value)}
                      placeholder="Ej: Operaciones"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      onKeyDown={(e) => e.key === 'Enter' && agregarCategoria()}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Descripción (opcional)
                    </label>
                    <input
                      type="text"
                      value={descripcionCategoria}
                      onChange={(e) => setDescripcionCategoria(e.target.value)}
                      placeholder="Breve descripción de la categoría"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      onKeyDown={(e) => e.key === 'Enter' && agregarCategoria()}
                    />
                  </div>
                  <button
                    onClick={agregarCategoria}
                    disabled={!nuevaCategoria.trim()}
                    className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar Categoría
                  </button>
                </div>
              </div>

              {/* Lista de categorías existentes */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Categorías Existentes</h4>
                {loadingCategorias ? (
                  <div className="text-center py-8 text-gray-500">Cargando...</div>
                ) : categorias.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No hay categorías definidas</div>
                ) : (
                  <div className="space-y-2">
                    {categorias.map((cat) => (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">{cat.nombre}</div>
                          {cat.descripcion && (
                            <div className="text-sm text-gray-600">{cat.descripcion}</div>
                          )}
                        </div>
                        <button
                          onClick={() => eliminarCategoria(cat.id, cat.nombre)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Eliminar categoría"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end p-4 border-t bg-gray-50">
              <button
                onClick={() => setShowCategoriaModal(false)}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de gestión de áreas de negocio */}
      {showAreaNegocioModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white">
              <h3 className="text-lg font-semibold text-gray-900">Gestionar Áreas de Negocio</h3>
              <button
                onClick={() => setShowAreaNegocioModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Formulario para agregar nueva área */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 mb-3">Agregar Nueva Área de Negocio</h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nombre *
                    </label>
                    <input
                      type="text"
                      value={nuevaAreaNegocio}
                      onChange={(e) => setNuevaAreaNegocio(e.target.value)}
                      placeholder="Ej: Distribuidora, Biometano, Green..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      onKeyDown={(e) => e.key === 'Enter' && agregarAreaNegocio()}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Descripción (opcional)
                    </label>
                    <input
                      type="text"
                      value={descripcionAreaNegocio}
                      onChange={(e) => setDescripcionAreaNegocio(e.target.value)}
                      placeholder="Breve descripción del área de negocio"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      onKeyDown={(e) => e.key === 'Enter' && agregarAreaNegocio()}
                    />
                  </div>
                  <button
                    onClick={agregarAreaNegocio}
                    disabled={!nuevaAreaNegocio.trim()}
                    className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar Área de Negocio
                  </button>
                </div>
              </div>

              {/* Lista de áreas de negocio existentes */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Áreas de Negocio Existentes</h4>
                {loadingAreasNegocio ? (
                  <div className="text-center py-8 text-gray-500">Cargando...</div>
                ) : areasNegocio.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No hay áreas de negocio definidas</div>
                ) : (
                  <div className="space-y-2">
                    {areasNegocio.map((area) => (
                      <div
                        key={area.id}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">{area.nombre}</div>
                          {area.descripcion && (
                            <div className="text-sm text-gray-600">{area.descripcion}</div>
                          )}
                        </div>
                        <button
                          onClick={() => eliminarAreaNegocio(area.id, area.nombre)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Eliminar área de negocio"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end p-4 border-t bg-gray-50">
              <button
                onClick={() => setShowAreaNegocioModal(false)}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
