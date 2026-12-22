# Compila, testa e publica no GitHub Pages o código do simulador e o build (dist/) da Core One.
# Repositório público único: tmr6583/Core-One (somente código do simulador + site; documentos internos permanecem apenas locais).
# Trava de segurança: aborta se detectar documentos privados (Dados/, OLD/, Contexto.md, PDF, DOCX, MD) ou nomes de autoria da planta,
# tanto no build (dist/) quanto no código copiado para o repositório público.
#
# Uso (na raiz do projeto):  .\Scripts\publicar-site.ps1 "Descrição da atualização"
param(
    [string]$Mensagem = "Atualiza simulador Core One"
)
$ErrorActionPreference = "Stop"

$raiz = Split-Path -Parent $PSScriptRoot
$padraoNomes = "Nathalia|Amorim|Saterf"
Push-Location $raiz
try {
    Write-Host "1/4 Executando verificação completa (TypeScript + Vitest + Vite build)..."
    npm run verify
    if ($LASTEXITCODE -ne 0) {
        throw "Falha na verificação (npm run verify). Publicação cancelada."
    }

    $distDir = Join-Path $raiz "dist"
    if (-not (Test-Path (Join-Path $distDir "index.html"))) {
        throw "Build inválido: dist/index.html não encontrado."
    }

    # Trava de privacidade no build
    $proibidos = Get-ChildItem -Path $distDir -Recurse -File | Where-Object {
        $_.Extension -in @(".pdf", ".docx", ".md") -or $_.FullName -match "(?i)\\(Dados|OLD)\\"
    }
    if ($proibidos.Count -gt 0) {
        throw ("TRAVA DE PRIVACIDADE: arquivos proibidos encontrados em dist/: " + ($proibidos.Name -join ", "))
    }
    $comNome = Get-ChildItem -Path $distDir -Recurse -File -Include *.html, *.js, *.css, *.svg, *.json |
        Select-String -Pattern $padraoNomes -List
    if ($comNome) {
        throw ("TRAVA DE PRIVACIDADE: nome de pessoa encontrado em dist/: " + (($comNome | ForEach-Object { $_.Filename }) -join ", "))
    }
    New-Item -ItemType File -Path (Join-Path $distDir ".nojekyll") -Force | Out-Null

    Write-Host "2/4 Clonando o repositório público tmr6583/Core-One..."
    $repoPublico = "tmr6583/Core-One"
    $tmp = Join-Path $env:TEMP ("core-one-site-" + [guid]::NewGuid().ToString("N"))
    gh repo clone $repoPublico $tmp -- --quiet
    try {
        # Limpa tudo o que veio de publicações anteriores (inclusive arquivos de builds antigos soltos na raiz).
        # Só permanecem .git e .gitignore; README.md e Scripts/ são copiados de novo a partir do projeto local.
        $manter = @(".git", ".gitignore")
        Get-ChildItem -Path $tmp -Force | Where-Object { $manter -notcontains $_.Name } |
            ForEach-Object { Remove-Item -Recurse -Force $_.FullName }

        Write-Host "3/4 Copiando código e build..."
        $codigo = @("README.md", "Scripts", "Site", "Testes", "public", ".github", "package.json", "package-lock.json", "tsconfig.json", "vite.config.ts", "vitest.config.ts", "eslint.config.js", ".prettierrc.json", ".prettierignore", ".nvmrc", ".editorconfig")
        foreach ($item in $codigo) {
            $origem = Join-Path $raiz $item
            if (Test-Path $origem) { Copy-Item -Path $origem -Destination $tmp -Recurse -Force }
        }
        Copy-Item -Path (Join-Path $distDir "*") -Destination $tmp -Recurse -Force
        Copy-Item -Path (Join-Path $distDir ".nojekyll") -Destination $tmp -Force

        # Trava de privacidade no código copiado: só código-fonte e build podem ir ao repositório público
        $docsNoPublico = Get-ChildItem -Path $tmp -Recurse -File | Where-Object {
            $_.Extension -in @(".pdf", ".docx", ".md") -and $_.Name -ne "README.md"
        }
        if ($docsNoPublico.Count -gt 0) {
            throw ("TRAVA DE PRIVACIDADE: documentos proibidos no repositório público: " + ($docsNoPublico.Name -join ", "))
        }
        $nomesNoPublico = Get-ChildItem -Path $tmp -Recurse -File | Where-Object { $_.FullName -notlike "*\.git\*" -and $_.Name -ne "publicar-site.ps1" } |
            Select-String -Pattern $padraoNomes -List
        if ($nomesNoPublico) {
            throw ("TRAVA DE PRIVACIDADE: nome de pessoa no repositório público: " + (($nomesNoPublico | ForEach-Object { $_.Filename }) -join ", "))
        }

        Push-Location $tmp
        try {
            git add -A
            if (git status --porcelain) {
                Write-Host "4/4 Enviando para o GitHub Pages..."
                git commit -m $Mensagem --quiet
                git push --quiet
                Write-Host "Site publicado com sucesso! Em 1 a 2 minutos: https://tmr6583.github.io/Core-One/"
            } else {
                Write-Host "Nenhuma alteração no código nem no build; site não foi modificado."
            }
        } finally {
            Pop-Location
        }
    } finally {
        if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    }
} finally {
    Pop-Location
}
