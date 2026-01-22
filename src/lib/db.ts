import sql from 'mssql';

// Configuración de conexión a SQL Server
// Actualiza estos valores con tu configuración de base de datos
const sqlConfig: sql.config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'your_password',
  database: process.env.DB_NAME || 'CatalogoDatos',
  server: process.env.DB_SERVER || 'localhost',
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  },
  options: {
    encrypt: true,
    trustServerCertificate: process.env.DB_SERVER?.includes('database.windows.net') ? false : true
  }
};

// Esquema de base de datos
export const DB_SCHEMA = 'CatalogoDatos';

let pool: sql.ConnectionPool | null = null;

export async function getConnection(): Promise<sql.ConnectionPool> {
  if (pool) {
    return pool;
  }
  
  try {
    pool = await sql.connect(sqlConfig);
    return pool;
  } catch (error) {
    console.error('Error al conectar a SQL Server:', error);
    throw error;
  }
}

// Script SQL para crear las tablas del catálogo
export const createTablesScript = `
-- Tabla para categorías del catálogo
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name='CatalogoCategorias' AND schema_id = SCHEMA_ID('CatalogoDatos'))
CREATE TABLE [CatalogoDatos].[CatalogoCategorias] (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Nombre NVARCHAR(100) NOT NULL UNIQUE,
    Descripcion NVARCHAR(500),
    FechaCreacion DATETIME DEFAULT GETDATE()
);

-- Insertar categorías predeterminadas si la tabla está vacía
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

-- Tabla para almacenar información de las tablas del catálogo
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name='CatalogoTablas' AND schema_id = SCHEMA_ID('CatalogoDatos'))
CREATE TABLE [CatalogoDatos].[CatalogoTablas] (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Nombre NVARCHAR(128) NOT NULL,
    Esquema NVARCHAR(128) NOT NULL DEFAULT 'dbo',
    Descripcion NVARCHAR(MAX),
    Explicacion NVARCHAR(MAX),
    Categoria NVARCHAR(100),
    TipoTabla NVARCHAR(50),
    AreaNegocio NVARCHAR(50),
    DatosEjemplo NVARCHAR(MAX),
    FechaCreacion DATETIME DEFAULT GETDATE(),
    FechaActualizacion DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_CatalogoTablas_Nombre UNIQUE (Esquema, Nombre)
);

-- Añadir columna DatosEjemplo si no existe
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('[CatalogoDatos].[CatalogoTablas]') AND name = 'DatosEjemplo')
ALTER TABLE [CatalogoDatos].[CatalogoTablas] ADD DatosEjemplo NVARCHAR(MAX);

-- Añadir columna TipoTabla si no existe
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('[CatalogoDatos].[CatalogoTablas]') AND name = 'TipoTabla')
ALTER TABLE [CatalogoDatos].[CatalogoTablas] ADD TipoTabla NVARCHAR(50);

-- Añadir columna AreaNegocio si no existe
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('[CatalogoDatos].[CatalogoTablas]') AND name = 'AreaNegocio')
ALTER TABLE [CatalogoDatos].[CatalogoTablas] ADD AreaNegocio NVARCHAR(50);

-- Tabla para almacenar información de las columnas
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name='CatalogoColumnas' AND schema_id = SCHEMA_ID('CatalogoDatos'))
CREATE TABLE [CatalogoDatos].[CatalogoColumnas] (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    TablaId INT NOT NULL,
    Nombre NVARCHAR(128) NOT NULL,
    TipoDato NVARCHAR(50),
    Descripcion NVARCHAR(MAX),
    Procesado NVARCHAR(MAX),
    OrigenInformacion NVARCHAR(500),
    TablaOrigen NVARCHAR(128),
    ColumnaOrigen NVARCHAR(128),
    EsNullable BIT DEFAULT 1,
    EsPrimaryKey BIT DEFAULT 0,
    UsoHabitual BIT DEFAULT 0,
    FechaCreacion DATETIME DEFAULT GETDATE(),
    FechaActualizacion DATETIME DEFAULT GETDATE(),
    CONSTRAINT FK_CatalogoColumnas_Tabla FOREIGN KEY (TablaId) REFERENCES [CatalogoDatos].[CatalogoTablas](Id) ON DELETE CASCADE,
    CONSTRAINT UQ_CatalogoColumnas_Nombre UNIQUE (TablaId, Nombre)
);

-- Añadir columna UsoHabitual si no existe
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('[CatalogoDatos].[CatalogoColumnas]') AND name = 'UsoHabitual')
ALTER TABLE [CatalogoDatos].[CatalogoColumnas] ADD UsoHabitual BIT DEFAULT 0;

-- Índices para mejorar el rendimiento de búsquedas
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CatalogoTablas_Categoria')
CREATE INDEX IX_CatalogoTablas_Categoria ON [CatalogoDatos].[CatalogoTablas](Categoria);
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CatalogoTablas_Esquema')
CREATE INDEX IX_CatalogoTablas_Esquema ON [CatalogoDatos].[CatalogoTablas](Esquema);
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CatalogoColumnas_TablaId')
CREATE INDEX IX_CatalogoColumnas_TablaId ON [CatalogoDatos].[CatalogoColumnas](TablaId);

-- Tabla para almacenar relaciones entre columnas
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name='CatalogoRelaciones' AND schema_id = SCHEMA_ID('CatalogoDatos'))
CREATE TABLE [CatalogoDatos].[CatalogoRelaciones] (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ColumnaOrigenId INT NOT NULL,
    ColumnaDestinoId INT NOT NULL,
    TipoRelacion NVARCHAR(20) NOT NULL DEFAULT 'FK',
    Descripcion NVARCHAR(500),
    FechaCreacion DATETIME DEFAULT GETDATE(),
    CONSTRAINT FK_Relaciones_Origen FOREIGN KEY (ColumnaOrigenId) REFERENCES [CatalogoDatos].[CatalogoColumnas](Id) ON DELETE NO ACTION,
    CONSTRAINT FK_Relaciones_Destino FOREIGN KEY (ColumnaDestinoId) REFERENCES [CatalogoDatos].[CatalogoColumnas](Id) ON DELETE NO ACTION,
    CONSTRAINT UQ_Relaciones UNIQUE (ColumnaOrigenId, ColumnaDestinoId)
);
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CatalogoRelaciones_Origen')
CREATE INDEX IX_CatalogoRelaciones_Origen ON [CatalogoDatos].[CatalogoRelaciones](ColumnaOrigenId);
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CatalogoRelaciones_Destino')
CREATE INDEX IX_CatalogoRelaciones_Destino ON [CatalogoDatos].[CatalogoRelaciones](ColumnaDestinoId);
`;

export async function initializeDatabase(): Promise<void> {
  try {
    const pool = await getConnection();
    await pool.request().query(createTablesScript);
    console.log('Tablas del catálogo creadas correctamente');
  } catch (error) {
    console.error('Error al inicializar la base de datos:', error);
    throw error;
  }
}
