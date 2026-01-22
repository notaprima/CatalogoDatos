const sql = require('mssql');

const config = {
  server: 'bi-westeurope-pro-sql-dwh.database.windows.net',
  database: 'SDB-DWH',
  user: 'usr_catalogodatos',
  password: 'ubns7m48isF**01$$%ggdZVd!',
  options: {
    encrypt: true,
    trustServerCertificate: false,
    enableArithAbort: true,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

async function testApiLogic() {
  try {
    await sql.connect(config);
    
    // Primero obtenemos el ID de la tabla PROVINCIA
    const tablaResult = await sql.query`
      SELECT Id, Esquema, Nombre 
      FROM [CatalogoDatos].[CatalogoTablas] 
      WHERE Nombre = 'PROVINCIA'
    `;
    
    if (tablaResult.recordset.length === 0) {
      console.log('Tabla PROVINCIA no encontrada');
      return;
    }
    
    const tablaId = tablaResult.recordset[0].Id;
    console.log(`ID de la tabla PROVINCIA: ${tablaId}\n`);
    
    // Obtener relaciones DESDE esta tabla (donde es origen)
    const pool = await sql.connect(config);
    const relacionesDesde = await pool.request()
      .input('tablaId', tablaId)
      .query(`
        SELECT 
          r.Id,
          r.ColumnaOrigenId,
          r.ColumnaDestinoId,
          r.TipoRelacion,
          r.Descripcion,
          co.Nombre as columnaOrigen,
          tOrigen.Esquema as esquemaOrigen,
          tOrigen.Nombre as tablaOrigen,
          cd.Nombre as columnaDestino,
          tDestino.Esquema as esquemaDestino,
          tDestino.Nombre as tablaDestino
        FROM [CatalogoDatos].[CatalogoRelaciones] r
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] co ON r.ColumnaOrigenId = co.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tOrigen ON co.TablaId = tOrigen.Id
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] cd ON r.ColumnaDestinoId = cd.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tDestino ON cd.TablaId = tDestino.Id
        WHERE co.TablaId = @tablaId
      `);
    
    console.log('Relaciones DESDE PROVINCIA (donde PROVINCIA es origen):');
    console.log(JSON.stringify(relacionesDesde.recordset, null, 2));
    console.log(`\nTotal: ${relacionesDesde.recordset.length}\n`);
    
    // Obtener relaciones HACIA esta tabla (donde es destino)
    const relacionesHacia = await pool.request()
      .input('tablaId', tablaId)
      .query(`
        SELECT 
          r.Id,
          r.ColumnaOrigenId,
          r.ColumnaDestinoId,
          r.TipoRelacion,
          r.Descripcion,
          co.Nombre as columnaOrigen,
          tOrigen.Esquema as esquemaOrigen,
          tOrigen.Nombre as tablaOrigen,
          cd.Nombre as columnaDestino,
          tDestino.Esquema as esquemaDestino,
          tDestino.Nombre as tablaDestino
        FROM [CatalogoDatos].[CatalogoRelaciones] r
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] co ON r.ColumnaOrigenId = co.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tOrigen ON co.TablaId = tOrigen.Id
        INNER JOIN [CatalogoDatos].[CatalogoColumnas] cd ON r.ColumnaDestinoId = cd.Id
        INNER JOIN [CatalogoDatos].[CatalogoTablas] tDestino ON cd.TablaId = tDestino.Id
        WHERE cd.TablaId = @tablaId
      `);
    
    console.log('Relaciones HACIA PROVINCIA (donde PROVINCIA es destino):');
    console.log(JSON.stringify(relacionesHacia.recordset, null, 2));
    console.log(`\nTotal: ${relacionesHacia.recordset.length}`);
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await sql.close();
  }
}

testApiLogic();
