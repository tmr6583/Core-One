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
$urlSite = "https://tmr6583.github.io/Core-One/"

function Get-TextoUrl {
    param([string]$Url, [int]$TimeoutSec = 60)
    $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec $TimeoutSec -Headers @{ "Cache-Control" = "no-cache" }
    $conteudo = $resp.Content
    if ($conteudo -is [byte[]]) { $conteudo = [System.Text.Encoding]::UTF8.GetString($conteudo) }
    return [string]$conteudo
}

# Depois do push: espera o GitHub Pages servir o build novo e confere versão e arquivos essenciais.
# Se algo não bater, o script termina com erro (a publicação não é dada como concluída).
function Confirm-SiteNoAr {
    param([string]$DistDir, [string]$Versao, [int]$LimiteSegundos = 420)
    $indexLocal = Get-Content -Raw -Encoding UTF8 -Path (Join-Path $DistDir "index.html")
    $jsEsperado = [regex]::Match($indexLocal, 'assets/index-[A-Za-z0-9_-]+\.js').Value
    $cssEsperado = [regex]::Match($indexLocal, 'assets/index-[A-Za-z0-9_-]+\.css').Value
    if (-not $jsEsperado) { throw "Não encontrei o arquivo JS em dist/index.html." }

    $inicio = Get-Date
    while ($true) {
        try {
            $html = Get-TextoUrl -Url ($urlSite + "?v=" + [guid]::NewGuid().ToString("N")) -TimeoutSec 30
            if ($html.Contains($jsEsperado)) { break }
        } catch { }
        if (((Get-Date) - $inicio).TotalSeconds -gt $LimiteSegundos) {
            throw "O site no ar ainda não mostra o build novo ($jsEsperado) depois de $LimiteSegundos s. Verifique o GitHub Pages (Actions > pages-build-deployment)."
        }
        Start-Sleep -Seconds 15
    }

    $essenciais = @($jsEsperado, $cssEsperado, "Logo.jpg", "favicon-32.png", "icon-192.png", "apple-touch-icon.png", "og-core-one.jpg") | Where-Object { $_ }
    foreach ($arquivo in $essenciais) {
        $resp = Invoke-WebRequest -Uri ($urlSite + $arquivo) -UseBasicParsing -Method Head -TimeoutSec 30
        if ($resp.StatusCode -ne 200) { throw "No ar, $arquivo respondeu HTTP $($resp.StatusCode)." }
    }
    $js = Get-TextoUrl -Url ($urlSite + $jsEsperado)
    if (-not $js.Contains($Versao)) { throw "O JS no ar não contém a versão $Versao." }
    if ($js -match $padraoNomes) { throw "TRAVA DE PRIVACIDADE: nome de pessoa encontrado no JS publicado." }
    Write-Host "Conferido no ar: versão $Versao, $jsEsperado e $($essenciais.Count) arquivos essenciais com HTTP 200."
}

# Espera o workflow "Verificar" (CI) do último commit da main terminar e falha se ele falhar.
function Confirm-CiMain {
    param([string]$Repo, [string]$Sha, [int]$LimiteSegundos = 480)
    $inicio = Get-Date
    while ($true) {
        $runs = gh run list -R $Repo -b main -w "Verificar" -L 5 --json headSha,status,conclusion,databaseId | ConvertFrom-Json
        $run = $runs | Where-Object { $_.headSha -eq $Sha } | Select-Object -First 1
        if ($run -and $run.status -eq "completed") {
            if ($run.conclusion -ne "success") {
                throw "CI (Verificar) da main terminou com '$($run.conclusion)'. Veja: gh run view $($run.databaseId) -R $Repo --log-failed"
            }
            Write-Host "CI (Verificar) da main: sucesso."
            return
        }
        if (((Get-Date) - $inicio).TotalSeconds -gt $LimiteSegundos) {
            Write-Warning "CI (Verificar) da main ainda não terminou depois de $LimiteSegundos s; confira depois com: gh run list -R $Repo -b main"
            return
        }
        Start-Sleep -Seconds 20
    }
}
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
                if ($LASTEXITCODE -ne 0) { throw "Falha no git commit. Publicação cancelada." }
                git push --quiet
                if ($LASTEXITCODE -ne 0) { throw "Falha no git push. O site não foi atualizado." }
                $shaPublicado = (git rev-parse HEAD).Trim()
                Write-Host "Enviado ($shaPublicado). Conferindo o site no ar..."
            } else {
                $shaPublicado = (git rev-parse HEAD).Trim()
                Write-Host "Nenhuma alteração no código nem no build; conferindo o site no ar mesmo assim..."
            }
            $versao = (Get-Content -Raw -Encoding UTF8 (Join-Path $raiz "package.json") | ConvertFrom-Json).version
            Confirm-SiteNoAr -DistDir $distDir -Versao $versao
            Confirm-CiMain -Repo $repoPublico -Sha $shaPublicado
            Write-Host "Site publicado e conferido: $urlSite (versão $versao)"
        } finally {
            Pop-Location
        }
    } finally {
        if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    }
} finally {
    Pop-Location
}
