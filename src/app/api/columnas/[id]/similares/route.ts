import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// GET - Obtener columnas con el mismo nombre en otras tablas
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const columnaId = parseInt(params.id);
    
    if (isNaN(columnaId)) {
      return NextResponse.json({ error: 'ID de columna inválido' }, { status: 400 });
    }

    const pool = await getConnection();
    
    // Primero obtenemos el nombre de la columna actual
    const columnaActual = await pool.request()
      .input('columnaId', columnaId)
      .query(`
        SELECT Nombre FROM [CatalogoDatos].[CatalogoColumnas] WHERE Id = @columnaId
      `);

    if (columnaActual.recordset.length === 0) {
      return NextResponse.json({ error: 'Columna no encontrada' }, { status: 404 });
    }

    const nombreColumna = columnaActual.recordset[0].Nombre;

    // Buscamos columnas con el mismo nombre en otras tablas, incluyendo si hay relación
    const result = await pool.request()
      .input('columnaId', columnaId)
      .input('nombre', nombreColumna)
      .query(`
        SELECT 
          c.Id as id,
          c.Nombre as nombre,
          c.TipoDato as tipoDato,
          c.TablaId as tablaId,
          t.Nombre as tablaNombre,
          t.Esquema as tablaEsquema,
          t.TipoTabla as tipoTabla,
          CASE WHEN r.Id IS NOT NULL THEN 1 ELSE 0 END as esRelacion,
          r.Id as relacionId,
          r.TipoRelacion as tipoRelacion
        FROM [CatalogoDatos].[CatalogoColumnas] c
        INNER JOIN [CatalogoDatos].[CatalogoTablas] t ON c.TablaId = t.Id
        LEFT JOIN [CatalogoDatos].[CatalogoRelaciones] r 
          ON (r.ColumnaOrigenId = @columnaId AND r.ColumnaDestinoId = c.Id)
          OR (r.ColumnaDestinoId = @columnaId AND r.ColumnaOrigenId = c.Id)
        WHERE c.Nombre = @nombre AND c.Id != @columnaId
        ORDER BY t.Esquema, t.Nombre
      `);

    return NextResponse.json(result.recordset);
  } catch (error) {
    console.error('Error al buscar columnas similares:', error);
    return NextResponse.json({ error: 'Error al buscar columnas similares' }, { status: 500 });
  }
}
