-- Script para crear la tabla de Áreas de Negocio
-- Ejecutar con permisos de DBA

USE [SDB-DWH];
GO

-- Crear tabla si no existe
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[CatalogoDatos].[CatalogoAreasNegocio]') AND type in (N'U'))
BEGIN
    CREATE TABLE [CatalogoDatos].[CatalogoAreasNegocio] (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Nombre NVARCHAR(100) NOT NULL UNIQUE,
        Descripcion NVARCHAR(500) NULL,
        FechaCreacion DATETIME DEFAULT GETDATE(),
        FechaModificacion DATETIME DEFAULT GETDATE()
    );
    
    PRINT 'Tabla CatalogoAreasNegocio creada correctamente';
END
ELSE
BEGIN
    PRINT 'La tabla CatalogoAreasNegocio ya existe';
END
GO

-- Insertar áreas de negocio estándar primero
INSERT INTO [CatalogoDatos].[CatalogoAreasNegocio] (Nombre, Descripcion)
VALUES 
  ('Biometano', 'Área de negocio relacionada con producción y distribución de biometano'),
  ('Distribuidora', 'Área de negocio de distribución de gas natural'),
  ('Green', 'Área de negocio de energías renovables y soluciones verdes'),
  ('Grupo', 'Área de negocio a nivel corporativo del grupo'),
  ('Todos', 'Datos que aplican a todas las áreas de negocio');
GO

-- Insertar áreas adicionales basadas en datos existentes que no estén ya incluidas
INSERT INTO [CatalogoDatos].[CatalogoAreasNegocio] (Nombre, Descripcion)
SELECT DISTINCT AreaNegocio, NULL
FROM [CatalogoDatos].[CatalogoTablas]
WHERE AreaNegocio IS NOT NULL 
  AND AreaNegocio <> ''
  AND AreaNegocio NOT IN (SELECT Nombre FROM [CatalogoDatos].[CatalogoAreasNegocio])
ORDER BY AreaNegocio;
GO

-- Otorgar permisos al usuario de la aplicación
GRANT SELECT, INSERT, UPDATE, DELETE ON [CatalogoDatos].[CatalogoAreasNegocio] TO [usr_catalogodatos];
GO

PRINT 'Script completado. Áreas de negocio inicializadas.';
GO

-- Consultar áreas de negocio creadas
SELECT * FROM [CatalogoDatos].[CatalogoAreasNegocio] ORDER BY Nombre;
GO
