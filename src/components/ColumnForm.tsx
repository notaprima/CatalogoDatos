'use client';

import { useState } from 'react';
import { X, Save, Plus } from 'lucide-react';
import { Columna } from '@/types';

interface ColumnFormProps {
  columna?: Columna;
  tablaId: number;
  onSave: (columna: Columna) => void;
  onClose: () => void;
}

export default function ColumnForm({ columna, tablaId, onSave, onClose }: ColumnFormProps) {
  const [formData, setFormData] = useState<Columna>({
    tablaId: tablaId,
    nombre: columna?.nombre || '',
    tipoDato: columna?.tipoDato || '',
    descripcion: columna?.descripcion || '',
    procesado: columna?.procesado || '',
    origenInformacion: columna?.origenInformacion || '',
    tablaOrigen: columna?.tablaOrigen || '',
    columnaOrigen: columna?.columnaOrigen || '',
    esNullable: columna?.esNullable ?? true,
    esPrimaryKey: columna?.esPrimaryKey ?? false,
    usoHabitual: columna?.usoHabitual ?? false
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const isEditing = !!columna?.id;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Editar Columna' : 'Nueva Columna'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nombre de la Columna *
              </label>
              <input
                type="text"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de Dato
              </label>
              <input
                type="text"
                value={formData.tipoDato}
                onChange={(e) => setFormData({ ...formData, tipoDato: e.target.value })}
                placeholder="Ej: VARCHAR(100), INT, DECIMAL(18,2)..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="esNullable"
                checked={formData.esNullable}
                onChange={(e) => setFormData({ ...formData, esNullable: e.target.checked })}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 rounded"
              />
              <label htmlFor="esNullable" className="text-sm text-gray-700">
                Permite NULL
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="esPrimaryKey"
                checked={formData.esPrimaryKey}
                onChange={(e) => setFormData({ ...formData, esPrimaryKey: e.target.checked })}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 rounded"
              />
              <label htmlFor="esPrimaryKey" className="text-sm text-gray-700">
                Es Primary Key
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="usoHabitual"
                checked={formData.usoHabitual}
                onChange={(e) => setFormData({ ...formData, usoHabitual: e.target.checked })}
                className="h-4 w-4 text-green-600 focus:ring-green-500 rounded"
              />
              <label htmlFor="usoHabitual" className="text-sm text-gray-700">
                Uso Habitual
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descripción
            </label>
            <textarea
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              placeholder="Descripción del campo y su significado..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Procesado
            </label>
            <textarea
              value={formData.procesado}
              onChange={(e) => setFormData({ ...formData, procesado: e.target.value })}
              placeholder="Transformaciones o procesamiento aplicado al dato..."
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Origen de Información
            </label>
            <input
              type="text"
              value={formData.origenInformacion}
              onChange={(e) => setFormData({ ...formData, origenInformacion: e.target.value })}
              placeholder="Sistema o fuente de donde proviene el dato..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tabla Origen
              </label>
              <input
                type="text"
                value={formData.tablaOrigen || ''}
                onChange={(e) => setFormData({ ...formData, tablaOrigen: e.target.value })}
                placeholder="Tabla fuente del dato..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Columna Origen
              </label>
              <input
                type="text"
                value={formData.columnaOrigen || ''}
                onChange={(e) => setFormData({ ...formData, columnaOrigen: e.target.value })}
                placeholder="Columna fuente del dato..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              {isEditing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {isEditing ? 'Guardar Cambios' : 'Crear Columna'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
