import { NextRequest, NextResponse } from 'next/server';
import { AzureOpenAI } from 'openai';
import { getConnection } from '@/lib/db';

// POST - Consulta al asistente de IA
export async function POST(request: NextRequest) {
  try {
    const { pregunta } = await request.json();

    if (!pregunta || pregunta.trim().length === 0) {
      return NextResponse.json(
        { error: 'La pregunta es requerida' },
        { status: 400 }
      );
    }

    // Configurar Azure OpenAI
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT || '';
    const apiKey = process.env.AZURE_OPENAI_KEY || '';
    const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-chat-2';
    const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-12-01-preview';

    console.log('Azure OpenAI Config:', {
      endpoint: endpoint ? 'SET' : 'MISSING',
      apiKey: apiKey ? 'SET' : 'MISSING',
      deployment,
      apiVersion
    });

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

    // Obtener el contexto del catálogo
    const pool = await getConnection();
    
    // Obtener todas las tablas con sus descripciones
    const tablasResult = await pool.request().query(`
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
      GROUP BY t.Esquema, t.Nombre, t.Descripcion, t.Explicacion, t.Categoria, t.TipoTabla, t.AreaNegocio
      ORDER BY t.Esquema, t.Nombre
    `);

    // Obtener resumen de columnas más relevantes
    const columnasResult = await pool.request().query(`
      SELECT TOP 200
        t.Esquema,
        t.Nombre as NombreTabla,
        c.Nombre as NombreColumna,
        c.TipoDato,
        c.Descripcion,
        c.EsPrimaryKey
      FROM [CatalogoDatos].[CatalogoColumnas] c
      INNER JOIN [CatalogoDatos].[CatalogoTablas] t ON c.TablaId = t.Id
      WHERE c.EsPrimaryKey = 1 OR c.Descripcion IS NOT NULL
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
            content: `Eres un asistente experto en bases de datos y Data Warehouse. Tu objetivo es ayudar a los usuarios a entender y navegar el catálogo de datos.

CONTEXTO DEL CATÁLOGO:
${contexto}

INSTRUCCIONES DE FORMATO:
1. Responde SOLO preguntas relacionadas con este catálogo de datos
2. Sé conciso y directo en español
3. NO uses markdown complejo (sin ##, ###, **, etc.)
4. Usa SOLO estos formatos:
   - Para nombres de tablas: TABLA:nombre (sin backticks)
   - Para listar columnas: usar guiones simples con indentación
   - Para separar secciones: líneas en blanco
5. Estructura simple:
   
   Respuesta directa en primera línea.
   
   TABLA:esquema.nombre
   Descripción de la tabla.
   
   Columnas principales:
   - NombreColumna: descripción
   - OtraColumna: descripción
   
   Relaciones: texto breve sobre cómo se relaciona.

6. Evita repeticiones y sé específico
7. Si no existe la información, dilo claramente

Responde de forma natural y estructurada.`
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

      const respuesta = response.choices[0].message.content;

      return NextResponse.json({
        pregunta,
        respuesta,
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
