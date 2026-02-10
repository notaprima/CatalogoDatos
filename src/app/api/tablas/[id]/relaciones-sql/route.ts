import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// Obtener relaciones de una tabla desde nuestro catálogo interno
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tablaId = parseInt(params.id);
    const pool = await getConnection();

    // Obtener información de la tabla actual
    const tablaResult = await pool.request()
      .input('id', tablaId)
      .query(`
        SELECT Id, Esquema, Nombre 
        FROM [CatalogoDatos].[CatalogoTablas] 
        WHERE Id = @id
      `);

    if (tablaResult.recordset.length === 0) {
      return NextResponse.json({ error: 'Tabla no encontrada' }, { status: 404 });
    }

    const { Esquema: esquema, Nombre: tabla } = tablaResult.recordset[0];

    // Obtener relaciones donde esta tabla es la columna origen (de donde sale la flecha)
    const relacionesDesde = await pool.request()
      .input('tablaId', tablaId)
      .query(`
        SELECT 
          r.Id,
          r.ColumnaOrigenId,
          r.ColumnaDestinoId,
          r.TipoRelacion,
          r.Descripcion,
          co.Nombre as columnaOrigen,
          tOrigen.Esquema as esquemaOrigen,
          tOrigen.Nombre as tablaOrigen,
          cd.Nombre as columnaDestino,
          tDestino.Esquema as esquemaDestino,
          tDestino.Nombre as tablaDestino
        FROM [CatalogoDatos].[CatalogoRelaciones] r
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] co ON r.ColumnaOrigenId = co.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tOrigen ON co.TablaId = tOrigen.Id
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] cd ON r.ColumnaDestinoId = cd.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tDestino ON cd.TablaId = tDestino.Id
        WHERE co.TablaId = @tablaId
      `);

    // Obtener relaciones donde esta tabla es la columna destino (a donde llega la flecha)
    const relacionesHacia = await pool.request()
      .input('tablaId', tablaId)
      .query(`
        SELECT 
          r.Id,
          r.ColumnaOrigenId,
          r.ColumnaDestinoId,
          r.TipoRelacion,
          r.Descripcion,
          co.Nombre as columnaOrigen,
          tOrigen.Esquema as esquemaOrigen,
          tOrigen.Nombre as tablaOrigen,
          cd.Nombre as columnaDestino,
          tDestino.Esquema as esquemaDestino,
          tDestino.Nombre as tablaDestino
        FROM [CatalogoDatos].[CatalogoRelaciones] r
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] co ON r.ColumnaOrigenId = co.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tOrigen ON co.TablaId = tOrigen.Id
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] cd ON r.ColumnaDestinoId = cd.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tDestino ON cd.TablaId = tDestino.Id
        WHERE cd.TablaId = @tablaId
      `);

    // Obtener IDs y nombres de todas las tablas relacionadas (nivel 1)
    const tablasRelacionadasMap = new Map<string, number>();
    const tablasNivel1 = new Set<string>(); // Tablas de nivel 1
    tablasRelacionadasMap.set(`${esquema}.${tabla}`, tablaId);
    
    relacionesDesde.recordset.forEach((rel: any) => {
      const destinoKey = `${rel.esquemaDestino}.${rel.tablaDestino}`;
      tablasRelacionadasMap.set(destinoKey, 0);
      tablasNivel1.add(destinoKey);
    });
    
    relacionesHacia.recordset.forEach((rel: any) => {
      const origenKey = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
      tablasRelacionadasMap.set(origenKey, 0);
      tablasNivel1.add(origenKey);
    });

    // Obtener IDs de todas las tablas
    const tablasInfoResult = await pool.request().query(`
      SELECT Id, Esquema, Nombre
      FROM [CatalogoDatos].[CatalogoTablas]
    `);

    // Mapear nombres completos a IDs
    const tablaIdMap = new Map<string, number>();
    tablasInfoResult.recordset.forEach((t: any) => {
      const key = `${t.Esquema}.${t.Nombre}`;
      tablaIdMap.set(key, t.Id);
      if (tablasRelacionadasMap.has(key)) {
        tablasRelacionadasMap.set(key, t.Id);
      }
    });

    // NIVEL 2: Obtener relaciones de las tablas de nivel 1
    const relacionesNivel2: any[] = [];
    const tablasNivel2 = new Set<string>();
    
    for (const tablaNivel1 of Array.from(tablasNivel1)) {
      const tableId = tablaIdMap.get(tablaNivel1);
      if (!tableId) continue;

      // Relaciones desde esta tabla de nivel 1
      const relDesde = await pool.request()
        .input('tablaId', tableId)
        .query(`
          SELECT 
            r.Id,
            co.Nombre as columnaOrigen,
            tOrigen.Esquema as esquemaOrigen,
            tOrigen.Nombre as tablaOrigen,
            cd.Nombre as columnaDestino,
            tDestino.Esquema as esquemaDestino,
            tDestino.Nombre as tablaDestino
          FROM [CatalogoDatos].[CatalogoRelaciones] r
          INNER JOIN [CatalogoDatos].[CatalogoColumnas] co ON r.ColumnaOrigenId = co.Id
          INNER JOIN [CatalogoDatos].[CatalogoTablas] tOrigen ON co.TablaId = tOrigen.Id
          INNER JOIN [CatalogoDatos].[CatalogoColumnas] cd ON r.ColumnaDestinoId = cd.Id
          INNER JOIN [CatalogoDatos].[CatalogoTablas] tDestino ON cd.TablaId = tDestino.Id
          WHERE co.TablaId = @tablaId
        `);

      relDesde.recordset.forEach((rel: any) => {
        const destinoKey = `${rel.esquemaDestino}.${rel.tablaDestino}`;
        // Solo agregar si no es la tabla principal ni está ya en nivel 1
        if (destinoKey !== `${esquema}.${tabla}` && !tablasNivel1.has(destinoKey)) {
          relacionesNivel2.push(rel);
          tablasNivel2.add(destinoKey);
          if (!tablasRelacionadasMap.has(destinoKey)) {
            tablasRelacionadasMap.set(destinoKey, tablaIdMap.get(destinoKey) || 0);
          }
        }
      });

      // Relaciones hacia esta tabla de nivel 1
      const relHacia = await pool.request()
        .input('tablaId', tableId)
        .query(`
          SELECT 
            r.Id,
            co.Nombre as columnaOrigen,
            tOrigen.Esquema as esquemaOrigen,
            tOrigen.Nombre as tablaOrigen,
            cd.Nombre as columnaDestino,
            tDestino.Esquema as esquemaDestino,
            tDestino.Nombre as tablaDestino
          FROM [CatalogoDatos].[CatalogoRelaciones] r
          INNER JOIN [CatalogoDatos].[CatalogoColumnas] co ON r.ColumnaOrigenId = co.Id
          INNER JOIN [CatalogoDatos].[CatalogoTablas] tOrigen ON co.TablaId = tOrigen.Id
          INNER JOIN [CatalogoDatos].[CatalogoColumnas] cd ON r.ColumnaDestinoId = cd.Id
          INNER JOIN [CatalogoDatos].[CatalogoTablas] tDestino ON cd.TablaId = tDestino.Id
          WHERE cd.TablaId = @tablaId
        `);

      relHacia.recordset.forEach((rel: any) => {
        const origenKey = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
        // Solo agregar si no es la tabla principal ni está ya en nivel 1
        if (origenKey !== `${esquema}.${tabla}` && !tablasNivel1.has(origenKey)) {
          relacionesNivel2.push(rel);
          tablasNivel2.add(origenKey);
          if (!tablasRelacionadasMap.has(origenKey)) {
            tablasRelacionadasMap.set(origenKey, tablaIdMap.get(origenKey) || 0);
          }
        }
      });
    }

    // Obtener columnas de todas las tablas relacionadas
    const columnasMap: { [key: string]: any[] } = {};
    
    for (const [tablaKey, tableId] of Array.from(tablasRelacionadasMap.entries())) {
      if (tableId === 0) continue; // Skip si no encontramos el ID

      const columnasResult = await pool.request()
        .input('tablaId', tableId)
        .query(`
          SELECT 
            Nombre as nombre,
            TipoDato as tipoDato,
            EsPrimaryKey as esPrimaryKey
          FROM [CatalogoDatos].[CatalogoColumnas]
          WHERE TablaId = @tablaId
          ORDER BY Id
        `);

      columnasMap[tablaKey] = columnasResult.recordset.map((col: any) => ({
        nombre: col.nombre,
        tipoDato: col.tipoDato || 'unknown',
        esPrimaryKey: col.esPrimaryKey
      }));
    }

    return NextResponse.json({
      tablaActual: { esquema, tabla },
      relacionesDesde: relacionesDesde.recordset,
      relacionesHacia: relacionesHacia.recordset,
      relacionesNivel2: relacionesNivel2,
      columnas: columnasMap,
      tablasNivel1: Array.from(tablasNivel1),
      tablasNivel2: Array.from(tablasNivel2),
    });

  } catch (error) {
    console.error('Error al obtener relaciones SQL:', error);
    console.error('Stack:', error instanceof Error ? error.stack : 'No stack trace');
    return NextResponse.json(
      { 
        error: 'Error al obtener las relaciones de la tabla',
        details: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    );
  }
}
