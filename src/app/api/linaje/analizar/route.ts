import { NextRequest, NextResponse } from 'next/server';
import sql from 'mssql';
import { getConnection } from '@/lib/db';
import { AzureOpenAI } from 'openai';

const openai = new AzureOpenAI({
  apiKey: process.env.AZURE_OPENAI_KEY,
  endpoint: process.env.AZURE_OPENAI_ENDPOINT,
  deployment: process.env.AZURE_OPENAI_DEPLOYMENT,
  apiVersion: process.env.AZURE_OPENAI_API_VERSION,
});

interface PasoLinaje {
  nivel: number;
  tipo: 'columna' | 'procedimiento' | 'tabla_origen';
  nombre: string;
  esquema: string;
  transformacion?: string;
  condiciones?: string[];
  codigoSQL?: string;
  columnaOrigen?: string;
  tablaOrigen?: string;
}

interface ResultadoLinaje {
  columnaConsultada: string;
  tablaConsultada: string;
  esquemaConsultada: string;
  pasos: PasoLinaje[];
  resumen: string;
}

// Obtener definición de procedimiento almacenado
async function obtenerDefinicionProcedimiento(
  pool: sql.ConnectionPool,
  esquema: string,
  nombre: string
): Promise<string | null> {
  try {
    const result = await pool.request()
      .input('esquema', sql.NVarChar, esquema)
      .input('nombre', sql.NVarChar, nombre)
      .query(`
        SELECT m.definition
        FROM sys.sql_modules m
        INNER JOIN sys.objects o ON m.object_id = o.object_id
        INNER JOIN sys.schemas s ON o.schema_id = s.schema_id
        WHERE s.name = @esquema AND o.name = @nombre AND o.type = 'P'
      `);
    
    return result.recordset.length > 0 ? result.recordset[0].definition : null;
  } catch (error) {
    console.error('Error obteniendo definición de procedimiento:', error);
    return null;
  }
}

