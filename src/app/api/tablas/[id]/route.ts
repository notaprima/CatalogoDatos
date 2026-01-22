import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import { Tabla } from '@/types';

// GET - Obtener una tabla específica
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    
    if (isNaN(id)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('id', id)
      .query(`
        SELECT Id as id, Nombre as nombre, Esquema as esquema, 
               Descripcion as descripcion, Explicacion as explicacion,
               Categoria as categoria, TipoTabla as tipoTabla, AreaNegocio as areaNegocio,
               DatosEjemplo as datosEjemplo,
               FechaCreacion as fechaCreacion, FechaActualizacion as fechaActualizacion
        FROM [CatalogoDatos].[CatalogoTablas]
        WHERE Id = @id
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json({ error: 'Tabla no encontrada' }, { status: 404 });
    }

    return NextResponse.json(result.recordset[0]);
  } catch (error) {
    console.error('Error al obtener tabla:', error);
    return NextResponse.json({ error: 'Error al obtener tabla' }, { status: 500 });
  }
}

// PUT - Actualizar una tabla
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    
    if (isNaN(id)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const body: Tabla = await request.json();
    const { nombre, esquema, descripcion, explicacion, categoria, tipoTabla, areaNegocio, datosEjemplo } = body;

    const pool = await getConnection();
    const result = await pool.request()
      .input('id', id)
      .input('nombre', nombre)
      .input('esquema', esquema || 'dbo')
      .input('descripcion', descripcion || '')
      .input('explicacion', explicacion || '')
      .input('categoria', categoria || null)
      .input('tipoTabla', tipoTabla || null)
      .input('areaNegocio', areaNegocio || null)
      .input('datosEjemplo', datosEjemplo || null)
      .query(`
        UPDATE [CatalogoDatos].[CatalogoTablas]
        SET Nombre = @nombre,
            Esquema = @esquema,
            Descripcion = @descripcion,
            Explicacion = @explicacion,
            Categoria = @categoria,
            TipoTabla = @tipoTabla,
            AreaNegocio = @areaNegocio,
            DatosEjemplo = @datosEjemplo,
            FechaActualizacion = GETDATE()
        OUTPUT INSERTED.Id as id, INSERTED.Nombre as nombre, INSERTED.Esquema as esquema,
               INSERTED.Descripcion as descripcion, INSERTED.Explicacion as explicacion,
               INSERTED.Categoria as categoria, INSERTED.TipoTabla as tipoTabla,
               INSERTED.AreaNegocio as areaNegocio, INSERTED.DatosEjemplo as datosEjemplo,
               INSERTED.FechaCreacion as fechaCreacion, INSERTED.FechaActualizacion as fechaActualizacion
        WHERE Id = @id
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json({ error: 'Tabla no encontrada' }, { status: 404 });
    }

    return NextResponse.json(result.recordset[0]);
  } catch (error) {
    console.error('Error al actualizar tabla:', error);
    return NextResponse.json({ error: 'Error al actualizar tabla' }, { status: 500 });
  }
}

// DELETE - Eliminar una tabla
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    
    if (isNaN(id)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('id', id)
      .query(`DELETE FROM [CatalogoDatos].[CatalogoTablas] WHERE Id = @id`);

    if (result.rowsAffected[0] === 0) {
      return NextResponse.json({ error: 'Tabla no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Tabla eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar tabla:', error);
    return NextResponse.json({ error: 'Error al eliminar tabla' }, { status: 500 });
  }
}
