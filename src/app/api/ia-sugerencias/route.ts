import { NextRequest, NextResponse } from 'next/server';
import { AzureOpenAI } from 'openai';

export async function POST(request: NextRequest) {
  try {
    const { esquema, nombreTabla, columnas } = await request.json();

    if (!esquema || !nombreTabla || !columnas) {
      return NextResponse.json(
        { error: 'Faltan parámetros requeridos' },
        { status: 400 }
      );
    }

    // Configurar Azure OpenAI
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT || '';
    const apiKey = process.env.AZURE_OPENAI_KEY || '';
    const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5.2-chat';

    if (!endpoint || !apiKey) {
      return NextResponse.json(
        { error: 'Configuración de Azure OpenAI incompleta' },
        { status: 500 }
      );
    }

    const client = new AzureOpenAI({
      apiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-12-01-preview',
      endpoint,
      apiKey,
    });

    // Construir información de las columnas
    let infoColumnas = columnas.map((col: any) => 
      `${col.nombre} (${col.tipoDato})${col.esNullable ? ' NULL' : ' NOT NULL'}${col.esPrimaryKey ? ' [PK]' : ''}`
    ).join('\n');

    const prompt = `Analiza esta tabla de SQL Server y genera sugerencias claras y sencillas para usuarios de negocio:

TABLA: ${esquema}.${nombreTabla}
COLUMNAS:
${infoColumnas}

Genera las siguientes sugerencias en formato JSON:
{
  "tipoTabla": "Elige uno: Dimensión, Hechos, Staging, Maestro, Transaccional u Otro",
  "areaNegocio": "Área de negocio principal (ej: Ventas, Finanzas, RRHH, Operaciones, Marketing)",
  "categoria": "Categoría descriptiva (ej: Clientes, Productos, Pedidos, Empleados)",
  "descripcion": "Una línea clara explicando qué almacena la tabla",
  "explicacion": "2-3 líneas explicando el propósito y contenido de la tabla para usuarios de negocio",
  "columnasDescripciones": {
    "nombreColumna1": "Descripción clara y corta",
    "nombreColumna2": "Descripción clara y corta",
    ...
  }
}

IMPORTANTE: 
- Descripciones cortas, claras, sin tecnicismos
- Enfoque en qué representa cada dato, no cómo se almacena
- Lenguaje para usuarios de negocio
- Si el nombre es en inglés, traduce al contexto de negocio en español`;

    const response = await client.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'Eres un experto en bases de datos y análisis de negocio. Genera descripciones claras y concisas para usuarios no técnicos. Responde SOLO con JSON válido, sin markdown ni explicaciones adicionales.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_completion_tokens: 2000,
      model: deployment
    });

    const respuestaIA = response.choices[0].message.content || '{}';
    
    // Intentar parsear el JSON, removiendo posibles bloques de markdown
    let jsonLimpio = respuestaIA.trim();
    if (jsonLimpio.startsWith('```json')) {
      jsonLimpio = jsonLimpio.replace(/```json\n?/, '').replace(/\n?```$/, '');
    } else if (jsonLimpio.startsWith('```')) {
      jsonLimpio = jsonLimpio.replace(/```\n?/, '').replace(/\n?```$/, '');
    }
    
    const sugerencias = JSON.parse(jsonLimpio);

    return NextResponse.json({
      sugerencias,
      timestamp: new Date().toISOString()
    });

  } catch (error: any) {
    console.error('Error al generar sugerencias:', error);
    
    return NextResponse.json(
      { 
        error: 'Error al generar sugerencias',
        details: error.message || 'Error desconocido'
      },
      { status: 500 }
    );
  }
}
