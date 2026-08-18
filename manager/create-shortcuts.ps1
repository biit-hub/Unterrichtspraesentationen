param(
  [Parameter(Mandatory = $true)][string]$BaseName,
  [string]$HtmlTarget,
  [string]$MoodleTarget
)

Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = "Ordner für die Präsentations-Verknüpfungen auswählen"
$dialog.ShowNewFolderButton = $true
if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) {
  Write-Error "Ordnerauswahl wurde abgebrochen."
  exit 2
}

$safeName = $BaseName
foreach ($character in [System.IO.Path]::GetInvalidFileNameChars()) {
  $safeName = $safeName.Replace([string]$character, "-")
}
$safeName = ($safeName -replace '\s+', ' ').Trim().TrimEnd('.')
$shell = New-Object -ComObject WScript.Shell

function New-PresentationShortcut([string]$name, [string]$target) {
  $shortcutPath = Join-Path $dialog.SelectedPath ($name + ".lnk")
  $shortcut = $shell.CreateShortcut($shortcutPath)
  $shortcut.TargetPath = $target
  $shortcut.WorkingDirectory = Split-Path -Parent $target
  $shortcut.Save()
}

if ($HtmlTarget) { New-PresentationShortcut $safeName $HtmlTarget }
if ($MoodleTarget) { New-PresentationShortcut ($safeName + " - Moodle") $MoodleTarget }
Write-Output "Verknüpfungen wurden in $($dialog.SelectedPath) erstellt."
