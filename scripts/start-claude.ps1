# Claude CLI Launcher with Rendering Fix
# Disables streaming mode to prevent double-text artifacts

# Add this to your PowerShell profile or run directly

function Start-Claude {
    param(
        [string]$ProjectPath = (Get-Location)
    )
    
    Write-Host "🚀 Starting Claude CLI with rendering fix..." -ForegroundColor Cyan
    Write-Host "   Using: --output-format text (disables streaming)" -ForegroundColor Gray
    
    # Navigate to project
    Set-Location $ProjectPath
    
    # Launch with text output format (non-streaming)
    claude --dangerously-skip-permissions --output-format text
}

# Quick alias
Set-Alias -Name c -Value Start-Claude

# Usage:
# PS> Start-Claude
# or
# PS> c
