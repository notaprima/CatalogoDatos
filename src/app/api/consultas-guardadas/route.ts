import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import sql from 'mssql';
import { jwtVerify } from 'jose';

// Función para obtener el usuario del JWT
async function obtenerUsuario(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value;
    if (!token) return null;

    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch (error) {
    return null;
  }
}

// GET - Obtener todas las consultas guardadas o buscar por término
export async function GET(request: NextRequest) {
  try {
    const usuario = await obtenerUsuario(request);
    const emailUsuario = usuario?.email as string || null;
    
    const { searchParams } = new URL(request.url);
    const busqueda = searchParams.get('busqueda');

    const pool = await getConnection();

    let query = `
      SELECT 
        c.ID,
        c.Nombre,
        c.Descripcion,
        c.ConsultaSQL,
        c.FechaCreacion,
        c.EmailUsuario,
        c.CodigoUnico,
        COUNT(l.ID) AS TotalLikes,
        CAST(CASE WHEN EXISTS(
          SELECT 1 FROM [CatalogoDatos].[ConsultaLikes] ul 
          WHERE ul.ConsultaID = c.ID AND ul.EmailUsuario = @emailUsuario
        ) THEN 1 ELSE 0 END AS BIT) AS UsuarioLike
      FROM [CatalogoDatos].[ConsultasGuardadas] c
      LEFT JOIN [CatalogoDatos].[ConsultaLikes] l ON c.ID = l.ConsultaID
    `;

    if (busqueda) {
      query += `
        WHERE 
          c.Nombre LIKE '%' + @busqueda + '%' 
          OR c.Descripcion LIKE '%' + @busqueda + '%'
          OR c.ConsultaSQL LIKE '%' + @busqueda + '%'
          OR c.CodigoUnico LIKE '%' + @busqueda + '%'
      `;
    }

    query += `
      GROUP BY c.ID, c.Nombre, c.Descripcion, c.ConsultaSQL, c.FechaCreacion, c.EmailUsuario, c.CodigoUnico
      ORDER BY COUNT(l.ID) DESC, c.FechaCreacion DESC
    `;

    const requestObj = pool.request();
    requestObj.input('emailUsuario', sql.NVarChar(255), emailUsuario);
    
    if (busqueda) {
      requestObj.input('busqueda', sql.NVarChar(200), busqueda);
    }

    const result = await requestObj.query(query);

    return NextResponse.json(result.recordset);

  } catch (error: any) {
    console.error('Error obteniendo consultas guardadas:', error);
    
    // Si la tabla no existe, retornar array vacío
    if (error.number === 208) {
      return NextResponse.json([]);
    }

    return NextResponse.json(
      { error: 'Error obteniendo consultas guardadas' },
      { status: 500 }
    );
  }
}

// POST - Crear nueva consulta guardada
export async function POST(request: NextRequest) {
  try {
    const usuario = await obtenerUsuario(request);
    if (!usuario) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      );
    }
    
    const { nombre, descripcion, consultaSQL } = await request.json();

    if (!nombre || !consultaSQL) {
      return NextResponse.json(
        { error: 'El nombre y la consulta SQL son requeridos' },
        { status: 400 }
      );
    }

    // Generar código único: primeras 3 letras + guion + 5 caracteres random
    const prefijo = nombre.replace(/[^a-zA-Z]/g, '').substring(0, 3).toUpperCase() || 'CON';
    const random = Math.floor(10000 + Math.random() * 90000).toString();
    const codigoUnico = `${prefijo}-${random}`;

    const pool = await getConnection();

    const result = await pool.request()
      .input('nombre', sql.NVarChar(200), nombre)
      .input('descripcion', sql.NVarChar(500), descripcion || '')
      .input('consultaSQL', sql.NVarChar(sql.MAX), consultaSQL)
      .input('emailUsuario', sql.NVarChar(255), usuario.email as string)
      .input('codigoUnico', sql.NVarChar(20), codigoUnico)
      .query(`
        INSERT INTO [CatalogoDatos].[ConsultasGuardadas] (Nombre, Descripcion, ConsultaSQL, EmailUsuario, CodigoUnico, FechaCreacion)
        VALUES (@nombre, @descripcion, @consultaSQL, @emailUsuario, @codigoUnico, GETDATE());
        
        SELECT SCOPE_IDENTITY() AS ID;
      `);

    const nuevoID = result.recordset[0].ID;

    return NextResponse.json({
      id: nuevoID,
      message: 'Consulta guardada exitosamente'
    });

  } catch (error: any) {
    console.error('Error guardando consulta:', error);

    return NextResponse.json(
      { error: 'Error guardando la consulta' },
      { status: 500 }
    );
  }
}

// DELETE - Eliminar consulta guardada
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'El ID de la consulta es requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();

    await pool.request()
      .input('id', sql.Int, parseInt(id))
      .query(`
        DELETE FROM [CatalogoDatos].[ConsultasGuardadas]
        WHERE ID = @id
      `);

    return NextResponse.json({
      message: 'Consulta eliminada exitosamente'
    });

  } catch (error: any) {
    console.error('Error eliminando consulta:', error);

    return NextResponse.json(
      { error: 'Error eliminando la consulta' },
      { status: 500 }
    );
  }
}
