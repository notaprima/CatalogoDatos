import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import sql from 'mssql';
import { jwtVerify } from 'jose';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'catalogo-datos-secret-key-change-in-production'
);

// Verificar que el usuario es admin
async function verificarAdmin(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return false;
  
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload.role === 'Administrador';
  } catch {
    return false;
  }
}

// GET - Obtener todos los usuarios con sus áreas de negocio
export async function GET(request: NextRequest) {
  try {
    const esAdminUsuarioActual = await verificarAdmin(request);
    if (!esAdminUsuarioActual) {
      return NextResponse.json(
        { error: 'Acceso denegado. Solo administradores.' },
        { status: 403 }
      );
    }

    const pool = await getConnection();

    const result = await pool.request().query(`
      SELECT 
        u.ID,
        u.Usuario,
        u.Nombre,
        u.Email,
        u.Rol,
        u.EsAdmin,
        u.Activo,
        u.FechaCreacion,
        STRING_AGG(uan.AreaNegocio, ', ') as AreasNegocio
      FROM [CatalogoDatos].[Usuarios] u
      LEFT JOIN [CatalogoDatos].[UsuariosAreasNegocio] uan ON u.ID = uan.UsuarioID
      GROUP BY u.ID, u.Usuario, u.Nombre, u.Email, u.Rol, u.EsAdmin, u.Activo, u.FechaCreacion
      ORDER BY u.Usuario
    `);

    return NextResponse.json(result.recordset);

  } catch (error: any) {
    console.error('Error obteniendo usuarios:', error);
    return NextResponse.json(
      { error: 'Error obteniendo usuarios' },
      { status: 500 }
    );
  }
}