// Obtener procedimientos que específicamente INSERTAN/ACTUALIZAN una tabla, priorizados por relevancia
async function obtenerProcedimientosQueModificanColumna(
  pool: sql.ConnectionPool,
  esquema: string,
  tabla: string,
  columna: string
): Promise<Array<{ esquema: string; nombre: string; definicion: string; relevancia: number }>> {
  try {
    // Buscar procedimientos que referencian la tabla con INSERT/UPDATE
    const result = await pool.request()
      .input('esquema', sql.NVarChar, esquema)
      .input('tabla', sql.NVarChar, tabla)
      .query(`
        SELECT DISTINCT 
          s.name as esquema,
          p.name as nombre,
          m.definition as definicion,
          -- Calcular relevancia: mayor si el nombre del proc contiene el nombre de la tabla
          CASE 
            WHEN p.name LIKE '%' + @tabla + '%' THEN 100
            WHEN p.name LIKE '%Load%' OR p.name LIKE '%Insert%' OR p.name LIKE '%Carga%' THEN 50
            ELSE 10
          END as relevancia
        FROM sys.procedures p
        INNER JOIN sys.schemas s ON p.schema_id = s.schema_id
        INNER JOIN sys.sql_modules m ON m.object_id = p.object_id
        WHERE m.definition LIKE '%INSERT%INTO%' + @tabla + '%'
           OR m.definition LIKE '%UPDATE%' + @tabla + '%'
        ORDER BY relevancia DESC, s.name, p.name
      `);
    
    // Filtrado INTELIGENTE: buscar INSERT/MERGE/UPDATE en la tabla específica
    const procedimientosFiltrados = result.recordset.filter(r => {
      const def = r.definicion;
      const defUpper = def.toUpperCase();
      const esqUpper = esquema.toUpperCase();
      const tabUpper = tabla.toUpperCase();
      const colUpper = columna.toUpperCase();
      
      // Crear regex para encontrar INSERT INTO [esquema]?.[tabla] con cualquier combinación de corchetes
      // Permite: esquema.tabla, [esquema].tabla, esquema.[tabla], [esquema].[tabla], tabla
      const escapedEsq = esqUpper.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const escapedTab = tabUpper.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      
      // Patrones que deben coincidir: INSERT INTO y luego la tabla exacta
      const regexPatterns = [
        // INSERT INTO [esquema].[tabla] con cualquier combinación de corchetes
        new RegExp(`INSERT\\s+INTO\\s+\\[?${escapedEsq}\\]?\\.\\[?${escapedTab}\\]?[\\s(]`, 'i'),
        // INSERT INTO tabla (sin esquema) cuando el procedimiento está en el mismo esquema
        new RegExp(`INSERT\\s+INTO\\s+\\[?${escapedTab}\\]?[\\s(]`, 'i'),
        // MERGE también cuenta
        new RegExp(`MERGE\\s+\\[?${escapedEsq}\\]?\\.\\[?${escapedTab}\\]?[\\s]`, 'i'),
        new RegExp(`MERGE\\s+\\[?${escapedTab}\\]?[\\s]`, 'i'),
      ];
      
      const tieneInsertTablaCorrecta = regexPatterns.some(regex => regex.test(def));
      
      if (!tieneInsertTablaCorrecta) {
        return false;
      }
      
      // Verificar que NO sea solo una subconsulta o tabla temporal
      // Si la tabla aparece después de FROM sin INSERT/MERGE antes, descartarlo
      const lineasDef = def.split('\n');
      let tieneInsertReal = false;
      
      for (const linea of lineasDef) {
        const lineaUpper = linea.toUpperCase();
        // Buscar INSERT INTO o MERGE seguido de nuestra tabla
        if ((lineaUpper.includes('INSERT') && lineaUpper.includes('INTO')) || 
            lineaUpper.includes('MERGE')) {
          // Verificar si esta línea tiene nuestra tabla
          const regexTablaEnLinea = new RegExp(`\\[?${escapedEsq}\\]?\\.\\[?${escapedTab}\\]?|\\[?${escapedTab}\\]?`, 'i');
          if (regexTablaEnLinea.test(linea)) {
            tieneInsertReal = true;
            break;
          }
        }
      }
      
      if (!tieneInsertReal) {
        return false;
      }
      
      // Ahora verificar que la columna aparezca en el procedimiento
      return defUpper.includes(colUpper) || defUpper.includes(`[${colUpper}]`);
    });
    
    // Ordenar por relevancia y limitar a TOP 3 más probables
    const procedimientosPriorizados = procedimientosFiltrados
      .sort((a, b) => b.relevancia - a.relevancia)
      .slice(0, 3);
    
    return procedimientosPriorizados.map(r => ({ 
      esquema: r.esquema, 
      nombre: r.nombre,
      definicion: r.definicion,
      relevancia: r.relevancia
    }));
  } catch (error) {
    console.error('Error obteniendo procedimientos:', error);
    return [];
  }
}

