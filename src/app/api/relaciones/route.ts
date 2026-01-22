import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// POST - Crear una relación entre columnas
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { columnaOrigenId, columnaDestinoId, tipoRelacion, descripcion } = body;

    if (!columnaOrigenId || !columnaDestinoId) {
      return NextResponse.json({ error: 'Se requieren columnaOrigenId y columnaDestinoId' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('columnaOrigenId', columnaOrigenId)
      .input('columnaDestinoId', columnaDestinoId)
      .input('tipoRelacion', tipoRelacion || 'FK')
      .input('descripcion', descripcion || null)
      .query(`
        INSERT INTO [CatalogoDatos].[CatalogoRelaciones] 
          (ColumnaOrigenId, ColumnaDestinoId, TipoRelacion, Descripcion)
        OUTPUT INSERTED.Id as id, INSERTED.ColumnaOrigenId as columnaOrigenId,
               INSERTED.ColumnaDestinoId as columnaDestinoId, 
               INSERTED.TipoRelacion as tipoRelacion,
               INSERTED.Descripcion as descripcion,
               INSERTED.FechaCreacion as fechaCreacion
        VALUES (@columnaOrigenId, @columnaDestinoId, @tipoRelacion, @descripcion)
      `);

    return NextResponse.json(result.recordset[0], { status: 201 });
  } catch (error) {
    console.error('Error al crear relación:', error);
    return NextResponse.json({ error: 'Error al crear relación' }, { status: 500 });
  }
}

// DELETE - Eliminar una relación por ID
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const relacionId = searchParams.get('id');

    if (!relacionId) {
      return NextResponse.json({ error: 'Se requiere el ID de la relación' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('relacionId', parseInt(relacionId))
      .query(`DELETE FROM [CatalogoDatos].[CatalogoRelaciones] WHERE Id = @relacionId`);

    if (result.rowsAffected[0] === 0) {
      return NextResponse.json({ error: 'Relación no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Relación eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar relación:', error);
    return NextResponse.json({ error: 'Error al eliminar relación' }, { status: 500 });
  }
}
