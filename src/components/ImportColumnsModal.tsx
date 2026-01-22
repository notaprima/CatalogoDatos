'use client';

import { useState } from 'react';
import { X, Upload, FileCode, Loader2 } from 'lucide-react';
import { Columna } from '@/types';

interface ImportColumnsModalProps {
  tablaId: number;
  onImport: (columnas: Columna[]) => void;
  onClose: () => void;
}

interface ParsedColumn {
  nombre: string;
  tipoDato: string;
  esNullable: boolean;
  esPrimaryKey: boolean;
}

export default function ImportColumnsModal({ tablaId, onImport, onClose }: ImportColumnsModalProps) {
  const [ddl, setDdl] = useState('');
  const [parsedColumns, setParsedColumns] = useState<ParsedColumn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const parseCreateTable = (sql: string): ParsedColumn[] => {
    const columns: ParsedColumn[] = [];
    
    // Limpiar el SQL
    let cleanSql = sql
      .replace(/--.*$/gm, '') // Eliminar comentarios de línea
      .replace(/\/\*[\s\S]*?\*\//g, '') // Eliminar comentarios de bloque
      .replace(/\r\n/g, '\n')
      .replace(/\t/g, ' ')
      .replace(/GO\s*$/gim, ''); // Eliminar GO al final

    // Buscar el contenido entre paréntesis del CREATE TABLE
    // Manejar formato: CREATE TABLE [schema].[table] ( ... )
    const match = cleanSql.match(/CREATE\s+TABLE\s+(?:\[?\w+\]?\.)?\[?\w+\]?\s*\(([\s\S]+)\)/i);
    if (!match) {
      throw new Error('No se encontró una definición CREATE TABLE válida');
    }

    const tableContent = match[1];
    
    // Encontrar las primary keys definidas como constraint
    const pkConstraintMatch = tableContent.match(/PRIMARY\s+KEY\s*(?:CLUSTERED|NONCLUSTERED)?\s*\(([^)]+)\)/i);
    const pkColumns: string[] = [];
    if (pkConstraintMatch) {
      pkConstraintMatch[1].split(',').forEach(col => {
        // Extraer nombre de columna limpiando corchetes y ASC/DESC
        const colName = col.trim()
          .replace(/[\[\]"'`]/g, '')
          .replace(/\s+(ASC|DESC)$/i, '')
          .split(/\s+/)[0];
        if (colName) pkColumns.push(colName.toUpperCase());
      });
    }

    // Separar las definiciones (considerando paréntesis anidados para WITH, etc.)
    const definitions: string[] = [];
    let current = '';
    let depth = 0;
    
    for (const char of tableContent) {
      if (char === '(') depth++;
      else if (char === ')') depth--;
      else if (char === ',' && depth === 0) {
        if (current.trim()) definitions.push(current.trim());
        current = '';
        continue;
      }
      current += char;
    }
    if (current.trim()) definitions.push(current.trim());

    // Procesar cada definición
    for (const def of definitions) {
      const trimmedDef = def.trim();
      
      // Saltar constraints y definiciones especiales
      if (/^(CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|INDEX|ON\s+\[)/i.test(trimmedDef)) {
        continue;
      }

      // Parsear columna: [nombre] [tipo](params) NULL/NOT NULL...
      // Formato SQL Server: [ID_MUNICIPIO] [varchar](6) NOT NULL
      const colMatch = trimmedDef.match(/^\[?(\w+)\]?\s+\[?(\w+)\]?(\([^)]+\))?\s*(.*)/i);
      if (!colMatch) continue;

      const nombre = colMatch[1];
      const tipoBase = colMatch[2];
      const tipoParams = colMatch[3] || '';
      const resto = colMatch[4] || '';

      // Construir tipo de dato completo
      const tipoDato = (tipoBase + tipoParams).toUpperCase();

      // Determinar si es nullable
      const esNullable = !/\bNOT\s+NULL\b/i.test(resto);

      // Determinar si es primary key (inline o en constraint)
      const esPrimaryKey = /\bPRIMARY\s+KEY\b/i.test(resto) || 
                          pkColumns.includes(nombre.toUpperCase());

      columns.push({
        nombre,
        tipoDato,
        esNullable,
        esPrimaryKey
      });
    }

    return columns;
  };

  const handleParse = () => {
    setError(null);
    try {
      const columns = parseCreateTable(ddl);
      if (columns.length === 0) {
        throw new Error('No se encontraron columnas en el script');
      }
      setParsedColumns(columns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al parsear el script');
      setParsedColumns([]);
    }
  };

  const handleImport = async () => {
    setImporting(true);
    
    const columnasToImport: Columna[] = parsedColumns.map(col => ({
      tablaId,
      nombre: col.nombre,
      tipoDato: col.tipoDato,
      descripcion: '',
      procesado: '',
      origenInformacion: '',
      tablaOrigen: '',
      columnaOrigen: '',
      esNullable: col.esNullable,
      esPrimaryKey: col.esPrimaryKey,
      usoHabitual: false
    }));

    onImport(columnasToImport);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-100 rounded-lg">
              <FileCode className="h-5 w-5 text-primary-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">
              Importar Columnas desde CREATE TABLE
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Pega aquí el script CREATE TABLE
            </label>
            <textarea
              value={ddl}
              onChange={(e) => setDdl(e.target.value)}
              placeholder={`CREATE TABLE [dbo].[MiTabla] (
    [Id] INT NOT NULL PRIMARY KEY,
    [Nombre] NVARCHAR(100) NOT NULL,
    [Descripcion] NVARCHAR(MAX) NULL,
    [FechaCreacion] DATETIME DEFAULT GETDATE()
);`}
              rows={10}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg 
                        focus:ring-2 focus:ring-primary-500 focus:border-transparent
                        font-mono text-sm resize-none"
            />
          </div>

          <button
            onClick={handleParse}
            disabled={!ddl.trim()}
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300
                      text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <Upload className="h-4 w-4" />
            Analizar Script
          </button>

          {error && (
            <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-lg">
              {error}
            </div>
          )}

          {parsedColumns.length > 0 && (
            <div className="mt-6">
              <h3 className="text-lg font-medium text-gray-900 mb-3">
                Columnas detectadas ({parsedColumns.length})
              </h3>
              <div className="border rounded-lg overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Nombre
                      </th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Tipo de Dato
                      </th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Nullable
                      </th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Primary Key
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {parsedColumns.map((col, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="px-4 py-2 font-medium text-gray-900">
                          {col.nombre}
                        </td>
                        <td className="px-4 py-2 font-mono text-sm text-gray-600">
                          {col.tipoDato}
                        </td>
                        <td className="px-4 py-2">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            col.esNullable 
                              ? 'bg-gray-100 text-gray-600' 
                              : 'bg-red-100 text-red-600'
                          }`}>
                            {col.esNullable ? 'NULL' : 'NOT NULL'}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          {col.esPrimaryKey && (
                            <span className="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-700">
                              PK
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mt-3 text-sm text-gray-500">
                Los campos Descripción, Procesado, Origen de Información, Tabla Origen y Columna Origen 
                quedarán vacíos para que los completes manualmente.
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 p-4 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-300 
                      hover:bg-gray-50 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleImport}
            disabled={parsedColumns.length === 0 || importing}
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300
                      text-white rounded-lg transition-colors flex items-center gap-2"
          >
            {importing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importando...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Importar {parsedColumns.length} Columnas
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
