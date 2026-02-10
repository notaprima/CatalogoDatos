# Script para crear paquete de deployment para Azure App Service (Linux + Node 24)
# Configuración: BI-PROD, West Europe, Basic B1

$ErrorActionPreference = "Stop"

Write-Host "=================================================" -ForegroundColor Cyan
Write-Host "   Generando paquete para Azure App Service" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Resource Group: BI-PROD" -ForegroundColor Gray
Write-Host "App Service: catalogo-datos" -ForegroundColor Gray
Write-Host "Runtime: Node 24-lts (Linux)" -ForegroundColor Gray
Write-Host "Region: West Europe" -ForegroundColor Gray
Write-Host ""

# 1. Verificar que existe el build
if (-not (Test-Path ".next")) {
    Write-Host "❌ Error: No existe el directorio .next" -ForegroundColor Red
    Write-Host "Ejecuta primero: npm run build" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Build de Next.js encontrado" -ForegroundColor Green

# 2. Crear directorio temporal para el paquete
$tempDir = "azure-deploy-temp"
if (Test-Path $tempDir) {
    Remove-Item -Recurse -Force $tempDir
}
New-Item -ItemType Directory -Path $tempDir | Out-Null

Write-Host "📦 Creando estructura de archivos..." -ForegroundColor Cyan

# 3. Copiar archivos necesarios
$filesToCopy = @(
    ".next",
    "public",
    "package.json",
    "package-lock.json",
    "next.config.js"
)

foreach ($file in $filesToCopy) {
    if (Test-Path $file) {
        Write-Host "  Copiando: $file" -ForegroundColor Gray
        Copy-Item -Recurse -Force $file $tempDir/
    } else {
        Write-Host "  ⚠️ No encontrado: $file" -ForegroundColor Yellow
    }
}

# 4. Crear web.config para Azure (opcional pero recomendado)
$webConfig = @"
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="iisnode" path="server.js" verb="*" modules="iisnode"/>
    </handlers>
    <rewrite>
      <rules>
        <rule name="NodeInspector" patternSyntax="ECMAScript" stopProcessing="true">
          <match url="^server.js\/debug[\/]?" />
        </rule>
        <rule name="StaticContent">
          <action type="Rewrite" url="public{REQUEST_URI}"/>
        </rule>
        <rule name="DynamicContent">
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="True"/>
          </conditions>
          <action type="Rewrite" url="server.js"/>
        </rule>
      </rules>
    </rewrite>
    <security>
      <requestFiltering>
        <hiddenSegments>
          <remove segment="bin"/>
        </hiddenSegments>
      </requestFiltering>
    </security>
    <httpErrors existingResponse="PassThrough" />
  </system.webServer>
</configuration>
"@

# No crear web.config para Linux
# Set-Content -Path "$tempDir/web.config" -Value $webConfig

# 5. Crear .deployment para indicar startup command
$deploymentConfig = @"
[config]
SCM_DO_BUILD_DURING_DEPLOYMENT=true
"@
Set-Content -Path "$tempDir/.deployment" -Value $deploymentConfig
Write-Host "  ✅ Archivo .deployment creado" -ForegroundColor Green

# 6. Crear archivo de variables de entorno de ejemplo
$envExample = @"
# Configurar estas variables en Azure App Service -> Configuration -> Application Settings

DB_SERVER=tu-servidor.database.windows.net
DB_NAME=tu-base-datos
DB_USER=tu-usuario
DB_PASSWORD=tu-password

JWT_SECRET=cambiar-por-secreto-largo-y-aleatorio

AZURE_OPENAI_ENDPOINT=https://tu-openai.openai.azure.com
AZURE_OPENAI_KEY=tu-api-key
AZURE_OPENAI_DEPLOYMENT=tu-deployment
AZURE_OPENAI_API_VERSION=2024-12-01-preview

NODE_TLS_REJECT_UNAUTHORIZED=0
"@
Set-Content -Path "$tempDir/.env.example" -Value $envExample
Write-Host "  ✅ Archivo .env.example creado" -ForegroundColor Green

# 7. Crear startup.sh para Linux
$startupScript = @'
#!/bin/bash
echo "Starting Catalogo de Datos on Azure App Service"
echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"

# Instalar dependencias si no existen
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm ci --production
fi

# Iniciar la aplicación
echo "Starting Next.js server..."
npm start
'@
Set-Content -Path "$tempDir/startup.sh" -Value $startupScript
Write-Host "  ✅ Archivo startup.sh creado" -ForegroundColor Green

# 8. Crear README de deployment
$readmeDeployment = @"
# Deployment a Azure App Service

## Archivos incluidos en este paquete

- **.next/** - Build compilado de Next.js
- **public/** - Archivos estáticos
- **package.json** y **package-lock.json** - Dependencias
- **next.config.js** - Configuración de Next.js
- **.deployment** - Configuración de deployment
- **startup.sh** - Script de inicio para Linux
- **.env.example** - Variables de entorno requeridas

## Pasos para deployment

### Opción 1: Deployment directo desde este ZIP

1. **Subir el ZIP a Azure**
   - Portal Azure → App Service → Deployment Center
   - O usar Azure CLI: \`az webapp deploy --resource-group BI-PROD --name catalogo-datos --src-path catalogo-datos-azure.zip --type zip\`

2. **Configurar variables de entorno**
   - Portal Azure → App Service → Configuration → Application Settings
   - Agregar todas las variables del archivo .env.example

3. **Configurar Startup Command** (si no se detecta automáticamente)
   - Portal Azure → App Service → Configuration → General settings
   - Startup Command: \`bash startup.sh\`
   - O: \`npm start\`

### Opción 2: Deployment manual

1. Extraer este ZIP
2. Subir contenido vía FTP/FTPS o Git
3. Azure instalará node_modules automáticamente
4. Configurar variables de entorno como en Opción 1

## Configuración actual de Azure

- **Resource Group**: BI-PROD
- **App Service**: catalogo-datos
- **Runtime**: Node 24-lts
- **OS**: Linux
- **Plan**: Basic B1
- **Region**: West Europe
- **URL**: https://catalogo-datos-axbbbafkafh7cbg5.westeurope-01.azurewebsites.net

## Variables de entorno requeridas

Configurar en Azure App Service → Configuration:

\`\`\`
DB_SERVER=bi-westeurope-pro-sql-dwh.database.windows.net
DB_NAME=SDB-DWH
DB_USER=usr_catalogodatos
DB_PASSWORD=***

JWT_SECRET=*** (generar uno nuevo y seguro)

AZURE_OPENAI_ENDPOINT=https://servicioazureopenai-resource.openai.azure.com
AZURE_OPENAI_KEY=***
AZURE_OPENAI_DEPLOYMENT=gpt-5.2-chat
AZURE_OPENAI_API_VERSION=2024-12-01-preview

NODE_TLS_REJECT_UNAUTHORIZED=0
\`\`\`

## Verificación post-deployment

1. Abrir: https://catalogo-datos-axbbbafkafh7cbg5.westeurope-01.azurewebsites.net
2. Verificar logs: Azure Portal → App Service → Log stream
3. Test de APIs:
   - GET /api/tablas
   - POST /api/auth/login
   - GET /api/consultas-guardadas

## Troubleshooting

### Error: Application Error
- Revisar logs en Azure Portal → Log stream
- Verificar que todas las variables de entorno están configuradas
- Verificar startup command

### Error de conexión a base de datos
- Verificar que la IP de Azure está permitida en SQL Server Firewall
- Verificar credenciales en Application Settings

### Módulos no encontrados
- Azure debe instalar automáticamente con \`npm ci\`
- Si falla, configurar: SCM_DO_BUILD_DURING_DEPLOYMENT=true

## Comandos útiles de Azure CLI

\`\`\`bash
# Ver logs en tiempo real
az webapp log tail --name catalogo-datos --resource-group BI-PROD

# Reiniciar app
az webapp restart --name catalogo-datos --resource-group BI-PROD

# Ver configuración
az webapp config appsettings list --name catalogo-datos --resource-group BI-PROD

# Configurar variable
az webapp config appsettings set --name catalogo-datos --resource-group BI-PROD --settings KEY=VALUE
\`\`\`
"@
Set-Content -Path "$tempDir/DEPLOYMENT-README.md" -Value $readmeDeployment
Write-Host "  ✅ README de deployment creado" -ForegroundColor Green

# 9. Crear el archivo ZIP
$zipName = "catalogo-datos-azure.zip"
if (Test-Path $zipName) {
    Remove-Item -Force $zipName
}

Write-Host ""
Write-Host "📦 Comprimiendo archivos..." -ForegroundColor Cyan

Compress-Archive -Path "$tempDir\*" -DestinationPath $zipName -Force

# 10. Limpiar directorio temporal
Remove-Item -Recurse -Force $tempDir

# 11. Mostrar resultado
$zipSize = (Get-Item $zipName).Length / 1MB
Write-Host ""
Write-Host "=================================================" -ForegroundColor Green
Write-Host "✅ Paquete creado exitosamente" -ForegroundColor Green
Write-Host "=================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Archivo: $zipName" -ForegroundColor White
Write-Host "Tamaño: $([math]::Round($zipSize, 2)) MB" -ForegroundColor White
Write-Host ""
Write-Host "Próximos pasos:" -ForegroundColor Cyan
Write-Host "1. Subir el ZIP a Azure App Service" -ForegroundColor White
Write-Host "   Portal Azure → catalogo-datos → Deployment Center → Deploy ZIP" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Configurar variables de entorno" -ForegroundColor White
Write-Host "   Portal Azure → catalogo-datos → Configuration → Application Settings" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Configurar Startup Command (si necesario)" -ForegroundColor White
Write-Host "   Comando: bash startup.sh" -ForegroundColor Gray
Write-Host "   O: npm start" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Abrir la aplicación" -ForegroundColor White
Write-Host "   URL: https://catalogo-datos-axbbbafkafh7cbg5.westeurope-01.azurewebsites.net" -ForegroundColor Gray
Write-Host ""
Write-Host "📖 Ver DEPLOYMENT-README.md dentro del ZIP para más detalles" -ForegroundColor Yellow
Write-Host ""
