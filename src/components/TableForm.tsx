'use client';

import { useState } from 'react';
import { X, Save, Plus, Download } from 'lucide-react';
import { Tabla, TIPOS_TABLA, AREAS_NEGOCIO } from '@/types';
import ImportFromSqlModal from './ImportFromSqlModal';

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleImport = (data: {
    esquema: string;
    tabla: string;
    descripcion: string;
    columnas: any[];
    datosEjemplo: string;
  }) => {
    setFormData({
      ...formData,
      nombre: data.tabla,
      esquema: data.esquema,
      descripcion: data.descripcion || formData.descripcion,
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
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Área de Negocio
              </label>
              <select
                value={formData.areaNegocio || ''}
                onChange={(e) => setFormData({ ...formData, areaNegocio: e.target.value as Tabla['areaNegocio'] })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="">Seleccionar área...</option>
                {AREAS_NEGOCIO.map((area) => (
                  <option key={area} value={area}>{area}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Categoría
            </label>
            <input
              type="text"
              value={formData.categoria || ''}
              onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
              placeholder="Ej: Ventas, Clientes, Productos..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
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
    </div>
  );
}
