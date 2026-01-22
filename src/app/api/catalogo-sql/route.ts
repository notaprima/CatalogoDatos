import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// Obtener lista de esquemas y tablas del catálogo de SQL Server
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const esquema = searchParams.get('esquema');
    const tabla = searchParams.get('tabla');

    const pool = await getConnection();

    // Si se proporciona esquema y tabla, obtener información detallada
    if (esquema && tabla) {
      // Obtener información de columnas
      const columnasResult = await pool.request()
        .input('esquema', esquema)
        .input('tabla', tabla)
        .query(`
          SELECT 
            c.COLUMN_NAME as nombre,
            c.DATA_TYPE as tipoDato,
            c.CHARACTER_MAXIMUM_LENGTH as longitud,
            c.IS_NULLABLE as esNullable,
            CASE 
              WHEN pk.COLUMN_NAME IS NOT NULL THEN 1 
              ELSE 0 
            END as esPrimaryKey,
            c.ORDINAL_POSITION as orden
          FROM INFORMATION_SCHEMA.COLUMNS c
          LEFT JOIN (
            SELECT ku.TABLE_CATALOG, ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
            FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
            INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
              ON tc.CONSTRAINT_TYPE = 'PRIMARY KEY'
              AND tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
              AND tc.CONSTRAINT_CATALOG = ku.CONSTRAINT_CATALOG
              AND tc.CONSTRAINT_SCHEMA = ku.CONSTRAINT_SCHEMA
          ) pk 
            ON c.TABLE_CATALOG = pk.TABLE_CATALOG
            AND c.TABLE_SCHEMA = pk.TABLE_SCHEMA
            AND c.TABLE_NAME = pk.TABLE_NAME
            AND c.COLUMN_NAME = pk.COLUMN_NAME
          WHERE c.TABLE_SCHEMA = @esquema 
            AND c.TABLE_NAME = @tabla
          ORDER BY c.ORDINAL_POSITION
        `);

      // Obtener datos de ejemplo (TOP 10)
      let datosEjemplo = '';
      try {
        const datosResult = await pool.request()
          .input('esquema', esquema)
          .input('tabla', tabla)
          .query(`SELECT TOP 10 * FROM [${esquema}].[${tabla}]`);
        
        if (datosResult.recordset.length > 0) {
          // Formatear como tabla con columnas separadas por tabulación
          const rows = datosResult.recordset;
          const columns = Object.keys(rows[0]);
          
          // Crear encabezado
          let formattedData = columns.join('\t') + '\n';
          
          // Agregar filas
          rows.forEach(row => {
            const values = columns.map(col => {
              const value = row[col];
              // Manejar valores null, undefined, dates, etc.
              if (value === null || value === undefined) return 'NULL';
              if (value instanceof Date) return value.toISOString().split('T')[0];
              if (typeof value === 'object') return JSON.stringify(value);
              return String(value);
            });
            formattedData += values.join('\t') + '\n';
          });
          
          datosEjemplo = formattedData.trim();
        }
      } catch (err) {
        console.error('Error al obtener datos de ejemplo:', err);
        datosEjemplo = 'No se pudieron obtener datos de ejemplo';
      }

      // Obtener descripción extendida de la tabla si existe
      let descripcionTabla = '';
      try {
        const descripcionResult = await pool.request()
          .input('esquema', esquema)
          .input('tabla', tabla)
          .query(`
            SELECT 
              CAST(ep.value AS NVARCHAR(MAX)) as descripcion
            FROM sys.tables t
            INNER JOIN sys.schemas s ON t.schema_id = s.schema_id
            LEFT JOIN sys.extended_properties ep 
              ON ep.major_id = t.object_id 
              AND ep.minor_id = 0 
              AND ep.name = 'MS_Description'
            WHERE s.name = @esquema AND t.name = @tabla
          `);
        
        if (descripcionResult.recordset.length > 0 && descripcionResult.recordset[0].descripcion) {
          descripcionTabla = descripcionResult.recordset[0].descripcion;
        }
      } catch (err) {
        console.error('Error al obtener descripción de tabla:', err);
      }

      // Formatear columnas con tipos de datos completos
      const columnas = columnasResult.recordset.map((col: any) => {
        let tipoDatoCompleto = col.tipoDato;
        if (col.longitud && ['varchar', 'nvarchar', 'char', 'nchar'].includes(col.tipoDato.toLowerCase())) {
          tipoDatoCompleto = `${col.tipoDato}(${col.longitud === -1 ? 'MAX' : col.longitud})`;
        }

        return {
          nombre: col.nombre,
          tipoDato: tipoDatoCompleto,
          descripcion: '',
          procesado: '',
          origenInformacion: `${esquema}.${tabla}`,
          tablaOrigen: tabla,
          columnaOrigen: col.nombre,
          esNullable: col.esNullable === 'YES',
          esPrimaryKey: col.esPrimaryKey === 1,
          usoHabitual: false
        };
      });

      return NextResponse.json({
        esquema,
        tabla,
        descripcion: descripcionTabla,
        columnas,
        datosEjemplo
      });
    }

    // Si solo se proporciona esquema, obtener lista de tablas
    if (esquema) {
      const tablasResult = await pool.request()
        .input('esquema', esquema)
        .query(`
          SELECT 
            t.TABLE_NAME as nombre,
            CAST(ep.value AS NVARCHAR(500)) as descripcion
          FROM INFORMATION_SCHEMA.TABLES t
          LEFT JOIN sys.tables st ON st.name = t.TABLE_NAME
          LEFT JOIN sys.schemas s ON st.schema_id = s.schema_id AND s.name = t.TABLE_SCHEMA
          LEFT JOIN sys.extended_properties ep 
            ON ep.major_id = st.object_id 
            AND ep.minor_id = 0 
            AND ep.name = 'MS_Description'
          WHERE t.TABLE_SCHEMA = @esquema
            AND t.TABLE_TYPE = 'BASE TABLE'
          ORDER BY t.TABLE_NAME
        `);

      return NextResponse.json({
        tablas: tablasResult.recordset
      });
    }

    // Por defecto, obtener lista de esquemas
    const esquemasResult = await pool.request().query(`
      SELECT DISTINCT 
        s.name as nombre,
        COUNT(t.TABLE_NAME) as cantidadTablas
      FROM sys.schemas s
      LEFT JOIN INFORMATION_SCHEMA.TABLES t 
        ON s.name = t.TABLE_SCHEMA 
        AND t.TABLE_TYPE = 'BASE TABLE'
      WHERE s.name NOT IN ('sys', 'INFORMATION_SCHEMA', 'guest', 'db_owner', 'db_accessadmin', 
                           'db_securityadmin', 'db_ddladmin', 'db_backupoperator', 'db_datareader',
                           'db_datawriter', 'db_denydatareader', 'db_denydatawriter')
      GROUP BY s.name
      HAVING COUNT(t.TABLE_NAME) > 0
      ORDER BY s.name
    `);

    return NextResponse.json({
      esquemas: esquemasResult.recordset
    });

  } catch (error) {
    console.error('Error al consultar el catálogo de SQL:', error);
    return NextResponse.json(
      { error: 'Error al consultar el catálogo de SQL Server' },
      { status: 500 }
    );
  }
}
