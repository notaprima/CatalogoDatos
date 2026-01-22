# Catálogo de Datos - Data Warehouse

Aplicación web moderna para gestionar un catálogo de datos de tu Data Warehouse SQL Server. Permite documentar tablas y sus columnas con información detallada sobre el origen y procesamiento de los datos.

## ✨ Características

- 🔍 **Buscador avanzado** con filtros por esquema, categoría, tipo de tabla y área de negocio
- 📋 **Gestión de Tablas**: nombre, descripción, explicación detallada, categoría, tipo y área de negocio
- 📥 **Importación desde SQL Server**: Importa tablas directamente desde el catálogo de SQL Server con:
  - Exploración interactiva de esquemas y tablas
  - Metadatos automáticos (columnas, tipos, PKs, nullable)
  - Datos de ejemplo (TOP 10 filas)
  - Descripciones extendidas (Extended Properties)
- 📊 **Gestión de Columnas**: 
  - Descripción del campo
  - Tipo de dato
  - Información de procesado
  - Origen de información
  - Tabla y columna origen
  - Indicadores de Primary Key, Nullable y Uso Habitual
  - Importación desde otras tablas del catálogo
  - Búsqueda de columnas similares
  - Gestión de relaciones entre columnas
- 🎨 Interfaz moderna con Tailwind CSS
- 💾 Almacenamiento persistente en SQL Server

## Requisitos

- Node.js 18.x o superior
- SQL Server 2016 o superior
- Base de datos con permisos de creación de tablas

## Instalación

1. Clonar el repositorio o copiar los archivos
2. Instalar dependencias:
   ```bash
   npm install
   ```

3. Configurar la conexión a la base de datos:
   - Copiar `.env.example` a `.env.local`
   - Actualizar las variables con tu configuración de SQL Server:
     ```env
     DB_SERVER=tu_servidor
     DB_NAME=CatalogoDatos
     DB_USER=tu_usuario
     DB_PASSWORD=tu_contraseña
     ```

4. Crear la base de datos en SQL Server:
   ```sql
   CREATE DATABASE CatalogoDatos;
   ```

5. Inicializar las tablas del catálogo:
   - Iniciar la aplicación con `npm run dev`
   - Hacer una petición POST a `http://localhost:3000/api/init`
   - O ejecutar manualmente el script SQL que se encuentra en `src/lib/db.ts`

## Ejecución

### Desarrollo
```bash
npm run dev
```
La aplicación estará disponible en http://localhost:3000

### Producción
```bash
npm run build
npm start
```

## 📖 Uso

### Importar una tabla desde SQL Server

1. En la página principal, haz clic en **"Nueva Tabla"**
2. En el formulario, haz clic en **"Importar desde SQL"** (botón verde)
3. Selecciona un esquema de la lista
4. Selecciona una tabla del esquema elegido
5. Revisa la información importada:
   - Nombre de la tabla y esquema
   - Columnas con sus tipos de datos
   - Datos de ejemplo
6. Haz clic en **"Importar Tabla"**
7. La tabla se creará automáticamente con todas sus columnas

### Gestionar columnas

En la página de detalle de una tabla:
- **Agregar columna**: Haz clic en "Nueva Columna"
- **Importar columnas**: Importa desde otra tabla del catálogo
- **Buscar similares**: Encuentra columnas con nombres parecidos
- **Gestionar relaciones**: Define relaciones entre columnas de diferentes tablas

## Estructura del Proyecto

```
src/
├── app/
│   ├── api/              # API Routes
│   │   ├── catalogo-sql/ # Consulta del catálogo de SQL Server
│   │   ├── columnas/     # Operaciones con columnas
│   │   ├── filtros/      # Obtener filtros disponibles
│   │   ├── init/         # Inicializar base de datos
│   │   ├── relaciones/   # Gestión de relaciones
│   │   └── tablas/       # CRUD de tablas y columnas
│   ├── tabla/[id]/       # Página de detalle de tabla
│   ├── layout.tsx        # Layout principal
│   └── page.tsx          # Página principal
├── components/           # Componentes React
│   ├── ColumnForm.tsx    # Formulario de columna
│   ├── ColumnTable.tsx   # Tabla de columnas
│   ├── ConfirmDialog.tsx # Diálogo de confirmación
│   ├── FilterPanel.tsx   # Panel de filtros
│   ├── ImportColumnsModal.tsx      # Importar columnas
│   ├── ImportFromSqlModal.tsx      # Importar desde SQL
│   ├── RelacionesColumnaModal.tsx  # Gestión de relaciones
│   ├── SearchBar.tsx     # Barra de búsqueda
│   ├── TableCard.tsx     # Tarjeta de tabla
│   └── TableForm.tsx     # Formulario de tabla
├── lib/
│   └── db.ts             # Conexión a SQL Server
└── types/
    └── index.ts          # Tipos TypeScript
```

## Esquema de Base de Datos

### CatalogoTablas
| Columna | Tipo | Descripción |
|---------|------|-------------|
| Id | INT | Identificador único |
| Nombre | NVARCHAR(128) | Nombre de la tabla |
| Esquema | NVARCHAR(128) | Esquema de la tabla (default: dbo) |
| Descripcion | NVARCHAR(MAX) | Descripción breve |
| Explicacion | NVARCHAR(MAX) | Explicación detallada |
| Categoria | NVARCHAR(100) | Categoría para filtrado |

### CatalogoColumnas
| Columna | Tipo | Descripción |
|---------|------|-------------|
| Id | INT | Identificador único |
| TablaId | INT | Referencia a la tabla padre |
| Nombre | NVARCHAR(128) | Nombre de la columna |
| TipoDato | NVARCHAR(50) | Tipo de dato |
| Descripcion | NVARCHAR(MAX) | Descripción del campo |
| Procesado | NVARCHAR(MAX) | Transformaciones aplicadas |
| OrigenInformacion | NVARCHAR(500) | Sistema fuente |
| TablaOrigen | NVARCHAR(128) | Tabla fuente |
| ColumnaOrigen | NVARCHAR(128) | Columna fuente |
| EsNullable | BIT | Permite valores nulos |
| EsPrimaryKey | BIT | Es clave primaria |

## Tecnologías

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Base de datos**: SQL Server (via mssql)
- **Iconos**: Lucide React

## Licencia

MIT
