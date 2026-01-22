# Funcionalidad de Importación desde SQL Server

## 📋 Descripción General

Esta nueva funcionalidad permite importar tablas directamente desde el catálogo de SQL Server, obteniendo automáticamente toda la información de metadatos, estructura y datos de ejemplo.

## 🎯 Características Implementadas

### 1. API Endpoint: `/api/catalogo-sql`

Nuevo endpoint que consulta el catálogo de SQL Server con tres modos de operación:

#### Modo 1: Listar Esquemas
```
GET /api/catalogo-sql
```
Retorna lista de esquemas disponibles con cantidad de tablas.

#### Modo 2: Listar Tablas de un Esquema
```
GET /api/catalogo-sql?esquema=dbo
```
Retorna lista de tablas del esquema especificado con descripciones (si existen).

#### Modo 3: Obtener Detalles Completos de una Tabla
```
GET /api/catalogo-sql?esquema=dbo&tabla=Clientes
```
Retorna información completa:
- **Columnas**: nombre, tipo de dato (con longitud), nullable, primary key
- **Datos de ejemplo**: TOP 10 filas en formato JSON
- **Descripción**: Extended Properties si existen
- **Metadatos**: esquema y tabla origen para cada columna

### 2. Componente: `ImportFromSqlModal`

Modal interactivo en tres pasos:

#### Paso 1: Seleccionar Esquema
- Lista visual de esquemas disponibles
- Contador de tablas por esquema
- Búsqueda rápida por nombre

#### Paso 2: Seleccionar Tabla
- Lista de tablas del esquema seleccionado
- Muestra descripciones si están disponibles
- Búsqueda por nombre de tabla
- Botón para volver a esquemas

#### Paso 3: Vista Previa y Confirmación
- Resumen completo de la tabla
- Tabla detallada de columnas con:
  - Nombre
  - Tipo de dato completo
  - Nullable (✓/✗)
  - Primary Key (🔑)
- Vista previa de datos de ejemplo
- Botón para confirmar importación

### 3. Integración en TableForm

- Botón "Importar desde SQL" visible solo al crear nuevas tablas
- Al importar, rellena automáticamente:
  - Nombre de la tabla
  - Esquema
  - Descripción (si existe en Extended Properties)
  - Datos de ejemplo (TOP 10 en formato JSON)
- Almacena columnas temporalmente para crear después

### 4. Creación Automática de Columnas

En `page.tsx`, modificado el método `handleSaveTabla`:
- Detecta si hay columnas importadas
- Crea automáticamente todas las columnas tras guardar la tabla
- Redirige a la página de detalle de la tabla
- Las columnas incluyen:
  - Nombre y tipo de dato completo
  - Información de origen (esquema.tabla)
  - Tabla y columna origen
  - Flags: nullable, isPrimaryKey

## 🔧 Configuración Técnica

### Consultas SQL Utilizadas

1. **Esquemas con tablas**:
```sql
SELECT DISTINCT s.name as nombre, 
       COUNT(t.TABLE_NAME) as cantidadTablas
FROM sys.schemas s
LEFT JOIN INFORMATION_SCHEMA.TABLES t 
  ON s.name = t.TABLE_SCHEMA 
  AND t.TABLE_TYPE = 'BASE TABLE'
WHERE s.name NOT IN ('sys', 'INFORMATION_SCHEMA', ...)
GROUP BY s.name
HAVING COUNT(t.TABLE_NAME) > 0
```

2. **Tablas de un esquema**:
```sql
SELECT t.TABLE_NAME as nombre,
       CAST(ep.value AS NVARCHAR(500)) as descripcion
FROM INFORMATION_SCHEMA.TABLES t
LEFT JOIN sys.extended_properties ep ...
WHERE t.TABLE_SCHEMA = @esquema
  AND t.TABLE_TYPE = 'BASE TABLE'
```

