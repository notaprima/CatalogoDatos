import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import { Columna } from '@/types';

// GET - Obtener columnas de una tabla
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tablaId = parseInt(params.id);
    
    if (isNaN(tablaId)) {
      return NextResponse.json({ error: 'ID de tabla inválido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('tablaId', tablaId)
      .query(`
        SELECT Id as id, TablaId as tablaId, Nombre as nombre, TipoDato as tipoDato, 
               Descripcion as descripcion, Procesado as procesado,
               OrigenInformacion as origenInformacion, TablaOrigen as tablaOrigen, 
               ColumnaOrigen as columnaOrigen, EsNullable as esNullable, 
               EsPrimaryKey as esPrimaryKey, UsoHabitual as usoHabitual,
               FechaCreacion as fechaCreacion, FechaActualizacion as fechaActualizacion
        FROM [CatalogoDatos].[CatalogoColumnas]
        WHERE TablaId = @tablaId
        ORDER BY EsPrimaryKey DESC, Nombre
      `);

    return NextResponse.json(result.recordset);
  } catch (error) {
    console.error('Error al obtener columnas:', error);
    return NextResponse.json({ error: 'Error al obtener columnas' }, { status: 500 });
  }
}

// POST - Crear nueva columna
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tablaId = parseInt(params.id);
    
    if (isNaN(tablaId)) {
      return NextResponse.json({ error: 'ID de tabla inválido' }, { status: 400 });
    }

    const body: Columna = await request.json();
    const { 
      nombre, tipoDato, descripcion, procesado, 
      origenInformacion, tablaOrigen, columnaOrigen,
      esNullable, esPrimaryKey, usoHabitual 
    } = body;

    if (!nombre) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('tablaId', tablaId)
      .input('nombre', nombre)
      .input('tipoDato', tipoDato || '')
      .input('descripcion', descripcion || '')
      .input('procesado', procesado || '')
      .input('origenInformacion', origenInformacion || '')
      .input('tablaOrigen', tablaOrigen || null)
      .input('columnaOrigen', columnaOrigen || null)
      .input('esNullable', esNullable ?? true)
      .input('esPrimaryKey', esPrimaryKey ?? false)
      .input('usoHabitual', usoHabitual ?? false)
      .query(`
        INSERT INTO [CatalogoDatos].[CatalogoColumnas] (
          TablaId, Nombre, TipoDato, Descripcion, Procesado,
          OrigenInformacion, TablaOrigen, ColumnaOrigen,
          EsNullable, EsPrimaryKey, UsoHabitual
        )
        OUTPUT INSERTED.Id as id, INSERTED.TablaId as tablaId, INSERTED.Nombre as nombre,
               INSERTED.TipoDato as tipoDato, INSERTED.Descripcion as descripcion,
               INSERTED.Procesado as procesado, INSERTED.OrigenInformacion as origenInformacion,
               INSERTED.TablaOrigen as tablaOrigen, INSERTED.ColumnaOrigen as columnaOrigen,
               INSERTED.EsNullable as esNullable, INSERTED.EsPrimaryKey as esPrimaryKey,
               INSERTED.UsoHabitual as usoHabitual,
               INSERTED.FechaCreacion as fechaCreacion, INSERTED.FechaActualizacion as fechaActualizacion
        VALUES (
          @tablaId, @nombre, @tipoDato, @descripcion, @procesado,
          @origenInformacion, @tablaOrigen, @columnaOrigen,
          @esNullable, @esPrimaryKey, @usoHabitual
        )
      `);

    return NextResponse.json(result.recordset[0], { status: 201 });
  } catch (error) {
    console.error('Error al crear columna:', error);
    return NextResponse.json({ error: 'Error al crear columna' }, { status: 500 });
  }
}