// Usar IA para analizar código SQL y extraer DE DÓNDE VIENE el valor de una columna
async function analizarCodigoConIA(
  codigoSQL: string,
  columna: string,
  tabla: string
): Promise<{ 
  transformacion: string; 
  condiciones: string[]; 
  tablasOrigen: Array<{ tabla: string; columna: string; esquema?: string }>
}> {
  try {
    // Extraer secciones relevantes: INSERT y SELECT/FROM que incluyen la columna
    const lineas = codigoSQL.split('\n');
    const lineasRelevantes: string[] = [];
    let capturando = false;
    let nivelParentesis = 0;
    
    for (let i = 0; i < lineas.length; i++) {
      const linea = lineas[i];
      const upper = linea.toUpperCase();
      
      // Detectar INSERT INTO tabla (con o sin corchetes)
      if ((upper.includes('INSERT') && upper.includes('INTO')) || upper.includes('MERGE')) {
        const tablaPattern = tabla.toUpperCase();
        if (upper.includes(tablaPattern) || upper.includes(`[${tablaPattern}]`)) {
          capturando = true;
          lineasRelevantes.push(linea);
          continue;
        }
      }
      
      // Capturar líneas mientras estamos en el INSERT/SELECT
      if (capturando) {
        lineasRelevantes.push(linea);
        nivelParentesis += (linea.match(/\(/g) || []).length;
        nivelParentesis -= (linea.match(/\)/g) || []).length;
        
        // Terminar captura después del SELECT completo con JOINs
        if (nivelParentesis <= 0 && upper.includes('FROM')) {
          // Capturar más líneas para incluir todos los JOINs y WHERE
          for (let j = i + 1; j < Math.min(i + 30, lineas.length); j++) {
            lineasRelevantes.push(lineas[j]);
            const lineaUpper = lineas[j].toUpperCase();
            if (lineaUpper.includes('ORDER BY') ||
                lineas[j].includes(';') ||
                (lineaUpper.includes('GO') && lineas[j].trim().toUpperCase() === 'GO')) {
              break;
            }
          }
          break;
        }
      }
    }

    // Si no capturó nada específico, tomar más contexto del procedimiento
    const codigoReducido = lineasRelevantes.length > 5
      ? lineasRelevantes.join('\n') 
      : codigoSQL.substring(0, 5000); // Aumentado de 3000 a 5000

    const prompt = `Analiza este código SQL que INSERTA datos en la tabla "${tabla}".
Tu tarea: MAPEAR EXACTAMENTE DE DÓNDE viene el valor de la columna "${columna}".

CÓDIGO SQL:
\`\`\`sql
${codigoReducido}
\`\`\`

Pasos DETALLADOS:
1. Encuentra "${columna}" en la lista de columnas del INSERT INTO [tabla] (...)
2. Cuenta su POSICIÓN en la lista de columnas (ej: 1ª, 2ª, 3ª columna)
3. En el SELECT, identifica qué expresión está en ESA MISMA POSICIÓN
4. Rastrea la expresión hasta su origen:
   - Si es alias.columna → busca el alias en FROM/JOIN → encuentra tabla física
   - Si es CTE/subconsulta → entra en ella recursivamente
   - Si hay CASE/función → identifica las columnas dentro
5. Para CADA tabla origen encontrada, especifica:
   - El nombre exacto de la columna origen
   - Cómo se transforma (directo, CASE WHEN, función, etc.)
   - Si hay JOINs, lista TODAS las tablas involucradas
6. Extrae condiciones WHERE/JOIN ON que afectan los datos

Responde en formato JSON:
{
  "transformacion": "Descripción DETALLADA del mapeo (ej: 'Columna ${columna} se obtiene de staging.TABLA.COLUMNA_ORIGEN mediante JOIN con dwh.OTRA_TABLA en ID_COMUN')",
  "condiciones": ["WHERE condicion1", "AND condicion2", "JOIN ON condicion"],
  "tablasOrigen": [
    {
      "tabla": "nombre_tabla_fisica_real",
      "columna": "nombre_columna_origen_exacta",
      "esquema": "esquema_si_existe",
      "transformacion": "directo | CASE WHEN | función | JOIN"
    }
  ]
}

MUY IMPORTANTE: 
- MAPEO EXACTO: La columna origen debe ser la que realmente aporta el valor
- Si hay subconsulta/CTE, entra en ella y encuentra la tabla física
- Si hay varios JOINs, lista TODAS las tablas con sus columnas específicas
- No uses genéricos como "DESCONOCIDO"
- La transformación debe explicar claramente el flujo completo
`;

    const response = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT || '',
      messages: [
        { 
          role: 'system', 
          content: `Eres un experto analista de SQL Server especializado en trazabilidad de datos. Tu tarea es identificar con PRECISIÓN EXACTA el mapeo entre columnas.

METODOLOGÍA:
1. Identifica la posición de la columna en INSERT INTO tabla (col1, col2, ..., colN)
2. Busca la expresión en esa MISMA posición en el SELECT
3. Rastrea la expresión hasta la tabla física origen:
   - Resuelve aliases de tablas (ej: t1.columna → tabla_fisica.columna)
   - Entra en subconsultas y CTEs recursivamente
   - Identifica TODAS las tablas en JOINs que aportan datos
4. Para cada tabla origen, especifica:
   - Esquema.Tabla.Columna exacta
   - Tipo de transformación aplicada
   - Condiciones que afectan los datos

IMPORTANTE:
- NUNCA uses nombres genéricos como "DESCONOCIDO" o "NO_IDENTIFICADA"
- Si hay JOIN, identifica qué tabla aporta QUÉ campo específicamente
- Si hay CASE WHEN, identifica las columnas en cada rama
- Si hay función (COALESCE, CONCAT, etc), identifica columnas de entrada
- La respuesta debe ser JSON válido sin texto adicional` 
        },
        { role: 'user', content: prompt }
      ],
      max_completion_tokens: 800,
      temperature: 0.05,
    });

    const content = response.choices[0]?.message?.content || '{}';
    
    // Extraer JSON
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/```\n([\s\S]*?)\n```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : content;
    
    const resultado = JSON.parse(jsonStr);
    
    // Si la IA no encontró tablas, intentar fallback con análisis de regex simple
    let tablasOrigen = Array.isArray(resultado.tablasOrigen) ? resultado.tablasOrigen : [];
    
    if (tablasOrigen.length === 0) {
      // Fallback: buscar patrones FROM tabla o JOIN tabla en el código
      const fromPattern = /FROM\s+(\[?[\w]+\]?)\.(\[?[\w]+\]?)/gi;
      const joinPattern = /JOIN\s+(\[?[\w]+\]?)\.(\[?[\w]+\]?)/gi;
      
      const tablasMap = new Map<string, {tabla: string, esquema: string}>();
      let match;
      
      while ((match = fromPattern.exec(codigoReducido)) !== null) {
        const esquemaExtracted = match[1].replace(/[\[\]]/g, '');
        const nombreTabla = match[2].replace(/[\[\]]/g, '');
        const key = `${esquemaExtracted}.${nombreTabla}`.toUpperCase();
        if (nombreTabla.toUpperCase() !== tabla.toUpperCase() && nombreTabla.length > 2) {
          tablasMap.set(key, { tabla: nombreTabla, esquema: esquemaExtracted });
        }
      }
      
      while ((match = joinPattern.exec(codigoReducido)) !== null) {
        const esquemaExtracted = match[1].replace(/[\[\]]/g, '');
        const nombreTabla = match[2].replace(/[\[\]]/g, '');
        const key = `${esquemaExtracted}.${nombreTabla}`.toUpperCase();
        if (nombreTabla.toUpperCase() !== tabla.toUpperCase() && nombreTabla.length > 2) {
          tablasMap.set(key, { tabla: nombreTabla, esquema: esquemaExtracted });
        }
      }
      
      if (tablasMap.size > 0) {
        tablasOrigen = Array.from(tablasMap.values()).map(t => ({
          tabla: t.tabla,
          columna: columna, // Asumir misma columna
          esquema: t.esquema
        }));
      }
    }
    
    return {
      transformacion: resultado.transformacion || 'Análisis automático de tablas FROM/JOIN',
      condiciones: Array.isArray(resultado.condiciones) ? resultado.condiciones : [],
      tablasOrigen,
    };
  } catch (error) {
    console.error('Error analizando código con IA:', error);
    
    // Fallback final: extraer tablas con regex capturando esquema
    const fromPattern = /FROM\s+(\[?[\w]+\]?)\.(\[?[\w]+\]?)/gi;
    const joinPattern = /JOIN\s+(\[?[\w]+\]?)\.(\[?[\w]+\]?)/gi;
    const tablasMap = new Map<string, {tabla: string, esquema: string}>();
    let match;
    
    while ((match = fromPattern.exec(codigoSQL)) !== null) {
      const esquemaExtracted = match[1].replace(/[\[\]]/g, '');
      const nombreTabla = match[2].replace(/[\[\]]/g, '');
      const key = `${esquemaExtracted}.${nombreTabla}`.toUpperCase();
      if (nombreTabla.toUpperCase() !== tabla.toUpperCase() && nombreTabla.length > 2) {
        tablasMap.set(key, { tabla: nombreTabla, esquema: esquemaExtracted });
      }
    }
    
    while ((match = joinPattern.exec(codigoSQL)) !== null) {
      const esquemaExtracted = match[1].replace(/[\[\]]/g, '');
      const nombreTabla = match[2].replace(/[\[\]]/g, '');
      const key = `${esquemaExtracted}.${nombreTabla}`.toUpperCase();
      if (nombreTabla.toUpperCase() !== tabla.toUpperCase() && nombreTabla.length > 2) {
        tablasMap.set(key, { tabla: nombreTabla, esquema: esquemaExtracted });
      }
    }
    
    return {
      transformacion: 'Análisis con error - tablas extraídas por regex',
      condiciones: [],
      tablasOrigen: Array.from(tablasMap.values()).slice(0, 3).map(t => ({
        tabla: t.tabla,
        columna: columna,
        esquema: t.esquema
      })),
    };
  }
}