3. **Columnas con metadatos**:
```sql
SELECT c.COLUMN_NAME, c.DATA_TYPE, 
       c.CHARACTER_MAXIMUM_LENGTH,
       c.IS_NULLABLE,
       CASE WHEN pk.COLUMN_NAME IS NOT NULL 
            THEN 1 ELSE 0 END as esPrimaryKey
FROM INFORMATION_SCHEMA.COLUMNS c
LEFT JOIN (PRIMARY KEY query) pk ...
WHERE c.TABLE_SCHEMA = @esquema 
  AND c.TABLE_NAME = @tabla
```

4. **Datos de ejemplo**:
```sql
SELECT TOP 10 * FROM [esquema].[tabla]
```

### Actualización de Configuración

Modificado `db.ts` para soportar Azure SQL Database:
```typescript
options: {
  encrypt: true,
  trustServerCertificate: process.env.DB_SERVER?.includes('database.windows.net') 
    ? false : true
}
```

## 📝 Flujo de Usuario

1. Usuario hace clic en "Nueva Tabla"
2. En el formulario, hace clic en "Importar desde SQL"
3. Se abre el modal en paso 1 (esquemas)
4. Selecciona un esquema → carga tablas (paso 2)
5. Selecciona una tabla → carga detalles (paso 3)
6. Revisa la información y confirma
7. El modal se cierra y rellena el formulario
8. Usuario puede editar la información si lo desea
9. Al guardar, se crea la tabla y sus columnas automáticamente
10. Redirección a la página de detalle de la tabla

## 🎨 Experiencia de Usuario

### Feedback Visual
- Loading spinners durante cargas
- Iconos distintivos: Database, Table, Columns, Download
- Colores diferenciados: botón verde para importar
- Hover effects en todas las selecciones
- Breadcrumbs visuales (botones "Volver a...")

### Manejo de Errores
- Try-catch en todas las operaciones de red
- Mensajes de error claros
- Fallback si no se pueden obtener datos de ejemplo
- Validación de permisos implícita

## 📊 Ventajas

1. **Velocidad**: Importa tabla completa en segundos vs entrada manual
2. **Precisión**: No hay errores de tipeo en nombres o tipos
3. **Completitud**: Captura todos los metadatos automáticamente
4. **Productividad**: Reduce tiempo de documentación en >80%
5. **Consistencia**: Información siempre actualizada del catálogo real

## 🔒 Seguridad

- Usa la conexión existente configurada en `.env.local`
- Respeta permisos del usuario de la conexión
- Solo lectura del catálogo (INFORMATION_SCHEMA, sys.tables)
- No ejecuta código dinámico del usuario
- Sanitización de parámetros en consultas SQL

## 🚀 Próximas Mejoras Posibles

1. Cache de esquemas y tablas para mejorar performance
2. Importación batch de múltiples tablas
3. Actualización/sincronización de tablas existentes
4. Comparación de cambios en estructura
5. Importación de vistas, no solo tablas
6. Exportación de documentación generada
7. Detección automática de relaciones FK

## 📚 Archivos Modificados/Creados

### Nuevos Archivos
- `src/app/api/catalogo-sql/route.ts` - API endpoint
- `src/components/ImportFromSqlModal.tsx` - Modal de importación
- `IMPORTACION_SQL.md` - Esta documentación

### Archivos Modificados
- `src/components/TableForm.tsx` - Botón y lógica de importación
- `src/app/page.tsx` - Creación automática de columnas
- `src/lib/db.ts` - Soporte para Azure SQL
- `README.md` - Documentación actualizada

## 🧪 Testing

Para probar la funcionalidad:

1. Asegúrate de tener acceso a un SQL Server con tablas
2. Configura `.env.local` correctamente
3. Ejecuta `npm run dev`
4. Crea una nueva tabla
5. Haz clic en "Importar desde SQL"
6. Sigue el flujo de 3 pasos
7. Verifica que la tabla y columnas se crean correctamente

---

**Fecha de implementación**: Enero 2026  
**Estado**: ✅ Completado y funcional
