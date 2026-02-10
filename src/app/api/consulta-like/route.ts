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

// POST - Dar o quitar like a una consulta
export async function POST(request: NextRequest) {
  try {
    const usuario = await obtenerUsuario(request);
    if (!usuario) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      );
    }

    const { consultaId } = await request.json();
    const emailUsuario = usuario.email as string;

    if (!consultaId) {
      return NextResponse.json(
        { error: 'ID de consulta requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();

    // Verificar si ya existe el like
    const checkResult = await pool.request()
      .input('consultaId', sql.Int, consultaId)
      .input('emailUsuario', sql.NVarChar(255), emailUsuario)
      .query(`
        SELECT ID FROM [CatalogoDatos].[ConsultaLikes]
        WHERE ConsultaID = @consultaId AND EmailUsuario = @emailUsuario
      `);

    let accion: 'agregado' | 'eliminado';

    if (checkResult.recordset.length > 0) {
      // Ya existe el like, eliminarlo
      await pool.request()
        .input('consultaId', sql.Int, consultaId)
        .input('emailUsuario', sql.NVarChar(255), emailUsuario)
        .query(`
          DELETE FROM [CatalogoDatos].[ConsultaLikes]
          WHERE ConsultaID = @consultaId AND EmailUsuario = @emailUsuario
        `);
      accion = 'eliminado';
    } else {
      // No existe el like, agregarlo
      await pool.request()
        .input('consultaId', sql.Int, consultaId)
        .input('emailUsuario', sql.NVarChar(255), emailUsuario)
        .query(`
          INSERT INTO [CatalogoDatos].[ConsultaLikes] (ConsultaID, EmailUsuario, FechaLike)
          VALUES (@consultaId, @emailUsuario, GETDATE())
        `);
      accion = 'agregado';
    }

    // Obtener conteo actualizado de likes
    const countResult = await pool.request()
      .input('consultaId', sql.Int, consultaId)
      .query(`
        SELECT COUNT(*) AS TotalLikes
        FROM [CatalogoDatos].[ConsultaLikes]
        WHERE ConsultaID = @consultaId
      `);

    return NextResponse.json({
      accion,
      totalLikes: countResult.recordset[0].TotalLikes,
      usuarioLike: accion === 'agregado'
    });

  } catch (error: any) {
    console.error('Error gestionando like:', error);
    return NextResponse.json(
      { error: 'Error gestionando like' },
      { status: 500 }
    );
  }
}
