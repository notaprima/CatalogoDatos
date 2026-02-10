import { NextRequest, NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import { getConnection } from '@/lib/db';
import sql from 'mssql';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'catalogo-datos-secret-key-change-in-production'
);

// Credenciales de administrador por defecto (fallback)
const ADMIN_PASSWORD = 'PPanama**01';

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    // Validar usuario en base de datos
    const pool = await getConnection();
    
    const result = await pool.request()
      .input('usuario', sql.NVarChar(100), username)
      .query(`
        SELECT 
          u.ID,
          u.Usuario,
          u.Password,
          u.Nombre,
          u.Email,
          u.Rol,
          u.EsAdmin,
          u.Activo
        FROM [CatalogoDatos].[Usuarios] u
        WHERE u.Usuario = @usuario AND u.Activo = 1
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Credenciales inválidas' },
        { status: 401 }
      );
    }

    const usuario = result.recordset[0];

    // Validar contraseña
    if (password !== usuario.Password) {
      return NextResponse.json(
        { error: 'Credenciales inválidas' },
        { status: 401 }
      );
    }

    // Obtener áreas de negocio del usuario
    const areasResult = await pool.request()
      .input('usuarioId', sql.Int, usuario.ID)
      .query(`
        SELECT AreaNegocio
        FROM [CatalogoDatos].[UsuariosAreasNegocio]
        WHERE UsuarioID = @usuarioId
        ORDER BY AreaNegocio
      `);

    const areasNegocio = areasResult.recordset.map(r => r.AreaNegocio);

    // Crear token JWT con información del usuario
    const token = await new SignJWT({ 
      username: usuario.Usuario,
      userId: usuario.ID,
      nombre: usuario.Nombre,
      email: usuario.Email,
      role: usuario.Rol, // Usar Rol de la base de datos
      areasNegocio
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(SECRET_KEY);

    // Crear respuesta con cookie
    const response = NextResponse.json({
      success: true,
      user: { 
        username: usuario.Usuario,
        userId: usuario.ID,
        nombre: usuario.Nombre,
        email: usuario.Email,
        role: usuario.EsAdmin ? 'admin' : 'user',
        areasNegocio
      }
    });

    // Establecer cookie con el token
    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 8 // 8 horas
    });

    return response;
  } catch (error) {
    console.error('Error en login:', error);
    return NextResponse.json(
      { error: 'Error al procesar la solicitud' },
      { status: 500 }
    );
  }
}
