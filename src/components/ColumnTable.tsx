'use client';

import { useState, useMemo } from 'react';
import { Edit2, Trash2, Key, Database, Star, ArrowUp, ArrowDown, ArrowUpDown, Link2, GitBranch } from 'lucide-react';
import { Columna } from '@/types';
import RelacionesColumnaModal from './RelacionesColumnaModal';

type SortField = 'nombre' | 'tipoDato' | 'usoHabitual' | 'descripcion' | 'procesado' | 'origenInformacion';
type SortDirection = 'asc' | 'desc';

interface ColumnTableProps {
  columnas: Columna[];
  tablaNombre: string;
  tablaEsquema: string;
  onEdit: (columna: Columna) => void;
  onDelete: (columna: Columna) => void;
  onVerLinaje?: (columna: Columna) => void;
}

export default function ColumnTable({ columnas, tablaNombre, tablaEsquema, onEdit, onDelete, onVerLinaje }: ColumnTableProps) {
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [selectedColumnaRelaciones, setSelectedColumnaRelaciones] = useState<Columna | null>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedColumnas = useMemo(() => {
    if (!sortField) return columnas;

    return [...columnas].sort((a, b) => {
      let aValue: string | boolean | undefined;
      let bValue: string | boolean | undefined;

      switch (sortField) {
        case 'nombre':
          aValue = a.nombre?.toLowerCase() || '';
          bValue = b.nombre?.toLowerCase() || '';
          break;
        case 'tipoDato':
          aValue = a.tipoDato?.toLowerCase() || '';
          bValue = b.tipoDato?.toLowerCase() || '';
          break;
        case 'usoHabitual':
          aValue = a.usoHabitual;
          bValue = b.usoHabitual;
          break;
        case 'descripcion':
          aValue = a.descripcion?.toLowerCase() || '';
          bValue = b.descripcion?.toLowerCase() || '';
          break;
        case 'procesado':
          aValue = a.procesado?.toLowerCase() || '';
          bValue = b.procesado?.toLowerCase() || '';
          break;
        case 'origenInformacion':
          aValue = a.origenInformacion?.toLowerCase() || '';
          bValue = b.origenInformacion?.toLowerCase() || '';
          break;
        default:
          return 0;
      }

      if (typeof aValue === 'boolean' && typeof bValue === 'boolean') {
        const result = aValue === bValue ? 0 : aValue ? -1 : 1;
        return sortDirection === 'asc' ? result : -result;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [columnas, sortField, sortDirection]);

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 text-gray-400" />;
    }
    return sortDirection === 'asc' 
      ? <ArrowUp className="h-3 w-3 text-primary-600" />
      : <ArrowDown className="h-3 w-3 text-primary-600" />;
  };

  const SortableHeader = ({ field, children, className = '' }: { field: SortField; children: React.ReactNode; className?: string }) => (
    <th 
      className={`px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none transition-colors ${className}`}
      onClick={() => handleSort(field)}
    >
      <div className={`flex items-center gap-1 ${className.includes('text-center') ? 'justify-center' : ''}`}>
        {children}
        <SortIcon field={field} />
      </div>
    </th>
  );

  if (columnas.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Database className="h-12 w-12 mx-auto mb-3 text-gray-300" />
        <p>No hay columnas definidas para esta tabla.</p>
        <p className="text-sm">Haz clic en "Añadir Columna" para empezar.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <SortableHeader field="nombre" className="text-left">
              Columna
            </SortableHeader>
            <SortableHeader field="tipoDato" className="text-left">
              Tipo
            </SortableHeader>
            <SortableHeader field="usoHabitual" className="text-center">
              Uso
            </SortableHeader>
            <SortableHeader field="descripcion" className="text-left">
              Descripción
            </SortableHeader>
            <SortableHeader field="procesado" className="text-left">
              Procesado
            </SortableHeader>
            <SortableHeader field="origenInformacion" className="text-left">
              Origen
            </SortableHeader>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {sortedColumnas.map((columna) => (
            <tr key={columna.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 whitespace-nowrap">
                <div className="flex items-center gap-2">
                  {columna.esPrimaryKey && (
                    <span title="Primary Key">
                      <Key className="h-4 w-4 text-yellow-500" />
                    </span>
                  )}
                  <span className="font-medium text-gray-900">{columna.nombre}</span>
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <span className="text-sm text-gray-600 font-mono">
                  {columna.tipoDato}
                </span>
                {!columna.esNullable && (
                  <span className="ml-2 text-xs text-red-500">NOT NULL</span>
                )}
              </td>
              <td className="px-4 py-3 text-center">
                {columna.usoHabitual ? (
                  <span title="Uso habitual">
                    <Star className="h-5 w-5 text-green-500 fill-green-500 inline-block" />
                  </span>
                ) : (
                  <span title="No es de uso habitual">
                    <Star className="h-5 w-5 text-gray-300 inline-block" />
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <p className="text-sm text-gray-600 max-w-xs truncate" title={columna.descripcion}>
                  {columna.descripcion || '-'}
                </p>
              </td>
              <td className="px-4 py-3">
                <p className="text-sm text-gray-600 max-w-xs truncate" title={columna.procesado}>
                  {columna.procesado || '-'}
                </p>
              </td>
              <td className="px-4 py-3">
                <div className="text-sm text-gray-600">
                  {columna.origenInformacion && (
                    <p className="truncate max-w-xs" title={columna.origenInformacion}>
                      {columna.origenInformacion}
                    </p>
                  )}
                  {columna.tablaOrigen && columna.columnaOrigen && (
                    <p className="text-xs text-gray-400 font-mono">
                      {columna.tablaOrigen}.{columna.columnaOrigen}
                    </p>
                  )}
                  {!columna.origenInformacion && !columna.tablaOrigen && '-'}
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <div className="flex items-center gap-2">
                  {onVerLinaje && (
                    <button
                      onClick={() => onVerLinaje(columna)}
                      className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                      title="Ver linaje de datos"
                    >
                      <GitBranch className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedColumnaRelaciones(columna)}
                    className="p-1 text-gray-400 hover:text-purple-600 transition-colors"
                    title="Ver relaciones"
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onEdit(columna)}
                    className="p-1 text-gray-400 hover:text-primary-600 transition-colors"
                    title="Editar"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onDelete(columna)}
                    className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {selectedColumnaRelaciones && (
        <RelacionesColumnaModal
          columna={selectedColumnaRelaciones}
          tablaNombre={tablaNombre}
          onClose={() => setSelectedColumnaRelaciones(null)}
        />
      )}
    </div>
  );
}
