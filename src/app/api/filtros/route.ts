import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import { jwtVerify } from 'jose';
import sql from 'mssql';

// Función para obtener el usuario y sus áreas de negocio del JWT
async function obtenerUsuario(request: NextRequest) {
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
          ...payload,
          role: user.Rol,
          areasNegocio: user.AreasNegocio ? user.AreasNegocio.split(',') : []
        };
      }
    }
    
    return payload;
  } catch (error) {
    console.error('Error obteniendo usuario:', error);
    return null;
  }
}

// GET - Obtener filtros disponibles (con seguridad por área de negocio)
export async function GET(request: NextRequest) {
  try {
    const usuario = await obtenerUsuario(request);
    const esAdmin = usuario?.role === 'Administrador';
    const areasUsuario = (usuario as any)?.areasNegocio || [];
    
    const pool = await getConnection();
    
    // Construir filtro de seguridad para las áreas
    let areaSecurityFilter = '';
    const requestEsquemas = pool.request();
    const requestTipos = pool.request();
    const requestAreas = pool.request();
    
    if (!esAdmin && areasUsuario.length > 0) {
      const areaConditions = areasUsuario.map((area: string, index: number) => {
        requestEsquemas.input(`area${index}`, sql.NVarChar(100), area);
        requestTipos.input(`area${index}`, sql.NVarChar(100), area);
        requestAreas.input(`area${index}`, sql.NVarChar(100), area);
        return `AreaNegocio = @area${index}`;
      }).join(' OR ');
      
      areaSecurityFilter = ` WHERE (${areaConditions} OR AreaNegocio = 'Todos' OR AreaNegocio IS NULL)`;
    }
    
    const [esquemasResult, categoriasResult, tiposTablaResult, areasNegocioResult] = await Promise.all([
      requestEsquemas.query(`
        SELECT DISTINCT Esquema 
        FROM [CatalogoDatos].[CatalogoTablas]
        ${areaSecurityFilter}
        ORDER BY Esquema
      `),
      pool.request().query(`
        SELECT Nombre as Categoria
        FROM [CatalogoDatos].[CatalogoCategorias]
        ORDER BY Nombre
      `),
      requestTipos.query(`
        SELECT DISTINCT TipoTabla 
        FROM [CatalogoDatos].[CatalogoTablas]
        ${areaSecurityFilter ? areaSecurityFilter + ' AND' : 'WHERE'} TipoTabla IS NOT NULL 
        ORDER BY TipoTabla
      `),
      // Áreas de negocio: admin ve todas, usuario solo ve las suyas + 'Todos'
      esAdmin 
        ? pool.request().query(`
            SELECT Nombre as AreaNegocio
            FROM [CatalogoDatos].[CatalogoAreasNegocio]
            ORDER BY Nombre
          `)
        : requestAreas.query(`
            SELECT Nombre as AreaNegocio
            FROM [CatalogoDatos].[CatalogoAreasNegocio]
            WHERE ${areasUsuario.map((area: string, index: number) => `Nombre = @area${index}`).join(' OR ')}
               OR Nombre = 'Todos'
            ORDER BY Nombre
          `)
    ]);

    return NextResponse.json({
      esquemas: esquemasResult.recordset.map(r => r.Esquema),
      categorias: categoriasResult.recordset.map(r => r.Categoria),
      tiposTabla: tiposTablaResult.recordset.map(r => r.TipoTabla),
      areasNegocio: areasNegocioResult.recordset.map(r => r.AreaNegocio)
    });
  } catch (error) {
    console.error('Error al obtener filtros:', error);
    return NextResponse.json({ error: 'Error al obtener filtros' }, { status: 500 });
  }
}
