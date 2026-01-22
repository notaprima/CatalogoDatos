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
    const client = new AzureOpenAI({
      apiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-12-01-preview',
      azureEndpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
      apiKey: process.env.AZURE_OPENAI_KEY || '',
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
    const response = await client.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: `Eres un asistente experto en bases de datos y Data Warehouse. Tu objetivo es ayudar a los usuarios a entender y navegar el catálogo de datos.

CONTEXTO DEL CATÁLOGO:
${contexto}

INSTRUCCIONES DE FORMATO:
1. Solo responde preguntas relacionadas con este catálogo de datos
2. Sé conciso y directo. Evita explicaciones largas
3. USA BACKTICKS (\`) SOLO para nombres completos de TABLAS (ej: \`dbo.Clientes\`)
4. NUNCA uses backticks para nombres de columnas, tipos de dato, o descripciones
5. Para listar columnas, usa bullets simples:
   - NombreColumna: descripción breve
   - OtraColumna: descripción breve
6. Para relaciones entre tablas, usa texto breve sin backticks: "Relaciona ClienteId con la tabla de Ventas"
7. Formato compacto: "Tabla \`esquema.nombre\`: descripción en una línea"

EJEMPLOS:

✓ CORRECTO:
"La tabla \`dbo.Clientes\` almacena información de clientes:
- ClienteId: identificador único
- Nombre: nombre completo
- Email: correo electrónico

Puedes relacionarla con Ventas usando ClienteId."

✗ INCORRECTO:
"La tabla \`dbo.Clientes\` tiene la columna \`ClienteId\` de tipo \`int\` que almacena \`identificadores únicos\`..."

Responde siempre en español de forma clara y natural.`
        },
        {
          role: 'user',
          content: pregunta
        }
      ],
      max_tokens: 2000,
      temperature: 0.7,
      top_p: 1.0,
      model: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-chat-2'
    });

    const respuesta = response.choices[0].message.content;

    return NextResponse.json({
      pregunta,
      respuesta,
      timestamp: new Date().toISOString()
    });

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
