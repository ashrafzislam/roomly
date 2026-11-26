# Starts Claude Code powered by Ollama instead of your Claude plan.
# Use it for SIMPLE tasks so your Claude tokens last longer.
#
# Usage (in a VS Code PowerShell terminal, in this project folder):
#   .\claude-local.ps1                         # default: free Ollama cloud model
#   .\claude-local.ps1 -Model qwen2.5-coder:14b         # fully local model on your PC (free, unlimited, weaker)
#
# The settings only apply to this terminal window. Close it to go back to normal Claude.
# If Windows blocks the script, run once:  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

param(
  [string]$Model = "gpt-oss:120b-cloud"
)

# Check that Ollama is running
try {
  Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -TimeoutSec 3 | Out-Null
} catch {
  Write-Host "Ollama is not running. Open the Ollama app first, then run this again." -ForegroundColor Red
  exit 1
}

if ($Model -like "*cloud*") {
  Write-Host "Using Ollama CLOUD model: $Model (needs 'ollama signin' once; free tier has limits)." -ForegroundColor Cyan
} else {
  Write-Host "Using LOCAL model: $Model (runs on your PC; first run may download it)." -ForegroundColor Cyan
  ollama pull $Model
}

$env:ANTHROPIC_AUTH_TOKEN = "ollama"
$env:ANTHROPIC_API_KEY = ""
$env:ANTHROPIC_BASE_URL = "http://localhost:11434"
$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"

Write-Host "Claude Code (Ollama) is starting. Good for: small edits, explanations, text, simple bugs." -ForegroundColor Green
Write-Host "Use the normal Claude Code panel for: design, deployment, database, big features." -ForegroundColor Yellow
claude --model $Model
