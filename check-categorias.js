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
};

async function checkCategorias() {
  try {
    await sql.connect(config);
    
    // Verificar si existe la tabla
    const existeTabla = await sql.query`
      SELECT COUNT(*) as existe
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = 'CatalogoDatos' 
        AND TABLE_NAME = 'CatalogoCategorias'
    `;
    
    console.log('¿Existe la tabla?', existeTabla.recordset[0].existe > 0 ? 'SÍ' : 'NO');
    
    if (existeTabla.recordset[0].existe > 0) {
      // Ver las categorías
      const categorias = await sql.query`
        SELECT * FROM [CatalogoDatos].[CatalogoCategorias]
      `;
      console.log('\nCategorías en la base de datos:');
      console.log(categorias.recordset);
    }
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await sql.close();
  }
}

checkCategorias();
