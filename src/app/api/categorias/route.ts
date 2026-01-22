import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// GET: Obtener todas las categorías
export async function GET() {
  try {
    const pool = await getConnection();
    const result = await pool.request().query(`
      SELECT Id, Nombre, Descripcion
      FROM [CatalogoDatos].[CatalogoCategorias]
      ORDER BY Nombre
    `);

    return NextResponse.json(result.recordset);
  } catch (error) {
    console.error('Error al obtener categorías:', error);
    return NextResponse.json(
      { error: 'Error al obtener las categorías' },
      { status: 500 }
    );
  }
}

// POST: Crear nueva categoría
export async function POST(request: NextRequest) {
  try {
    const { nombre, descripcion } = await request.json();

    if (!nombre) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();
    
    // Verificar si ya existe
    const existeResult = await pool.request()
      .input('nombre', nombre)
      .query(`
        SELECT Id FROM [CatalogoDatos].[CatalogoCategorias]
        WHERE Nombre = @nombre
      `);

    if (existeResult.recordset.length > 0) {
      return NextResponse.json(
        { error: 'Ya existe una categoría con ese nombre' },
        { status: 400 }
      );
    }

    const result = await pool.request()
      .input('nombre', nombre)
      .input('descripcion', descripcion || null)
      .query(`
        INSERT INTO [CatalogoDatos].[CatalogoCategorias] (Nombre, Descripcion)
        VALUES (@nombre, @descripcion);
        SELECT SCOPE_IDENTITY() as Id;
      `);

    return NextResponse.json({
      id: result.recordset[0].Id,
      nombre,
      descripcion
    }, { status: 201 });

  } catch (error) {
    console.error('Error al crear categoría:', error);
    return NextResponse.json(
      { error: 'Error al crear la categoría' },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar categoría
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'ID de categoría requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();
    
    // Verificar si está en uso
    const enUsoResult = await pool.request()
      .input('categoria', id)
      .query(`
        SELECT COUNT(*) as cantidad
        FROM [CatalogoDatos].[CatalogoTablas]
        WHERE Categoria = (SELECT Nombre FROM [CatalogoDatos].[CatalogoCategorias] WHERE Id = @categoria)
      `);

    if (enUsoResult.recordset[0].cantidad > 0) {
      return NextResponse.json(
        { 
          error: 'No se puede eliminar la categoría porque está en uso',
          enUso: true,
          cantidad: enUsoResult.recordset[0].cantidad
        },
        { status: 400 }
      );
    }

    await pool.request()
      .input('id', id)
      .query(`
        DELETE FROM [CatalogoDatos].[CatalogoCategorias]
        WHERE Id = @id
      `);

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Error al eliminar categoría:', error);
    return NextResponse.json(
      { error: 'Error al eliminar la categoría' },
      { status: 500 }
    );
  }
}
