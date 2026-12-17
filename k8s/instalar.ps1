$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
function Invoke-Maryey {
    param([string]$Programa, [string[]]$Parametros)
    & $Programa @Parametros
    if ($LASTEXITCODE -ne 0) { throw "Fallo en $Programa $Parametros" }
}
$contexto = kubectl config current-context
if ($contexto -ne 'minikube') { throw 'Este asistente utiliza el contexto local minikube. Ejecuta minikube start y verifica el contexto.' }
Invoke-Maryey node @('configurar.cjs')
Invoke-Maryey docker @('compose','build')
foreach ($imagen in 'maryey-api:1','maryey-web:1') {
    Invoke-Maryey minikube @('image','load',$imagen,'--overwrite=true')
}
$ns = kubectl get namespace maryey --ignore-not-found -o name
if (-not $ns) { Invoke-Maryey kubectl @('create','namespace','maryey') }
$secret = kubectl -n maryey get secret maryey-claves --ignore-not-found -o name
if (-not $secret) {
    Invoke-Maryey kubectl @('-n','maryey','create','secret','generic','maryey-claves','--from-env-file=.env')
}
Invoke-Maryey kubectl @('-n','maryey','apply','-f','k8s/maryey.yaml')
foreach ($app in 'db','api','web') {
    Invoke-Maryey kubectl @('-n','maryey','rollout','status',"deployment/$app",'--timeout=240s')
}
Invoke-Maryey kubectl @('-n','maryey','get','pods,svc,pvc')
Write-Host 'Abre http://localhost:8081 y deja esta terminal abierta.'
Invoke-Maryey kubectl @('-n','maryey','port-forward','service/web','8081:80')
