import { NextRequest, NextResponse } from 'next/server';
import { getConnection } from '@/lib/db';

// GET - Obtener filtros disponibles (esquemas y categorías)
export async function GET() {
  try {
    const pool = await getConnection();
    
    const [esquemasResult, categoriasResult, tiposTablaResult, areasNegocioResult] = await Promise.all([
      pool.request().query(`
        SELECT DISTINCT Esquema 
        FROM [CatalogoDatos].[CatalogoTablas] 
        ORDER BY Esquema
      `),
      pool.request().query(`
        SELECT DISTINCT Categoria 
        FROM [CatalogoDatos].[CatalogoTablas] 
        WHERE Categoria IS NOT NULL 
        ORDER BY Categoria
      `),
      pool.request().query(`
        SELECT DISTINCT TipoTabla 
        FROM [CatalogoDatos].[CatalogoTablas] 
        WHERE TipoTabla IS NOT NULL 
        ORDER BY TipoTabla
      `),
      pool.request().query(`
        SELECT DISTINCT AreaNegocio 
        FROM [CatalogoDatos].[CatalogoTablas] 
        WHERE AreaNegocio IS NOT NULL 
        ORDER BY AreaNegocio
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
