import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import { Tabla } from '@/types';

// GET - Obtener todas las tablas o buscar
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const busqueda = searchParams.get('busqueda') || '';
    const esquema = searchParams.get('esquema') || '';
    const categoria = searchParams.get('categoria') || '';
    const tipoTabla = searchParams.get('tipoTabla') || '';
    const areaNegocio = searchParams.get('areaNegocio') || '';

    const pool = await getConnection();
    
    let query = `
      SELECT Id as id, Nombre as nombre, Esquema as esquema, 
             Descripcion as descripcion, Explicacion as explicacion, 
             Categoria as categoria, TipoTabla as tipoTabla, AreaNegocio as areaNegocio,
             DatosEjemplo as datosEjemplo,
             FechaCreacion as fechaCreacion, FechaActualizacion as fechaActualizacion
      FROM [CatalogoDatos].[CatalogoTablas]
      WHERE 1=1
    `;
    
    const request_db = pool.request();
    
    if (busqueda) {
      query += ` AND (Nombre LIKE @busqueda OR Descripcion LIKE @busqueda OR Explicacion LIKE @busqueda)`;
      request_db.input('busqueda', `%${busqueda}%`);
    }
    
    if (esquema) {
      query += ` AND Esquema = @esquema`;
      request_db.input('esquema', esquema);
    }
    
    if (categoria) {
      query += ` AND Categoria = @categoria`;
      request_db.input('categoria', categoria);
    }
    
    if (tipoTabla) {
      query += ` AND TipoTabla = @tipoTabla`;
      request_db.input('tipoTabla', tipoTabla);
    }
    
    if (areaNegocio) {
      query += ` AND AreaNegocio = @areaNegocio`;
      request_db.input('areaNegocio', areaNegocio);
    }
    
    query += ` ORDER BY Esquema, Nombre`;
    
    const result = await request_db.query(query);
    
    return NextResponse.json(result.recordset);
  } catch (error) {
    console.error('Error al obtener tablas:', error);
    return NextResponse.json({ error: 'Error al obtener tablas' }, { status: 500 });
  }
}

// POST - Crear nueva tabla
export async function POST(request: NextRequest) {
  try {
    const body: Tabla = await request.json();
    const { nombre, esquema, descripcion, explicacion, categoria, tipoTabla, areaNegocio, datosEjemplo } = body;

    if (!nombre) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input('nombre', nombre)
      .input('esquema', esquema || 'dbo')
      .input('descripcion', descripcion || '')
      .input('explicacion', explicacion || '')
      .input('categoria', categoria || null)
      .input('tipoTabla', tipoTabla || null)
      .input('areaNegocio', areaNegocio || null)
      .input('datosEjemplo', datosEjemplo || null)
      .query(`
        INSERT INTO [CatalogoDatos].[CatalogoTablas] (Nombre, Esquema, Descripcion, Explicacion, Categoria, TipoTabla, AreaNegocio, DatosEjemplo)
        OUTPUT INSERTED.Id as id, INSERTED.Nombre as nombre, INSERTED.Esquema as esquema,
               INSERTED.Descripcion as descripcion, INSERTED.Explicacion as explicacion,
               INSERTED.Categoria as categoria, INSERTED.TipoTabla as tipoTabla,
               INSERTED.AreaNegocio as areaNegocio, INSERTED.DatosEjemplo as datosEjemplo,
               INSERTED.FechaCreacion as fechaCreacion, INSERTED.FechaActualizacion as fechaActualizacion
        VALUES (@nombre, @esquema, @descripcion, @explicacion, @categoria, @tipoTabla, @areaNegocio, @datosEjemplo)
      `);

    return NextResponse.json(result.recordset[0], { status: 201 });
  } catch (error) {
    console.error('Error al crear tabla:', error);
    return NextResponse.json({ error: 'Error al crear tabla' }, { status: 500 });
  }
}
