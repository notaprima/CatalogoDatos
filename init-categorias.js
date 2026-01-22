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

async function crearTablaCategorias() {
  try {
    await sql.connect(config);
    
    console.log('Creando tabla de categorías...');
    
    // Crear tabla
    await sql.query`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name='CatalogoCategorias' AND schema_id = SCHEMA_ID('CatalogoDatos'))
      CREATE TABLE [CatalogoDatos].[CatalogoCategorias] (
          Id INT IDENTITY(1,1) PRIMARY KEY,
          Nombre NVARCHAR(100) NOT NULL UNIQUE,
          Descripcion NVARCHAR(500),
          FechaCreacion DATETIME DEFAULT GETDATE()
      );
    `;
    
    console.log('Tabla creada.');
    
    // Insertar categorías predeterminadas
    console.log('Insertando categorías predeterminadas...');
    
    await sql.query`
      IF NOT EXISTS (SELECT * FROM [CatalogoDatos].[CatalogoCategorias])
      BEGIN
          INSERT INTO [CatalogoDatos].[CatalogoCategorias] (Nombre, Descripcion) VALUES
          ('Ventas', 'Tablas relacionadas con ventas y transacciones comerciales'),
          ('Clientes', 'Información de clientes y contactos'),
          ('Productos', 'Catálogo de productos y servicios'),
          ('Financiero', 'Datos financieros y contables'),
          ('RRHH', 'Recursos humanos y gestión de personal'),
          ('Logística', 'Gestión de almacenes y envíos'),
          ('Marketing', 'Campañas y análisis de marketing'),
          ('Dimensión', 'Tablas dimensionales del Data Warehouse'),
          ('Hecho', 'Tablas de hechos del Data Warehouse'),
          ('Maestros', 'Datos maestros y de referencia');
      END
    `;
    
    console.log('Categorías insertadas.');
    
    // Verificar
    const result = await sql.query`
      SELECT * FROM [CatalogoDatos].[CatalogoCategorias]
    `;
    
    console.log('\nCategorías en la base de datos:');
    console.table(result.recordset);
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await sql.close();
  }
}

crearTablaCategorias();
