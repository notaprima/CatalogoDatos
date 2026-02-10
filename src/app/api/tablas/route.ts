import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import { Tabla } from '@/types';
import { jwtVerify } from 'jose';
import sql from 'mssql';

// Tipo para el payload del JWT extendido
interface UserPayload {
  email?: string;
  role?: string;
  areasNegocio?: string[];
  [key: string]: any;
}

// Función para obtener el usuario y sus áreas de negocio del JWT
async function obtenerUsuario(request: NextRequest): Promise<UserPayload | null> {
  try {
    const token = request.cookies.get('auth-token')?.value;
    if (!token) return null;

    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    
    // Obtener áreas de negocio del usuario
    if (payload.email) {
      const pool = await getConnection();
      const result = await pool.request()
        .input('email', sql.NVarChar(255), payload.email as string)
        .query(`
          SELECT u.ID, u.Usuario, u.Email, u.Rol, 
                 STRING_AGG(uan.AreaNegocio, ',') as AreasNegocio
          FROM [CatalogoDatos].[Usuarios] u
          LEFT JOIN [CatalogoDatos].[UsuariosAreasNegocio] uan ON u.ID = uan.UsuarioID
          WHERE u.Email = @email AND u.Activo = 1
          GROUP BY u.ID, u.Usuario, u.Email, u.Rol
        `);
      
      if (result.recordset.length > 0) {
        const user = result.recordset[0];
        return {
          email: payload.email as string,
          role: user.Rol,
          areasNegocio: user.AreasNegocio ? user.AreasNegocio.split(',') : []
        };
      }
    }
    
    return payload as UserPayload;
  } catch (error) {
    console.error('Error obteniendo usuario:', error);
    return null;
  }
}

// GET - Obtener todas las tablas o buscar (con filtro de seguridad por área de negocio)
export async function GET(request: NextRequest) {
  try {
    const usuario = await obtenerUsuario(request);
    const esAdmin = usuario?.role === 'Administrador';
    const areasUsuario = (usuario as any)?.areasNegocio || [];
    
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
    
    // SEGURIDAD: Filtrar por áreas de negocio del usuario (excepto admin)
    if (!esAdmin && areasUsuario.length > 0) {
      // Usuario solo ve: sus áreas asignadas + tablas marcadas como 'Todos' + tablas sin área (NULL)
      const areaConditions = areasUsuario.map((area: string, index: number) => {
        request_db.input(`area${index}`, sql.NVarChar(100), area);
        return `AreaNegocio = @area${index}`;
      }).join(' OR ');
      
      query += ` AND (${areaConditions} OR AreaNegocio = 'Todos' OR AreaNegocio IS NULL)`;
    }
    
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
    
    console.log('🔒 Usuario:', usuario?.email, '| Admin:', esAdmin, '| Áreas:', areasUsuario);
    
    const result = await request_db.query(query);
    
    console.log('📊 Tablas retornadas:', result.recordset.length);
    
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
