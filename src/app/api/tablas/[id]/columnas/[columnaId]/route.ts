import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import { Columna } from '@/types';

// GET - Obtener una columna específica
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string; columnaId: string } }
) {
  try {
    const columnaId = parseInt(params.columnaId);
    
    if (isNaN(columnaId)) {
      return NextResponse.json({ error: 'ID de columna inválido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('columnaId', columnaId)
      .query(`
        SELECT Id as id, TablaId as tablaId, Nombre as nombre, TipoDato as tipoDato, 
               Descripcion as descripcion, Procesado as procesado,
               OrigenInformacion as origenInformacion, TablaOrigen as tablaOrigen, 
               ColumnaOrigen as columnaOrigen, EsNullable as esNullable, 
               EsPrimaryKey as esPrimaryKey, UsoHabitual as usoHabitual,
               FechaCreacion as fechaCreacion, FechaActualizacion as fechaActualizacion
        FROM [CatalogoDatos].[CatalogoColumnas]
        WHERE Id = @columnaId
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json({ error: 'Columna no encontrada' }, { status: 404 });
    }

    return NextResponse.json(result.recordset[0]);
  } catch (error) {
    console.error('Error al obtener columna:', error);
    return NextResponse.json({ error: 'Error al obtener columna' }, { status: 500 });
  }
}

// PUT - Actualizar una columna
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string; columnaId: string } }
) {
  try {
    const columnaId = parseInt(params.columnaId);
    
    if (isNaN(columnaId)) {
      return NextResponse.json({ error: 'ID de columna inválido' }, { status: 400 });
    }

    const body: Columna = await request.json();
    const { 
      nombre, tipoDato, descripcion, procesado, 
      origenInformacion, tablaOrigen, columnaOrigen,
      esNullable, esPrimaryKey, usoHabitual 
    } = body;

    const pool = await getConnection();
    const result = await pool.request()
      .input('columnaId', columnaId)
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
        UPDATE [CatalogoDatos].[CatalogoColumnas]
        SET Nombre = @nombre,
            TipoDato = @tipoDato,
            Descripcion = @descripcion,
            Procesado = @procesado,
            OrigenInformacion = @origenInformacion,
            TablaOrigen = @tablaOrigen,
            ColumnaOrigen = @columnaOrigen,
            EsNullable = @esNullable,
            EsPrimaryKey = @esPrimaryKey,
            UsoHabitual = @usoHabitual,
            FechaActualizacion = GETDATE()
        OUTPUT INSERTED.Id as id, INSERTED.TablaId as tablaId, INSERTED.Nombre as nombre,
               INSERTED.TipoDato as tipoDato, INSERTED.Descripcion as descripcion,
               INSERTED.Procesado as procesado, INSERTED.OrigenInformacion as origenInformacion,
               INSERTED.TablaOrigen as tablaOrigen, INSERTED.ColumnaOrigen as columnaOrigen,
               INSERTED.EsNullable as esNullable, INSERTED.EsPrimaryKey as esPrimaryKey,
               INSERTED.UsoHabitual as usoHabitual,
               INSERTED.FechaCreacion as fechaCreacion, INSERTED.FechaActualizacion as fechaActualizacion
        WHERE Id = @columnaId
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json({ error: 'Columna no encontrada' }, { status: 404 });
    }

    return NextResponse.json(result.recordset[0]);
  } catch (error) {
    console.error('Error al actualizar columna:', error);
    return NextResponse.json({ error: 'Error al actualizar columna' }, { status: 500 });
  }
}

// DELETE - Eliminar una columna
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; columnaId: string } }
) {
  try {
    const columnaId = parseInt(params.columnaId);
    
    if (isNaN(columnaId)) {
      return NextResponse.json({ error: 'ID de columna inválido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('columnaId', columnaId)
      .query(`DELETE FROM [CatalogoDatos].[CatalogoColumnas] WHERE Id = @columnaId`);

    if (result.rowsAffected[0] === 0) {
      return NextResponse.json({ error: 'Columna no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Columna eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar columna:', error);
    return NextResponse.json({ error: 'Error al eliminar columna' }, { status: 500 });
  }
}
