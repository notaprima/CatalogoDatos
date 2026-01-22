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

async function checkRelation() {
  try {
    await sql.connect(config);
    const result = await sql.query`
      SELECT 
        t1.Esquema as EsquemaOrigen, 
        t1.Nombre as TablaOrigen,
        c1.Nombre as ColumnaOrigen,
        t2.Esquema as EsquemaDestino,
        t2.Nombre as TablaDestino,
        c2.Nombre as ColumnaDestino,
        r.TipoRelacion
      FROM [CatalogoDatos].[CatalogoRelaciones] r
      INNER JOIN [CatalogoDatos].[CatalogoColumnas] c1 ON r.ColumnaOrigenId = c1.Id
      INNER JOIN [CatalogoDatos].[CatalogoTablas] t1 ON c1.TablaId = t1.Id
      INNER JOIN [CatalogoDatos].[CatalogoColumnas] c2 ON r.ColumnaDestinoId = c2.Id
      INNER JOIN [CatalogoDatos].[CatalogoTablas] t2 ON c2.TablaId = t2.Id
      WHERE (t1.Nombre = 'PROVINCIA' OR t2.Nombre = 'PROVINCIA')
        AND (t1.Nombre = 'MUNICIPIO' OR t2.Nombre = 'MUNICIPIO')
    `;
    console.log('Relaciones encontradas entre PROVINCIA y MUNICIPIO:');
    console.log(JSON.stringify(result.recordset, null, 2));
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await sql.close();
  }
}

checkRelation();
