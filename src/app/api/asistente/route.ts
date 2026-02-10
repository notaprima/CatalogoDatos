import { NextRequest, NextResponse } from 'next/server';
import { AzureOpenAI } from 'openai';
import { getConnection } from '@/lib/db';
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

// POST - Consulta al asistente de IA (con filtro de seguridad por área de negocio)
export async function POST(request: NextRequest) {
  try {
    const { pregunta } = await request.json();

    if (!pregunta || pregunta.trim().length === 0) {
      return NextResponse.json(
        { error: 'La pregunta es requerida' },
        { status: 400 }
      );
    }

    // Obtener usuario y verificar permisos
    const usuario = await obtenerUsuario(request);
    const esAdmin = usuario?.role === 'Administrador';
    const areasUsuario = usuario?.areasNegocio || [];

    // Configurar Azure OpenAI
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT || '';
    const apiKey = process.env.AZURE_OPENAI_KEY || '';
    const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-chat-2';
    const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-12-01-preview';

    console.log('🔒 Usuario:', usuario?.email, '| Admin:', esAdmin, '| Áreas:', areasUsuario);

    if (!endpoint || !apiKey) {
      return NextResponse.json(
        { 
          error: 'Configuración de Azure OpenAI incompleta',
          details: `Endpoint: ${endpoint ? 'OK' : 'FALTA'}, API Key: ${apiKey ? 'OK' : 'FALTA'}`
        },
        { status: 500 }
      );
    }

    const client = new AzureOpenAI({
      apiVersion,
      endpoint,
      apiKey,
    });

    // Obtener el contexto del catálogo con filtro de seguridad
    const pool = await getConnection();
    
    // Construir filtro de seguridad
    const requestTablas = pool.request();
    const requestColumnas = pool.request();
    let securityFilter = '';
    
    if (!esAdmin && areasUsuario.length > 0) {
      const areaConditions = areasUsuario.map((area: string, index: number) => {
        requestTablas.input(`area${index}`, sql.NVarChar(100), area);
        requestColumnas.input(`area${index}`, sql.NVarChar(100), area);
        return `t.AreaNegocio = @area${index}`;
      }).join(' OR ');
      
      securityFilter = ` WHERE (${areaConditions} OR t.AreaNegocio = 'Todos' OR t.AreaNegocio IS NULL)`;
    }
    
    // Obtener todas las tablas con sus descripciones (filtradas)
    const tablasResult = await requestTablas.query(`
      SELECT 
        t.Esquema,
        t.Nombre,
        t.Descripcion,
        t.Explicacion,
        t.Categoria,
        t.TipoTabla,
        t.AreaNegocio,
        COUNT(c.Id) as NumColumnas
      FROM [CatalogoDatos].[CatalogoTablas] t
      LEFT JOIN [CatalogoDatos].[CatalogoColumnas] c ON t.Id = c.TablaId
      ${securityFilter}
      GROUP BY t.Esquema, t.Nombre, t.Descripcion, t.Explicacion, t.Categoria, t.TipoTabla, t.AreaNegocio
      ORDER BY t.Esquema, t.Nombre
    `);

    console.log('📊 Tablas disponibles para el usuario:', tablasResult.recordset.length);

    // Obtener resumen de columnas más relevantes (filtradas)
    const columnasResult = await requestColumnas.query(`
      SELECT TOP 200
        t.Esquema,
        t.Nombre as NombreTabla,
        c.Nombre as NombreColumna,
        c.TipoDato,
        c.Descripcion,
        c.EsPrimaryKey
      FROM [CatalogoDatos].[CatalogoColumnas] c
      INNER JOIN [CatalogoDatos].[CatalogoTablas] t ON c.TablaId = t.Id
      ${securityFilter ? securityFilter + ' AND' : 'WHERE'} (c.EsPrimaryKey = 1 OR c.Descripcion IS NOT NULL)
      ORDER BY t.Esquema, t.Nombre, c.EsPrimaryKey DESC
    `);

    // Construir el contexto del catálogo
    let contexto = '=== CATÁLOGO DE DATOS DEL DATA WAREHOUSE ===\n\n';
    contexto += `Total de tablas: ${tablasResult.recordset.length}\n\n`;
    
    contexto += '=== TABLAS DISPONIBLES ===\n';
    tablasResult.recordset.forEach((tabla: any) => {
      contexto += `\n[${tabla.Esquema}.${tabla.Nombre}]\n`;
      if (tabla.Categoria) contexto += `Categoría: ${tabla.Categoria}\n`;
      if (tabla.TipoTabla) contexto += `Tipo: ${tabla.TipoTabla}\n`;
      if (tabla.AreaNegocio) contexto += `Área de Negocio: ${tabla.AreaNegocio}\n`;
      if (tabla.Descripcion) contexto += `Descripción: ${tabla.Descripcion}\n`;
      if (tabla.Explicacion) contexto += `Detalle: ${tabla.Explicacion}\n`;
      contexto += `Número de columnas: ${tabla.NumColumnas}\n`;
    });

    contexto += '\n\n=== COLUMNAS PRINCIPALES ===\n';
    const columnasPorTabla = new Map<string, any[]>();
    columnasResult.recordset.forEach((col: any) => {
      const key = `${col.Esquema}.${col.NombreTabla}`;
      if (!columnasPorTabla.has(key)) {
        columnasPorTabla.set(key, []);
      }
      columnasPorTabla.get(key)?.push(col);
    });

    columnasPorTabla.forEach((columnas, tabla) => {
      contexto += `\n[${tabla}]\n`;
      columnas.forEach((col: any) => {
        contexto += `  - ${col.NombreColumna} (${col.TipoDato})`;
        if (col.EsPrimaryKey) contexto += ' [PK]';
        if (col.Descripcion) contexto += `: ${col.Descripcion}`;
        contexto += '\n';
      });
    });

    // Llamar a Azure OpenAI
    console.log('Llamando a Azure OpenAI con deployment:', deployment);
    
    try {
      const response = await client.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `Eres un asistente experto en SQL Server y Data Warehouse. Ayudas a usuarios a consultar datos del catálogo.

CONTEXTO DEL CATÁLOGO:
${contexto}

🔒 SEGURIDAD: El usuario solo tiene acceso a las tablas listadas arriba. NO proporciones SQL para otras tablas.

INSTRUCCIONES IMPORTANTES:

1. Cuando generes una consulta SQL:
   - Primero explica brevemente qué hace la consulta
   - Luego devuelve el SQL en un bloque markdown:
   
   \`\`\`sql
   SELECT columna1, columna2
   FROM [esquema].[tabla]
   WHERE condicion
   \`\`\`

2. Genera SQL válido para SQL Server:
   - Usa SOLO las tablas disponibles en el contexto arriba
   - Incluye el esquema completo: [esquema].[tabla]
   - Usa sintaxis correcta de SQL Server
   - Formatea el SQL con saltos de línea para legibilidad

3. Al mencionar tablas en el texto:
   - Usa este formato: **[esquema].[tabla]**
   - Destaca los nombres en negrita

4. Para preguntas generales sobre el catálogo:
   - Responde en español de forma concisa
   - Lista tablas como: **[esquema].[nombre]**
   
5. Si una tabla no existe en el contexto, informa que no está disponible.

Responde de forma clara y genera SQL ejecutable cuando se solicite.`
          },
          {
            role: 'user',
            content: pregunta
          }
        ],
        max_completion_tokens: 2000,
        model: deployment
      });

      console.log('Respuesta recibida de Azure OpenAI');

      const respuestaCompleta = response.choices[0].message.content || '';
      console.log('📄 Respuesta completa del AI:', respuestaCompleta.substring(0, 200) + '...');
      
      // Extraer SQL - intentar múltiples formatos
      let respuesta = respuestaCompleta;
      let sqlGenerado = null;
      
      // Primero intentar con formato SQL:
      let sqlMatch = respuestaCompleta.match(/SQL:([\s\S]+?)(?:\n\n|```|$)/);
      if (sqlMatch) {
        sqlGenerado = sqlMatch[1].trim();
        console.log('✅ SQL extraído (formato SQL:):', sqlGenerado.substring(0, 100) + '...');;
        // No remover del texto, dejar ambos formatos
      } 
      
      // Si no encontró con SQL:, intentar con ```sql
      if (!sqlGenerado) {
        sqlMatch = respuestaCompleta.match(/```sql\s*\n([\s\S]*?)```/);
        if (sqlMatch) {
          sqlGenerado = sqlMatch[1].trim();
          console.log('✅ SQL extraído (formato ```sql):', sqlGenerado.substring(0, 100) + '...');
        }
      }
      
      if (!sqlGenerado) {
        console.log('❌ No se encontró SQL en ningún formato');
      }

      return NextResponse.json({
        pregunta,
        respuesta,
        sqlGenerado,
        timestamp: new Date().toISOString()
      });
    } catch (aiError: any) {
      console.error('Error de Azure OpenAI:', aiError);
      
      let errorMessage = 'Error al consultar Azure OpenAI';
      let errorDetails = aiError.message || 'Error desconocido';
      
      if (aiError.code === 'ENOTFOUND' || aiError.code === 'ETIMEDOUT') {
        errorDetails = 'No se pudo conectar con Azure OpenAI. Verifica tu conexión de red o VPN.';
      } else if (aiError.status === 401) {
        errorDetails = 'API Key de Azure OpenAI no válida o expirada.';
      } else if (aiError.status === 404) {
        errorDetails = `Deployment '${deployment}' no encontrado en Azure OpenAI.`;
      } else if (aiError.status === 429) {
        errorDetails = 'Límite de peticiones excedido. Intenta de nuevo en unos momentos.';
      }
      
      return NextResponse.json(
        { 
          error: errorMessage,
          details: errorDetails,
          code: aiError.code || aiError.status
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error('Error al consultar Azure OpenAI:', error);
    return NextResponse.json(
      { 
        error: 'Error al procesar la consulta',
        details: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    );
  }
}
