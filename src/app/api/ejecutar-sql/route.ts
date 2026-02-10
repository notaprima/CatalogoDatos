import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';
import sql from 'mssql';
import { jwtVerify } from 'jose';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'catalogo-datos-secret-key-change-in-production'
);

// Obtener información del usuario del token
async function obtenerUsuario(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return {
      username: payload.username as string,
      role: payload.role as string,
      areasNegocio: (payload.areasNegocio as string[]) || []
    };
  } catch {
    return null;
  }
}

// Función para extraer nombres de tablas del SQL
function extraerNombresTablas(consultaSQL: string): string[] {
  const tablas: Set<string> = new Set();
  
  console.log('🔍 SQL Original:', consultaSQL);
  
  // Normalizar SQL: eliminar comentarios y saltos de línea
  let sqlLimpio = consultaSQL
    .replace(/--[^\n]*/g, '') // Comentarios de línea
    .replace(/\/\*[\s\S]*?\*\//g, '') // Comentarios de bloque
    .replace(/\s+/g, ' ') // Normalizar espacios
    .trim();

  console.log('🧹 SQL Limpio:', sqlLimpio);

  // Buscar primero tablas con esquema (schema.tabla) para evitar capturas parciales
  const patronConEsquema = /(?:FROM|JOIN|INTO|UPDATE|DELETE\s+FROM)\s+\[?(\w+)\]?\.\[?(\w+)\]?(?:\s+(?:AS\s+)?(\w+))?\b/gi;
  let match;
  
  const tablasConEsquemaEncontradas: string[] = [];
  const aliasesEncontrados: string[] = [];
  
  while ((match = patronConEsquema.exec(sqlLimpio)) !== null) {
    const esquemaTabla = `${match[1]}.${match[2]}`;
    const alias = match[3]; // Capturar alias si existe
    
    console.log('✅ Encontrado con esquema:', esquemaTabla, '| Esquema:', match[1], '| Tabla:', match[2], '| Alias:', alias || 'ninguno');
    tablas.add(esquemaTabla);
    tablasConEsquemaEncontradas.push(match[1], match[2]); // Guardar partes para evitar capturas duplicadas
    
    if (alias) {
      aliasesEncontrados.push(alias); // Guardar alias para no confundirlo con tabla
    }
  }

  // Buscar tablas sin esquema, pero excluir las que ya fueron capturadas como parte de esquema.tabla
  // Usar \b para asegurar que capturamos palabras completas, no fragmentos
  const patronSinEsquema = /(?:FROM|JOIN|INTO|UPDATE|DELETE\s+FROM)\s+\[?(\w+)\]?\b(?!\s*\.)(?:\s+(?:AS\s+)?(\w+))?/gi;
  while ((match = patronSinEsquema.exec(sqlLimpio)) !== null) {
    const palabra = match[1];
    const alias = match[2];
    const palabraUpper = palabra.toUpperCase();
    
    console.log('🔎 Candidato sin esquema:', palabra, '| Alias:', alias || 'ninguno', '| Ya capturado?:', tablasConEsquemaEncontradas.includes(palabra));
    
    // No agregar si es una palabra clave SQL, un alias, o si ya fue capturada como parte de esquema.tabla
    if (!['SELECT', 'WHERE', 'GROUP', 'ORDER', 'HAVING', 'AS', 'ON', 'AND', 'OR'].includes(palabraUpper) &&
        !tablasConEsquemaEncontradas.includes(palabra) &&
        !aliasesEncontrados.includes(palabra)) {
      console.log('✅ Agregado sin esquema:', palabra);
      tablas.add(palabra);
      if (alias) {
        aliasesEncontrados.push(alias);
      }
    } else {
      console.log('❌ Rechazado:', palabra, '| Razón:', aliasesEncontrados.includes(palabra) ? 'Es alias' : 'Ya capturado o palabra clave');
    }
  }

  const resultado = Array.from(tablas);
  console.log('📊 Tablas finales extraídas:', resultado);
  return resultado;
}

// Función para validar que la consulta sea solo SELECT
function validarConsultaSoloLectura(consultaSQL: string): { valida: boolean; error?: string } {
  const consultaNormalizada = consultaSQL.trim().toUpperCase();
  
  // Lista de palabras clave prohibidas que indican operaciones de escritura
  const palabrasProhibidas = [
    'INSERT',
    'UPDATE',
    'DELETE',
    'DROP',
    'CREATE',
    'ALTER',
    'TRUNCATE',
    'GRANT',
    'REVOKE',
    'EXEC',
    'EXECUTE',
    'MERGE',
    'BULK',
    'BACKUP',
    'RESTORE'
  ];

  // Verificar si contiene alguna palabra prohibida
  for (const palabra of palabrasProhibidas) {
    // Buscar la palabra como palabra completa (no como parte de otra palabra)
    const regex = new RegExp(`\\b${palabra}\\b`, 'i');
    if (regex.test(consultaSQL)) {
      return {
        valida: false,
        error: `La consulta contiene la operación prohibida: ${palabra}. Solo se permiten consultas SELECT.`
      };
    }
  }

  // Verificar que comience con SELECT o WITH (para CTEs)
  if (!consultaNormalizada.startsWith('SELECT') && 
      !consultaNormalizada.startsWith('WITH') &&
      !consultaNormalizada.startsWith('--') && // Permitir comentarios al inicio
      !consultaNormalizada.startsWith('/*')) {  // Permitir comentarios de bloque
    
    // Buscar el primer SELECT después de comentarios
    const sinComentarios = consultaSQL.replace(/^(\s*--.*\n|\s*\/\*[\s\S]*?\*\/\s*)*/g, '').trim().toUpperCase();
    
    if (!sinComentarios.startsWith('SELECT') && !sinComentarios.startsWith('WITH')) {
      return {
        valida: false,
        error: 'Solo se permiten consultas SELECT o WITH (CTE). La consulta debe comenzar con SELECT o WITH.'
      };
    }
  }

  return { valida: true };
}

// POST - Ejecutar consulta SQL
export async function POST(request: NextRequest) {
  try {
    const { sql: consultaSQL } = await request.json();

    if (!consultaSQL || consultaSQL.trim().length === 0) {
      return NextResponse.json(
        { error: 'La consulta SQL es requerida' },
        { status: 400 }
      );
    }

    // Obtener usuario autenticado
    const usuario = await obtenerUsuario(request);
    if (!usuario) {
      return NextResponse.json(
        { error: 'No autenticado. Inicia sesión para ejecutar consultas.' },
        { status: 401 }
      );
    }

    // Validar que sea solo consulta de lectura
    const validacion = validarConsultaSoloLectura(consultaSQL);
    if (!validacion.valida) {
      return NextResponse.json(
        { error: validacion.error },
        { status: 403 }
      );
    }

    // ⚠️ SEGURIDAD: Validar permisos sobre las tablas
    if (usuario.role !== 'Administrador') {
      // Extraer nombres de tablas del SQL
      const tablasEnSQL = extraerNombresTablas(consultaSQL);
      
      if (tablasEnSQL.length === 0) {
        return NextResponse.json(
          { error: 'No se pudieron identificar las tablas en la consulta. Por seguridad, la consulta no puede ejecutarse.' },
          { status: 403 }
        );
      }

      // Conectar a la base de datos para verificar permisos
      const pool = await getConnection();
      
      // Construir consulta para buscar tablas considerando esquema.tabla o solo tabla
      const checkRequest = pool.request();
      
      // Preparar condiciones de búsqueda para cada tabla
      const condiciones: string[] = [];
      tablasEnSQL.forEach((nombreCompleto, i) => {
        const partes = nombreCompleto.split('.');
        
        if (partes.length === 2) {
          // Formato: esquema.tabla - buscar por ambos
          const esquema = partes[0];
          const tabla = partes[1];
          checkRequest.input(`esquema${i}`, sql.NVarChar(200), esquema);
          checkRequest.input(`tabla${i}`, sql.NVarChar(200), tabla);
          condiciones.push(`(LOWER(Esquema) = LOWER(@esquema${i}) AND LOWER(Nombre) = LOWER(@tabla${i}))`);
        } else {
          // Formato: solo tabla - buscar solo por nombre
          checkRequest.input(`tabla${i}`, sql.NVarChar(200), nombreCompleto);
          condiciones.push(`LOWER(Nombre) = LOWER(@tabla${i})`);
        }
      });

      const resultadoPermisos = await checkRequest.query(`
        SELECT Nombre, Esquema, AreaNegocio
        FROM [CatalogoDatos].[CatalogoTablas]
        WHERE ${condiciones.join(' OR ')}
      `);

      console.log('🔍 Tablas extraídas del SQL:', tablasEnSQL);
      console.log('📋 Tablas encontradas en catálogo:', resultadoPermisos.recordset);
      console.log('👤 Usuario:', usuario.username, '- Áreas:', usuario.areasNegocio);

      // Verificar que todas las tablas existen en el catálogo
      if (resultadoPermisos.recordset.length !== tablasEnSQL.length) {
        // Crear mapa de tablas encontradas con esquema.tabla
        const tablasEncontradasMap = new Set(
          resultadoPermisos.recordset.map((t: any) => `${t.Esquema.toLowerCase()}.${t.Nombre.toLowerCase()}`)
        );
        
        const tablasNoEncontradas = tablasEnSQL.filter(nombreCompleto => {
          const partes = nombreCompleto.split('.');
          if (partes.length === 2) {
            // Buscar exactamente esquema.tabla
            return !tablasEncontradasMap.has(`${partes[0].toLowerCase()}.${partes[1].toLowerCase()}`);
          } else {
            // Buscar cualquier tabla con ese nombre
            return !resultadoPermisos.recordset.some((t: any) => 
              t.Nombre.toLowerCase() === nombreCompleto.toLowerCase()
            );
          }
        });
        
        console.error('❌ Tablas no encontradas en catálogo:', tablasNoEncontradas);
        
        return NextResponse.json(
          { 
            error: `⛔ ACCESO DENEGADO: Las siguientes tablas NO existen en el catálogo:\n${tablasNoEncontradas.join(', ')}\n\nAsegúrate de que estas tablas estén registradas en el catálogo de datos.` 
          },
          { status: 403 }
        );
      }

      // Verificar permisos por área de negocio
      const tablasNoPermitidas: string[] = [];
      
      for (const tabla of resultadoPermisos.recordset) {
        const areaNegocio = tabla.AreaNegocio;
        
        console.log(`🔐 Verificando tabla ${tabla.Esquema}.${tabla.Nombre} - Área: ${areaNegocio || 'Sin área'}`);
        
        // Verificar si el usuario tiene acceso
        const tieneAcceso = 
          !areaNegocio || // Tablas sin área asignada
          areaNegocio === 'Todos' || // Tablas públicas
          usuario.areasNegocio.some(area => area.toLowerCase() === areaNegocio.toLowerCase()); // Comparación case-insensitive
        
        console.log(`   ${tieneAcceso ? '✅ ACCESO PERMITIDO' : '❌ ACCESO DENEGADO'}`);
        
        if (!tieneAcceso) {
          tablasNoPermitidas.push(`${tabla.Esquema}.${tabla.Nombre} (Área requerida: ${areaNegocio})`);
        }
      }

      if (tablasNoPermitidas.length > 0) {
        return NextResponse.json(
          { 
            error: `⛔ ACCESO DENEGADO: No tienes permisos para consultar las siguientes tablas:\n\n${tablasNoPermitidas.join('\n')}\n\nTus áreas de negocio autorizadas: ${usuario.areasNegocio.join(', ') || 'Ninguna'}` 
          },
          { status: 403 }
        );
      }

      console.log('✅ Todas las tablas están autorizadas');
    }

    // Conectar a la base de datos
    const pool = await getConnection();

    // Ejecutar la consulta
    const sqlRequest = pool.request();
    const resultado = await sqlRequest.query(consultaSQL);

    // Procesar los resultados
    const filas = resultado.recordset || [];
    const columnas = filas.length > 0 ? Object.keys(filas[0]) : [];

    return NextResponse.json({
      columnas,
      filas,
      totalFilas: filas.length
    });

  } catch (error: any) {
    console.error('Error ejecutando SQL:', error);

    // Manejar diferentes tipos de errores
    let mensajeError = 'Error ejecutando la consulta SQL';
    
    if (error.message) {
      mensajeError = error.message;
    }

    if (error.code === 'ETIMEOUT') {
      mensajeError = 'La consulta excedió el tiempo límite de 30 segundos';
    }

    if (error.number) {
      // Errores específicos de SQL Server
      switch (error.number) {
        case 207:
          mensajeError = 'Nombre de columna inválido en la consulta';
          break;
        case 208:
          mensajeError = 'Nombre de tabla u objeto inválido';
          break;
        case 156:
          mensajeError = 'Error de sintaxis SQL cerca de una palabra clave';
          break;
        case 102:
          mensajeError = 'Error de sintaxis SQL';
          break;
        default:
          mensajeError = `Error SQL ${error.number}: ${error.message}`;
      }
    }

    return NextResponse.json(
      { error: mensajeError },
      { status: 500 }
    );
  }
}
