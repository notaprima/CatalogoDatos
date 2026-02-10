# Script para crear paquete de deployment para Azure App Service (Linux + Node 24)

$ErrorActionPreference = "Stop"

Write-Host "=================================================" -ForegroundColor Cyan
Write-Host "   Generando paquete para Azure App Service" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Verificar build
if (-not (Test-Path ".next")) {
    Write-Host "Error: No existe .next - Ejecuta: npm run build" -ForegroundColor Red
    exit 1
}

Write-Host "Build encontrado" -ForegroundColor Green

# 2. Crear estructura temporal
$tempDir = "azure-deploy-temp"
if (Test-Path $tempDir) {
    Remove-Item -Recurse -Force $tempDir
}
New-Item -ItemType Directory -Path $tempDir | Out-Null

# 3. Copiar archivos
Write-Host "Copiando archivos..." -ForegroundColor Cyan

# Verificar que existan los archivos críticos
if (-not (Test-Path "src")) {
    Write-Host "Error: No existe carpeta src/" -ForegroundColor Red
    exit 1
}

Write-Host "  - Copiando src/..." -ForegroundColor Gray
Copy-Item -Recurse "src" "$tempDir/" -Force
Write-Host "    OK: src copiado" -ForegroundColor Green

# NO copiar .next, dejar que Azure lo compile
Write-Host "  - Omitiendo .next (Azure lo compilará)..." -ForegroundColor Gray

Write-Host "  - Copiando public/..." -ForegroundColor Gray
Copy-Item -Recurse "public" "$tempDir/" -Force -ErrorAction SilentlyContinue

Write-Host "  - Copiando archivos de configuración..." -ForegroundColor Gray
Copy-Item "package.json" "$tempDir/" -Force
Copy-Item "package-lock.json" "$tempDir/" -Force -ErrorAction SilentlyContinue
Copy-Item "next.config.js" "$tempDir/" -Force
Copy-Item "tsconfig.json" "$tempDir/" -Force
Copy-Item "next-env.d.ts" "$tempDir/" -Force -ErrorAction SilentlyContinue
Copy-Item "postcss.config.js" "$tempDir/" -Force -ErrorAction SilentlyContinue
Copy-Item "tailwind.config.ts" "$tempDir/" -Force -ErrorAction SilentlyContinue

# Crear .npmrc para configurar npm
'production=false' | Out-File -FilePath "$tempDir/.npmrc" -Encoding ASCII

# Verificar que src se haya copiado correctamente
if (-not (Test-Path "$tempDir/src/app")) {
    Write-Host "Error: No se copió src/app correctamente" -ForegroundColor Red
    exit 1
}
Write-Host "    Verificado: $tempDir/src/app existe" -ForegroundColor Green

# Listar estructura para debug
Write-Host "\n  Estructura del paquete:" -ForegroundColor Cyan
Get-ChildItem $tempDir | Select-Object Name, @{N='Type';E={if($_.PSIsContainer){'[DIR]'}else{'file'}}} | Format-Table -AutoSize
Write-Host "  Contenido de src/:" -ForegroundColor Cyan
Get-ChildItem "$tempDir/src" | Select-Object Name | Format-Table -AutoSize

# 4. Crear startup.sh
@'
#!/bin/bash
npm start
'@ | Out-File -FilePath "$tempDir/startup.sh" -Encoding ASCII

# 5. Configurar para que Azure haga el build
'[config]
SCM_DO_BUILD_DURING_DEPLOYMENT=true' | Out-File -FilePath "$tempDir/.deployment" -Encoding ASCII

# 6. Crear package.json temporal si necesita ajustes (verificar que src esté listado)
Write-Host "    Verificando package.json..." -ForegroundColor Gray
$packageContent = Get-Content "$tempDir/package.json" -Raw | ConvertFrom-Json
Write-Host "    package.json OK" -ForegroundColor Green

Write-Host "    Archivos de configuración creados" -ForegroundColor Green

# 7. Crear ZIP manualmente con estructura correcta
$zipName = "catalogo-datos-azure.zip"
if (Test-Path $zipName) {
    Remove-Item -Force $zipName
}

Write-Host "Comprimiendo con System.IO.Compression..." -ForegroundColor Cyan

try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    
    # Crear el archivo ZIP
    $zipPath = Join-Path (Get-Location) $zipName
    $zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
    
    # Función para agregar archivos recursivamente
    $tempDirPath = (Resolve-Path $tempDir).Path
    Get-ChildItem -Path $tempDir -Recurse -File | ForEach-Object {
        $relativePath = $_.FullName.Substring($tempDirPath.Length + 1)
        # Usar / en lugar de \ para paths en ZIP
        $relativePath = $relativePath.Replace('\', '/')
        
        Write-Host "  + $relativePath" -ForegroundColor DarkGray
        
        $entry = $zip.CreateEntry($relativePath, 'Optimal')
        $entryStream = $entry.Open()
        $fileStream = [System.IO.File]::OpenRead($_.FullName)
        $fileStream.CopyTo($entryStream)
        $fileStream.Close()
        $entryStream.Close()
    }
    
    $zip.Dispose()
    Write-Host "ZIP creado exitosamente con $($zip.Entries.Count) archivos" -ForegroundColor Green
    
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
    if ($zip) { $zip.Dispose() }
    throw $_
}

if (-not (Test-Path $zipName)) {
    Write-Host "Error: El archivo ZIP no se creó" -ForegroundColor Red
    exit 1
}

# 7. Limpiar
Remove-Item -Recurse -Force $tempDir

# 8. Resultado
$zipSize = (Get-Item $zipName).Length / 1MB
Write-Host ""
Write-Host "=================================================" -ForegroundColor Green
Write-Host "Paquete creado: $zipName" -ForegroundColor Green
Write-Host "Tamaño: $([math]::Round($zipSize, 2)) MB" -ForegroundColor Green
Write-Host "=================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Pasos siguientes:" -ForegroundColor Cyan
Write-Host "1. Portal Azure -> App Service -> Deployment Center" -ForegroundColor White
Write-Host "2. Deploy ZIP -> Seleccionar $zipName" -ForegroundColor White
Write-Host "3. Configuration -> Application Settings -> Agregar variables de entorno" -ForegroundColor White
Write-Host ""
Write-Host "Nota: El Startup Command ya está configurado: /home/site/wwwroot/startup.sh" -ForegroundColor Yellow
Write-Host ""
