import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// GET - Obtener todas las áreas de negocio
export async function GET(request: NextRequest) {
  try {
    const pool = await getConnection();
    const result = await pool.request().query(`
      SELECT 
        Id as id, 
        Nombre as AreaNegocio, 
        Descripcion as descripcion
      FROM [CatalogoDatos].[CatalogoAreasNegocio]
      ORDER BY Nombre
    `);

    console.log('Áreas de negocio encontradas:', result.recordset.length);
    return NextResponse.json(result.recordset);
  } catch (error) {
    console.error('Error al obtener áreas de negocio:', error);
    return NextResponse.json(
      { error: 'Error al obtener áreas de negocio' },
      { status: 500 }
    );
  }
}

// POST - Crear nueva área de negocio
export async function POST(request: NextRequest) {
  try {
    const { nombre, descripcion } = await request.json();

    if (!nombre || nombre.trim().length === 0) {
      return NextResponse.json(
        { error: 'El nombre es requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();
    
    // Verificar si ya existe
    const existente = await pool.request()
      .input('nombre', nombre.trim())
      .query(`
        SELECT COUNT(*) as count 
        FROM [CatalogoDatos].[CatalogoAreasNegocio]
        WHERE Nombre = @nombre
      `);

    if (existente.recordset[0].count > 0) {
      return NextResponse.json(
        { error: 'Ya existe un área de negocio con ese nombre' },
        { status: 400 }
      );
    }

    // Insertar
    await pool.request()
      .input('nombre', nombre.trim())
      .input('descripcion', descripcion?.trim() || null)
      .query(`
        INSERT INTO [CatalogoDatos].[CatalogoAreasNegocio] (Nombre, Descripcion)
        VALUES (@nombre, @descripcion)
      `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al crear área de negocio:', error);
    return NextResponse.json(
      { error: 'Error al crear área de negocio' },
      { status: 500 }
    );
  }
}

// DELETE - Eliminar área de negocio
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'ID es requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();

    // Verificar si está en uso
    const enUso = await pool.request()
      .input('id', parseInt(id))
      .query(`
        SELECT COUNT(*) as count, 
               (SELECT TOP 1 Nombre FROM [CatalogoDatos].[CatalogoAreasNegocio] WHERE Id = @id) as nombre
        FROM [CatalogoDatos].[CatalogoTablas]
        WHERE AreaNegocio = (SELECT Nombre FROM [CatalogoDatos].[CatalogoAreasNegocio] WHERE Id = @id)
      `);

    if (enUso.recordset[0].count > 0) {
      return NextResponse.json(
        { 
          error: 'No se puede eliminar',
          enUso: true,
          cantidad: enUso.recordset[0].count
        },
        { status: 400 }
      );
    }

    // Eliminar
    await pool.request()
      .input('id', parseInt(id))
      .query(`
        DELETE FROM [CatalogoDatos].[CatalogoAreasNegocio]
        WHERE Id = @id
      `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al eliminar área de negocio:', error);
    return NextResponse.json(
      { error: 'Error al eliminar área de negocio' },
      { status: 500 }
    );
  }
}
