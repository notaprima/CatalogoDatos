'use client';

import { Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { TIPOS_TABLA, TipoTabla, AreaNegocio } from '@/types';

// Colores para los tipos de tabla
const tipoTablaColors: Record<string, string> = {
  'DataMart': 'bg-blue-100 text-blue-800',
  'Dimensión': 'bg-purple-100 text-purple-800',
  'Hechos': 'bg-red-100 text-red-800',
  'Maestra': 'bg-green-100 text-green-800',
  'Staging': 'bg-orange-100 text-orange-800',
  'Todos': 'bg-gray-100 text-gray-800',
};

// Colores para las áreas de negocio
const areaNegocioColors: Record<string, string> = {
  'Biometano': 'bg-emerald-100 text-emerald-800',
  'Distribuidora': 'bg-cyan-100 text-cyan-800',
  'Green': 'bg-lime-100 text-lime-800',
  'Grupo': 'bg-indigo-100 text-indigo-800',
  'Todos': 'bg-gray-100 text-gray-800',
};

interface FilterPanelProps {
  esquemas: string[];
  categorias: string[];
  tiposTabla: string[];
  areasNegocio: string[];
  selectedEsquema: string;
  selectedCategoria: string;
  selectedTipoTabla: string;
  selectedAreaNegocio: string;
  selectedDatosSensibles: string;
  onEsquemaChange: (esquema: string) => void;
  onCategoriaChange: (categoria: string) => void;
  onTipoTablaChange: (tipoTabla: string) => void;
  onAreaNegocioChange: (areaNegocio: string) => void;
  onDatosSensiblesChange: (datosSensibles: string) => void;
  onClearFilters: () => void;
}

export default function FilterPanel({
  esquemas,
  categorias,
  tiposTabla,
  areasNegocio,
  selectedEsquema,
  selectedCategoria,
  selectedTipoTabla,
  selectedAreaNegocio,
  selectedDatosSensibles,
  onEsquemaChange,
  onCategoriaChange,
  onTipoTablaChange,
  onAreaNegocioChange,
  onDatosSensiblesChange,
  onClearFilters
}: FilterPanelProps) {
  const [esquemasOpen, setEsquemasOpen] = useState(true);
  const [categoriasOpen, setCategoriasOpen] = useState(true);
  const [tiposTablaOpen, setTiposTablaOpen] = useState(true);
  const [areasNegocioOpen, setAreasNegocioOpen] = useState(true);

  const hasActiveFilters = selectedEsquema || selectedCategoria || selectedTipoTabla || selectedAreaNegocio;

  return (
    <div className="bg-white rounded-lg shadow-md p-4 h-fit sticky top-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Filter className="h-5 w-5 text-primary-600" />
          <h2 className="font-semibold text-gray-900">Filtros</h2>
        </div>
        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="text-sm text-primary-600 hover:text-primary-800 transition-colors"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* Filtro por Esquema */}
      <div className="mb-4">
        <button
          onClick={() => setEsquemasOpen(!esquemasOpen)}
          className="flex items-center justify-between w-full py-2 text-left font-medium text-gray-700"
        >
          Esquema
          {esquemasOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {esquemasOpen && (
          <div className="space-y-1 mt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="esquema"
                checked={selectedEsquema === ''}
                onChange={() => onEsquemaChange('')}
                className="text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-gray-600">Todos</span>
            </label>
            {esquemas.map((esquema) => (
              <label key={esquema} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="esquema"
                  checked={selectedEsquema === esquema}
                  onChange={() => onEsquemaChange(esquema)}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-600">{esquema}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Filtro por Tipo de Tabla */}
      <div className="mb-4">
        <button
          onClick={() => setTiposTablaOpen(!tiposTablaOpen)}
          className="flex items-center justify-between w-full py-2 text-left font-medium text-gray-700"
        >
          Tipo de Tabla
          {tiposTablaOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {tiposTablaOpen && (
          <div className="space-y-1 mt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="tipoTabla"
                checked={selectedTipoTabla === ''}
                onChange={() => onTipoTablaChange('')}
                className="text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-gray-600">Todos</span>
            </label>
            {TIPOS_TABLA.map((tipo) => (
              <label key={tipo} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="tipoTabla"
                  checked={selectedTipoTabla === tipo}
                  onChange={() => onTipoTablaChange(tipo)}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tipoTablaColors[tipo]}`}>
                  {tipo}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Filtro por Área de Negocio */}
      <div className="mb-4">
        <button
          onClick={() => setAreasNegocioOpen(!areasNegocioOpen)}
          className="flex items-center justify-between w-full py-2 text-left font-medium text-gray-700"
        >
          Área de Negocio
          {areasNegocioOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {areasNegocioOpen && (
          <div className="space-y-1 mt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="areaNegocio"
                checked={selectedAreaNegocio === ''}
                onChange={() => onAreaNegocioChange('')}
                className="text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-gray-600">Todas</span>
            </label>
            {areasNegocio.map((area) => (
              <label key={area} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="areaNegocio"
                  checked={selectedAreaNegocio === area}
                  onChange={() => onAreaNegocioChange(area)}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${areaNegocioColors[area]}`}>
                  {area}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Filtro por Categoría */}
      <div>
        <button
          onClick={() => setCategoriasOpen(!categoriasOpen)}
          className="flex items-center justify-between w-full py-2 text-left font-medium text-gray-700"
        >
          Categoría
          {categoriasOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {categoriasOpen && (
          <div className="space-y-1 mt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="categoria"
                checked={selectedCategoria === ''}
                onChange={() => onCategoriaChange('')}
                className="text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-gray-600">Todas</span>
            </label>
            {categorias.map((categoria) => (
              <label key={categoria} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="categoria"
                  checked={selectedCategoria === categoria}
                  onChange={() => onCategoriaChange(categoria)}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-600">{categoria}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