// Algoritmo recursivo de trazado hacia atrás
// Generar resumen del linaje con IA
async function generarResumenLinaje(pasos: PasoLinaje[]): Promise<string> {
  try {
    const descripcionPasos = pasos.map((p, idx) => 
      `${idx + 1}. [Nivel ${p.nivel}] ${p.tipo}: ${p.esquema}.${p.nombre}${p.transformacion ? ` - ${p.transformacion}` : ''}`
    ).join('\n');

    const prompt = `Genera un resumen ejecutivo del siguiente linaje de datos en español:

${descripcionPasos}

El resumen debe:
1. Explicar el flujo de datos de forma clara y concisa
2. Destacar las transformaciones clave
3. Mencionar las condiciones importantes aplicadas
4. Indicar el origen final de los datos

Máximo 3-4 frases.`;

    const response = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT || '',
      messages: [
        { role: 'system', content: 'Eres un experto en análisis de datos que genera resúmenes claros y concisos.' },
        { role: 'user', content: prompt }
      ],
      max_completion_tokens: 300,
    });

    return response.choices[0]?.message?.content || 'No se pudo generar resumen';
  } catch (error) {
    console.error('Error generando resumen:', error);
    return 'El linaje muestra el flujo de transformaciones de datos desde las tablas de origen hasta el campo consultado.';
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { esquema, tabla, columna } = body;

    if (!esquema || !tabla || !columna) {
      return NextResponse.json(
        { error: 'Se requieren esquema, tabla y columna' },
        { status: 400 }
      );
    }

    // Crear un ReadableStream para enviar logs en tiempo real
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const sendLog = (tipo: string, mensaje: string, datos?: any) => {
          const log = { tipo, mensaje, timestamp: new Date().toISOString(), datos };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(log)}\n\n`));
        };

        try {
          sendLog('info', '🔌 Conectando a la base de datos...');
          const pool = await getConnection();
          sendLog('success', '✅ Conexión establecida');

          sendLog('info', `🔍 Iniciando análisis de linaje para ${esquema}.${tabla}.${columna}`);
          
          const visitadosTablas = new Set<string>();
          const pasos: PasoLinaje[] = [];
          
          // Función auxiliar para trazar con logs
          const trazarConLogs = async (
            esq: string,
            tab: string,
            col: string,
            nivel: number
          ): Promise<PasoLinaje[]> => {
            const claveTabla = `${esq}.${tab}`;
            
            if (nivel > 10) {
              sendLog('warning', `⚠️ Límite de niveles alcanzado (${nivel})`);
              return [];
            }

            const pasos: PasoLinaje[] = [];
            
            sendLog('info', `📊 Nivel ${nivel}: Analizando ${esq}.${tab}.${col}`);

            // Buscar procedimientos QUE ESCRIBEN (INSERT/UPDATE) en esta tabla, priorizados
            sendLog('info', `🔎 Buscando procedimientos relevantes para ${esq}.${tab}.${col}...`);
            const procedimientos = await obtenerProcedimientosQueModificanColumna(pool, esq, tab, col);
            
            if (procedimientos.length === 0) {
              sendLog('warning', `⚠️ No se encontraron procedimientos que modifiquen ${esq}.${tab}`);
              
              // Como fallback, consultar el catálogo manual
              sendLog('info', `📚 Consultando catálogo manual para ${esq}.${tab}.${col}...`);
              try {
                const result = await pool.request()
                  .input('esquema', sql.NVarChar, esq)
                  .input('tabla', sql.NVarChar, tab)
                  .input('columna', sql.NVarChar, col)
                  .query(`
                    SELECT 
                      c.TablaOrigen,
                      c.ColumnaOrigen,
                      c.Procesado,
                      c.OrigenInformacion
                    FROM CatalogoDatos.CatalogoColumnas c
                    INNER JOIN CatalogoDatos.CatalogoTablas t ON c.TablaId = t.Id
                    WHERE t.Esquema = @esquema AND t.Nombre = @tabla AND c.Nombre = @columna
                  `);

                if (result.recordset.length > 0) {
                  const catalogoInfo = result.recordset[0];
                  sendLog('success', `📖 Información encontrada en catálogo`);
                  
                  if (catalogoInfo.TablaOrigen && catalogoInfo.ColumnaOrigen) {
                    const claveTablaOrigen = `${esq}.${catalogoInfo.TablaOrigen}`;
                    
                    // Siempre crear paso para la tabla actual
                    pasos.push({
                      nivel: nivel,
                      tipo: 'tabla_origen',
                      nombre: tab,
                      esquema: esq,
                      transformacion: `Copia desde ${catalogoInfo.TablaOrigen}.${catalogoInfo.ColumnaOrigen}`,
                      condiciones: catalogoInfo.OrigenInformacion ? [catalogoInfo.OrigenInformacion] : [],
                      columnaOrigen: catalogoInfo.ColumnaOrigen,
                      tablaOrigen: catalogoInfo.TablaOrigen,
                    });
                    
                    if (!visitadosTablas.has(claveTablaOrigen)) {
                      // Marcar como visitada ANTES de continuar
                      visitadosTablas.add(claveTablaOrigen);
                      
                      // CONTINUAR recursivamente con el origen del catálogo hasta llegar al origen real
                      sendLog('info', `🔗 Siguiendo hacia atrás: ${catalogoInfo.TablaOrigen}.${catalogoInfo.ColumnaOrigen}`);
                      const subPasos = await trazarConLogs(
                        esq,
                        catalogoInfo.TablaOrigen,
                        catalogoInfo.ColumnaOrigen,
                        nivel + 1
                      );
                      pasos.push(...subPasos);
                    } else {
                      sendLog('info', `✋ ${claveTablaOrigen} ya fue analizada anteriormente`);
                    }
                  } else {
                    // No tiene tabla origen en el catálogo = es tabla origen real
                    sendLog('success', `🎯 ORIGEN ENCONTRADO: ${esq}.${tab}.${col} (no tiene tabla origen documentada)`);
                    
                    const procesadoInfo = catalogoInfo.Procesado || `Tabla origen inicial`;
                    const filtrosInfo = catalogoInfo.OrigenInformacion ? [catalogoInfo.OrigenInformacion] : [];
                    const descripcionOrigen = filtrosInfo.length > 0 
                      ? `${procesadoInfo}. Tabla origen: ${esq}.${tab}.${col}. Filtros: ${filtrosInfo.join(', ')}`
                      : `${procesadoInfo}. Tabla origen: ${esq}.${tab}.${col}`;
                    
                    pasos.push({
                      nivel: nivel,
                      tipo: 'tabla_origen',
                      nombre: tab,
                      esquema: esq,
                      transformacion: descripcionOrigen,
                      condiciones: filtrosInfo,
                      columnaOrigen: col,
                      tablaOrigen: tab,
                    });
                  }
                } else {
                  // No está en el catálogo pero no hay procedimientos = asumir origen
                  sendLog('success', `🎯 ORIGEN ENCONTRADO: ${esq}.${tab}.${col} (no documentada y sin procedimientos)`);
                  pasos.push({
                    nivel: nivel,
                    tipo: 'tabla_origen',
                    nombre: tab,
                    esquema: esq,
                    transformacion: `Tabla origen inicial: ${esq}.${tab}.${col} (sin documentación ni procedimientos de carga)`,
                    condiciones: [],
                    columnaOrigen: col,
                    tablaOrigen: tab,
                  });
                }
              } catch (error) {
                sendLog('error', `❌ Error consultando catálogo: ${error instanceof Error ? error.message : 'Error'}`);
              }
            } else {
              sendLog('success', `📝 Encontrados ${procedimientos.length} procedimientos priorizados (máx. 3 más relevantes)`);
            }

            for (const proc of procedimientos) {
              sendLog('info', `📄 Analizando ${proc.esquema}.${proc.nombre} (relevancia: ${proc.relevancia})...`);
              sendLog('info', `🤖 Usando IA para identificar DE DÓNDE viene ${col}...`);
              
              const analisis = await analizarCodigoConIA(proc.definicion, col, tab);
              
              if (!analisis.tablasOrigen || analisis.tablasOrigen.length === 0) {
                sendLog('warning', `⚠️ No se pudieron identificar tablas origen en ${proc.nombre}, probando siguiente...`);
                continue;
              }
              
              sendLog('success', `✅ Mapeo encontrado: ${col} ← ${analisis.tablasOrigen.map(t => `${t.esquema || esq}.${t.tabla}.${t.columna}`).join(' + ')}`);
              
              // Construir descripción detallada del mapeo
              const mapeoDetallado = analisis.tablasOrigen.map(t => {
                const esquemaCompleto = t.esquema || esq;
                const transformacionTipo = (t as any).transformacion || 'copia directa';
                return `${esquemaCompleto}.${t.tabla}.${t.columna} (${transformacionTipo})`;
              }).join(' + ');
              const transformacionCompleta = `${analisis.transformacion}. Mapeo: ${col} ← ${mapeoDetallado}`;
              
              pasos.push({
                nivel: nivel,
                tipo: 'procedimiento',
                nombre: proc.nombre,
                esquema: proc.esquema,
                transformacion: transformacionCompleta,
                condiciones: analisis.condiciones,
                codigoSQL: proc.definicion, // Procedimiento completo
                columnaOrigen: analisis.tablasOrigen[0].columna,
                tablaOrigen: analisis.tablasOrigen[0].tabla,
              });

              // ANALIZAR RECURSIVAMENTE TODAS LAS TABLAS ORIGEN
              for (const tablaOrigen of analisis.tablasOrigen) {
                const esquemaOrigen = tablaOrigen.esquema || esq;
                const claveTablaOrigen = `${esquemaOrigen}.${tablaOrigen.tabla}`;
                
                // Solo continuar si no hemos visitado esta tabla
                if (!visitadosTablas.has(claveTablaOrigen)) {
                  // Marcar como visitada ANTES de continuar
                  visitadosTablas.add(claveTablaOrigen);
                  
                  // Continuar trazando hacia atrás con esta tabla/columna origen
                  sendLog('info', `🔗 Trazando hacia atrás: ${tablaOrigen.tabla}.${tablaOrigen.columna}`);
                  
                  const subPasos = await trazarConLogs(
                    esquemaOrigen,
                    tablaOrigen.tabla,
                    tablaOrigen.columna,
                    nivel + 1
                  );
                  
                  pasos.push(...subPasos);
                } else {
                  sendLog('info', `✋ ${claveTablaOrigen} ya fue analizada, saltando`);
                }
              }
              
              // Detener después del primer procedimiento exitoso
              break;
            }

            return pasos;
          };

          // NO marcar la tabla consultada antes de empezar - la marca se hace dentro de la recursión
          const pasosResultado = await trazarConLogs(esquema, tabla, columna, 0);
          
          // ORDENAR CORRECTAMENTE: Agrupar por nivel y mostrar flujo claro
          sendLog('info', `🔄 Organizando pasos por niveles para visualización clara...`);
          
          // Primero, normalizar niveles si hay gaps
          const nivelesUnicos = Array.from(new Set(pasosResultado.map(p => p.nivel))).sort((a, b) => a - b);
          const mapeoNiveles = new Map(nivelesUnicos.map((n, idx) => [n, idx]));
          
          pasosResultado.forEach(paso => {
            paso.nivel = mapeoNiveles.get(paso.nivel) || paso.nivel;
          });
          
          // Ordenar: origen (nivel más alto) primero, destino (nivel 0) último
          // Dentro del mismo nivel, mantener orden de descubrimiento
          const pasosOrdenados = pasosResultado.sort((a, b) => {
            if (b.nivel !== a.nivel) return b.nivel - a.nivel; // Mayor nivel primero (origen)
            return pasosResultado.indexOf(a) - pasosResultado.indexOf(b); // Mantener orden original
          });
          
          sendLog('info', `🤖 Generando resumen con IA (${pasosOrdenados.length} pasos)...`);
          const resumen = await generarResumenLinaje(pasosOrdenados);
          sendLog('success', `✅ Resumen generado`);

          const resultado: ResultadoLinaje = {
            columnaConsultada: columna,
            tablaConsultada: tabla,
            esquemaConsultada: esquema,
            pasos: pasosOrdenados,
            resumen,
          };

          // Enviar resultado final
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ tipo: 'resultado', datos: resultado })}\n\n`));
          sendLog('success', `🎉 Análisis completado exitosamente`);
          
          controller.close();
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Error desconocido';
          sendLog('error', `❌ Error en análisis: ${errorMsg}`);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ tipo: 'error', mensaje: errorMsg })}\n\n`));
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Error en análisis de linaje:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error desconocido' },
      { status: 500 }
    );
  }
}