// POST - Crear nuevo usuario
export async function POST(request: NextRequest) {
  try {
    const esAdminUsuarioActual = await verificarAdmin(request);
    if (!esAdminUsuarioActual) {
      return NextResponse.json(
        { error: 'Acceso denegado. Solo administradores.' },
        { status: 403 }
      );
    }

    const { usuario, password, nombre, email, rol, areasNegocio } = await request.json();

    if (!usuario || !nombre || !password) {
      return NextResponse.json(
        { error: 'Usuario, nombre y contraseña son requeridos' },
        { status: 400 }
      );
    }

    const rolValido = rol || 'Lector';
    const esAdminBit = rolValido === 'Administrador' ? 1 : 0;

    const pool = await getConnection();
    const transaction = pool.transaction();

    try {
      await transaction.begin();

      // Insertar usuario
      const resultUsuario = await transaction.request()
        .input('usuario', sql.NVarChar(100), usuario)
        .input('password', sql.NVarChar(255), password)
        .input('nombre', sql.NVarChar(200), nombre)
        .input('email', sql.NVarChar(200), email || null)
        .input('rol', sql.NVarChar(50), rolValido)
        .input('esAdmin', sql.Bit, esAdminBit)
        .query(`
          INSERT INTO [CatalogoDatos].[Usuarios] (Usuario, Password, Nombre, Email, Rol, EsAdmin, Activo)
          VALUES (@usuario, @password, @nombre, @email, @rol, @esAdmin, 1);
          
          SELECT SCOPE_IDENTITY() AS ID;
        `);

      const usuarioId = resultUsuario.recordset[0].ID;

      // Insertar áreas de negocio
      if (areasNegocio && areasNegocio.length > 0) {
        for (const area of areasNegocio) {
          await transaction.request()
            .input('usuarioId', sql.Int, usuarioId)
            .input('areaNegocio', sql.NVarChar(200), area)
            .query(`
              INSERT INTO [CatalogoDatos].[UsuariosAreasNegocio] (UsuarioID, AreaNegocio)
              VALUES (@usuarioId, @areaNegocio)
            `);
        }
      }

      await transaction.commit();

      return NextResponse.json({
        id: usuarioId,
        message: 'Usuario creado exitosamente'
      });

    } catch (error) {
      await transaction.rollback();
      throw error;
    }

  } catch (error: any) {
    console.error('Error creando usuario:', error);
    
    if (error.number === 2627) { // Violación de constraint UNIQUE
      return NextResponse.json(
        { error: 'El usuario ya existe' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Error creando el usuario' },
      { status: 500 }
    );
  }
}

// PUT - Actualizar usuario
export async function PUT(request: NextRequest) {
  try {
    const esAdminUsuarioActual = await verificarAdmin(request);
    if (!esAdminUsuarioActual) {
      return NextResponse.json(
        { error: 'Acceso denegado. Solo administradores.' },
        { status: 403 }
      );
    }

    const { id, usuario, password, nombre, email, rol, activo, areasNegocio } = await request.json();

    if (!id || !usuario || !nombre) {
      return NextResponse.json(
        { error: 'ID, usuario y nombre son requeridos' },
        { status: 400 }
      );
    }

    const rolValido = rol || 'Lector';
    const esAdminBit = rolValido === 'Administrador' ? 1 : 0;

    const pool = await getConnection();
    const transaction = pool.transaction();

    try {
      await transaction.begin();

      // Actualizar usuario
      const updateRequest = transaction.request()
        .input('id', sql.Int, id)
        .input('usuario', sql.NVarChar(100), usuario)
        .input('nombre', sql.NVarChar(200), nombre)
        .input('email', sql.NVarChar(200), email || null)
        .input('rol', sql.NVarChar(50), rolValido)
        .input('esAdmin', sql.Bit, esAdminBit)
        .input('activo', sql.Bit, activo ? 1 : 0);

      let updateQuery = `
        UPDATE [CatalogoDatos].[Usuarios]
        SET 
          Usuario = @usuario,
          Nombre = @nombre,
          Email = @email,
          Rol = @rol,
          EsAdmin = @esAdmin,
          Activo = @activo,
          FechaModificacion = GETDATE()`;

      // Si se proporciona contraseña, actualizarla
      if (password && password.trim() !== '') {
        updateRequest.input('password', sql.NVarChar(255), password);
        updateQuery += `,
          Password = @password`;
      }

      updateQuery += `
        WHERE ID = @id`;

      await updateRequest.query(updateQuery);

      // Eliminar áreas de negocio existentes
      await transaction.request()
        .input('usuarioId', sql.Int, id)
        .query(`
          DELETE FROM [CatalogoDatos].[UsuariosAreasNegocio]
          WHERE UsuarioID = @usuarioId
        `);

      // Insertar nuevas áreas de negocio
      if (areasNegocio && areasNegocio.length > 0) {
        for (const area of areasNegocio) {
          await transaction.request()
            .input('usuarioId', sql.Int, id)
            .input('areaNegocio', sql.NVarChar(200), area)
            .query(`
              INSERT INTO [CatalogoDatos].[UsuariosAreasNegocio] (UsuarioID, AreaNegocio)
              VALUES (@usuarioId, @areaNegocio)
            `);
        }
      }

      await transaction.commit();

      return NextResponse.json({
        message: 'Usuario actualizado exitosamente'
      });

    } catch (error) {
      await transaction.rollback();
      throw error;
    }

  } catch (error: any) {
    console.error('Error actualizando usuario:', error);
    return NextResponse.json(
      { error: 'Error actualizando el usuario' },
      { status: 500 }
    );
  }
}

// DELETE - Eliminar usuario
export async function DELETE(request: NextRequest) {
  try {
    const esAdminUsuarioActual = await verificarAdmin(request);
    if (!esAdminUsuarioActual) {
      return NextResponse.json(
        { error: 'Acceso denegado. Solo administradores.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'El ID del usuario es requerido' },
        { status: 400 }
      );
    }

    const pool = await getConnection();

    await pool.request()
      .input('id', sql.Int, parseInt(id))
      .query(`
        DELETE FROM [CatalogoDatos].[Usuarios]
        WHERE ID = @id AND Usuario != 'admin'
      `);

    return NextResponse.json({
      message: 'Usuario eliminado exitosamente'
    });

  } catch (error: any) {
    console.error('Error eliminando usuario:', error);
    return NextResponse.json(
      { error: 'Error eliminando el usuario' },
      { status: 500 }
    );
  }
}
