-- Script para crear la tabla de Categorías en el Catálogo de Datos
-- Ejecutar este script con un usuario que tenga permisos de CREATE TABLE

-- 1. Crear la tabla de categorías
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name='CatalogoCategorias' AND schema_id = SCHEMA_ID('CatalogoDatos'))
CREATE TABLE [CatalogoDatos].[CatalogoCategorias] (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Nombre NVARCHAR(100) NOT NULL UNIQUE,
    Descripcion NVARCHAR(500),
    FechaCreacion DATETIME DEFAULT GETDATE()
);
GO

-- 2. Insertar categorías predeterminadas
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
GO

-- 3. Verificar las categorías creadas
SELECT * FROM [CatalogoDatos].[CatalogoCategorias] ORDER BY Nombre;
GO

-- 4. Otorgar permisos al usuario de la aplicación
GRANT SELECT, INSERT, DELETE ON [CatalogoDatos].[CatalogoCategorias] TO usr_catalogodatos;
GO
