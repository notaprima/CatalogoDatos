'use client';

import { Table, ChevronRight, Calendar, Tag, Edit2 } from 'lucide-react';
import { Tabla } from '@/types';

// Colores para los tipos de tabla
const tipoTablaColors: Record<string, string> = {
  'DataMart': 'bg-blue-100 text-blue-800',
  'Dimensión': 'bg-purple-100 text-purple-800',
  'Maestra': 'bg-green-100 text-green-800',
  'Staging': 'bg-orange-100 text-orange-800',
  'Todos': 'bg-gray-100 text-gray-800',
};

// Colores para las áreas de negocio
const areaNegocioColors: Record<string, string> = {
  'Biometano': 'bg-emerald-100 text-emerald-800',
  'Distribuidora': 'bg-sky-100 text-sky-800',
  'Green': 'bg-lime-100 text-lime-800',
  'Grupo': 'bg-amber-100 text-amber-800',
  'Todos': 'bg-gray-100 text-gray-800',
};

interface TableCardProps {
  tabla: Tabla;
  onClick: () => void;
  onEdit: () => void;
}

export default function TableCard({ tabla, onClick, onEdit }: TableCardProps) {
  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit();
  };

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg shadow-md p-4 cursor-pointer 
                 hover:shadow-lg hover:border-primary-300 border-2 border-transparent
                 transition-all duration-200"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 rounded-lg">
            <Table className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">
              {tabla.esquema}.{tabla.nombre}
            </h3>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {tabla.tipoTabla && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tipoTablaColors[tabla.tipoTabla] || 'bg-gray-100 text-gray-800'}`}>
                  {tabla.tipoTabla}
                </span>
              )}
              {tabla.areaNegocio && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${areaNegocioColors[tabla.areaNegocio] || 'bg-gray-100 text-gray-800'}`}>
                  {tabla.areaNegocio}
                </span>
              )}
              {tabla.categoria && (
                <div className="flex items-center gap-1">
                  <Tag className="h-3 w-3 text-gray-400" />
                  <span className="text-xs text-gray-500">{tabla.categoria}</span>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleEditClick}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            title="Editar tabla"
          >
            <Edit2 className="h-4 w-4 text-gray-500 hover:text-primary-600" />
          </button>
          <ChevronRight className="h-5 w-5 text-gray-400" />
        </div>
      </div>
      
      {tabla.descripcion && (
        <p className="mt-3 text-sm text-gray-600 line-clamp-2">
          {tabla.descripcion}
        </p>
      )}

      {tabla.fechaActualizacion && (
        <div className="mt-3 flex items-center gap-1 text-xs text-gray-400">
          <Calendar className="h-3 w-3" />
          <span>
            Actualizado: {new Date(tabla.fechaActualizacion).toLocaleDateString('es-ES')}
          </span>
        </div>
      )}
    </div>
  );
}
